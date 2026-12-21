import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { requireProjectPermission } from '../../middleware/authorize.js';
import { getProjectAnalytics, getWorkspaceAnalytics } from './analyticsService.js';

export function createWorkspaceAnalyticsRouter(): Router {
  const router = Router();
  router.use(authenticate);

  router.get('/overview', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const analytics = await getWorkspaceAnalytics(
        req.auth!.user._id,
        req.auth!.globalRole,
      );
      res.status(200).json(analytics);
    } catch (err) {
      next(err);
    }
  });

  return router;
}

export function createProjectAnalyticsRouter(): Router {
  const router = Router({ mergeParams: true });
  router.use(authenticate);

  router.get(
    '/',
    requireProjectPermission('analytics:view'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const analytics = await getProjectAnalytics(req.projectContext!.project);
        res.status(200).json(analytics);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
