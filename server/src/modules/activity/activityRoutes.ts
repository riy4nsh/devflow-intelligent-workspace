import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import {
  isGlobalAdmin,
  paginationQuerySchema,
  type PaginationQuery,
} from '@devflow/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { requireProjectPermission } from '../../middleware/authorize.js';
import { validateQuery } from '../../middleware/validate.js';
import { listProjectActivity, listRecentWorkspaceActivity } from './activityService.js';

export function createProjectActivityRouter(): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);

  router.get(
    '/',
    requireProjectPermission('activity:view'),
    validateQuery(paginationQuerySchema),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await listProjectActivity(
          req.projectContext!.project._id,
          req.validatedQuery as PaginationQuery,
        );
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

export function createWorkspaceActivityRouter(): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/recent', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
      const items = await listRecentWorkspaceActivity(
        req.auth!.user._id,
        isGlobalAdmin(req.auth!.globalRole),
        limit,
      );
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
