import type { NextFunction, Request, Response } from 'express';
import type { ProjectListQuery } from '@devflow/shared';
import {
  addProjectMember,
  archiveProject,
  createProject,
  deleteProjectSafely,
  getProjectDetail,
  listProjectMembers,
  listProjectsForUser,
  removeProjectMember,
  restoreProject,
  updateProject,
  updateProjectMemberRole,
} from './projectService.js';
import { getRouteParam } from '../../utils/objectId.js';

export async function listProjectsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listProjectsForUser(
      req.auth!.user._id,
      req.auth!.globalRole,
      req.validatedQuery as ProjectListQuery,
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createProjectController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const project = await createProject(req.auth!.user._id, req.body);
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function getProjectController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const project = await getProjectDetail(
      req.projectContext!.project,
      req.projectContext!.role,
    );
    res.status(200).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function updateProjectController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const project = await updateProject(
      req.projectContext!.project,
      req.auth!.user._id,
      req.projectContext!.role,
      req.body,
    );
    res.status(200).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function archiveProjectController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const project = await archiveProject(
      req.projectContext!.project,
      req.auth!.user._id,
      req.projectContext!.role,
    );
    res.status(200).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function restoreProjectController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const project = await restoreProject(
      req.projectContext!.project,
      req.auth!.user._id,
      req.projectContext!.role,
    );
    res.status(200).json({ project });
  } catch (err) {
    next(err);
  }
}

export async function deleteProjectController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteProjectSafely(req.projectContext!.project);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function listMembersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const items = await listProjectMembers(req.projectContext!.project._id);
    res.status(200).json({ items });
  } catch (err) {
    next(err);
  }
}

export async function addMemberController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const member = await addProjectMember(
      req.projectContext!.project,
      req.auth!.user._id,
      req.auth!.globalRole,
      req.projectContext!.role,
      req.body,
    );
    res.status(201).json({ member });
  } catch (err) {
    next(err);
  }
}

export async function updateMemberController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const member = await updateProjectMemberRole(
      req.projectContext!.project,
      getRouteParam(req.params.memberId, 'memberId'),
      req.auth!.user._id,
      req.auth!.globalRole,
      req.projectContext!.role,
      req.body,
    );
    res.status(200).json({ member });
  } catch (err) {
    next(err);
  }
}

export async function removeMemberController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await removeProjectMember(
      req.projectContext!.project,
      getRouteParam(req.params.memberId, 'memberId'),
      req.auth!.user._id,
      req.auth!.globalRole,
      req.projectContext!.role,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
