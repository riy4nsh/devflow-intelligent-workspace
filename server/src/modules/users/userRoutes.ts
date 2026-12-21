import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { isGlobalAdmin, updateUserStatusSchema, type UserStatus } from '@devflow/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { requireGlobalAdmin } from '../../middleware/authorize.js';
import { validateBody } from '../../middleware/validate.js';
import { ProjectModel } from '../../models/Project.js';
import { ProjectMemberModel } from '../../models/ProjectMember.js';
import { RefreshSessionModel } from '../../models/RefreshSession.js';
import { UserModel } from '../../models/User.js';
import { badRequest, forbidden, notFound } from '../../utils/appError.js';
import { escapeRegex, parseObjectId } from '../../utils/objectId.js';
import { serializeUser, serializeUserSummary } from '../../utils/serializers.js';

async function listUsersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const globalRole = typeof req.query.globalRole === 'string' ? req.query.globalRole.trim() : '';
    const filter: Record<string, unknown> = {};

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }
    if (status === 'active' || status === 'suspended') {
      filter.status = status;
    }
    if (globalRole === 'admin' || globalRole === 'user') {
      filter.globalRole = globalRole;
    }

    const users = await UserModel.find(filter).sort({ createdAt: -1 }).limit(100);
    const userIds = users.map((u) => u._id);
    const memberships =
      userIds.length > 0
        ? await ProjectMemberModel.find({ userId: { $in: userIds } }).lean()
        : [];
    const projectIds = Array.from(new Set(memberships.map((m) => m.projectId.toString())));
    const projects =
      projectIds.length > 0
        ? await ProjectModel.find({ _id: { $in: projectIds } }, { _id: 1, key: 1, name: 1 }).lean()
        : [];
    const projectMap = new Map(projects.map((p) => [p._id.toString(), p]));

    const membershipsByUser = new Map<
      string,
      Array<{ projectId: string; projectKey: string; projectName: string; role: typeof memberships[number]['role'] }>
    >();
    for (const m of memberships) {
      const proj = projectMap.get(m.projectId.toString());
      if (!proj) continue;
      const uid = m.userId.toString();
      const list = membershipsByUser.get(uid) ?? [];
      list.push({
        projectId: proj._id.toString(),
        projectKey: proj.key,
        projectName: proj.name,
        role: m.role,
      });
      membershipsByUser.set(uid, list);
    }

    const items = users.map((user) => ({
      ...serializeUser(user),
      memberships: membershipsByUser.get(user._id.toString()) ?? [],
    }));

    res.status(200).json({ items });
  } catch (err) {
    next(err);
  }
}

async function lookupUsersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!isGlobalAdmin(req.auth!.globalRole)) {
      const canManageAnyProject = await ProjectMemberModel.exists({
        userId: req.auth!.user._id,
        role: { $in: ['owner', 'manager'] },
      });
      if (!canManageAnyProject) {
        throw forbidden('Project owner, manager, or admin role required to search users');
      }
    }

    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    if (search.length < 2) {
      res.status(200).json({ items: [] });
      return;
    }

    const regex = new RegExp(escapeRegex(search), 'i');
    const users = await UserModel.find({
      status: 'active',
      $or: [{ name: regex }, { email: regex }],
    })
      .sort({ name: 1 })
      .limit(10);

    res.status(200).json({ items: users.map(serializeUserSummary) });
  } catch (err) {
    next(err);
  }
}

async function updateUserStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = parseObjectId(req.params.userId, 'userId');
    const { status } = req.body as { status: UserStatus };

    if (userId.toString() === req.auth!.userId && status === 'suspended') {
      throw badRequest('You cannot suspend your own account');
    }

    const user = await UserModel.findById(userId);
    if (!user) {
      throw notFound('User not found');
    }

    user.status = status;
    if (status === 'suspended') {
      user.tokenVersion += 1;
    }
    await user.save();

    if (status === 'suspended') {
      await RefreshSessionModel.updateMany(
        { userId: user._id, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: 'admin_suspended' } },
      );
    }

    res.status(200).json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
}

export function createUsersRouter(): Router {
  const router = Router();

  router.get('/lookup', authenticate, lookupUsersController);
  router.get('/', authenticate, requireGlobalAdmin, listUsersController);
  router.patch(
    '/:userId/status',
    authenticate,
    requireGlobalAdmin,
    validateBody(updateUserStatusSchema),
    updateUserStatusController,
  );

  return router;
}
