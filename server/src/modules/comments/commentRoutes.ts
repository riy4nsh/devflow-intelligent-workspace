import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import {
  createCommentSchema,
  paginationQuerySchema,
  type PaginationQuery,
} from '@devflow/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { requireProjectPermission } from '../../middleware/authorize.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import { createComment, deleteComment, listComments } from './commentService.js';
import { getRouteParam } from '../../utils/objectId.js';

async function listCommentsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await listComments(
      req.projectContext!.project._id,
      getRouteParam(req.params.workItemId, 'workItemId'),
      req.validatedQuery as PaginationQuery,
    );
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

async function createCommentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const comment = await createComment(
      req.projectContext!.project,
      getRouteParam(req.params.workItemId, 'workItemId'),
      req.auth!.user._id,
      req.body,
    );
    res.status(201).json({ comment });
  } catch (err) {
    next(err);
  }
}

async function deleteCommentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await deleteComment(
      req.projectContext!.project,
      getRouteParam(req.params.workItemId, 'workItemId'),
      getRouteParam(req.params.commentId, 'commentId'),
      req.auth!.userId,
      req.auth!.globalRole,
      req.projectContext!.role,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export function createCommentsRouter(): Router {
  const router = Router({ mergeParams: true });

  router.use(authenticate);

  router.get(
    '/',
    requireProjectPermission('comment:view'),
    validateQuery(paginationQuerySchema),
    listCommentsController,
  );
  router.post(
    '/',
    requireProjectPermission('comment:create'),
    validateBody(createCommentSchema),
    createCommentController,
  );
  router.delete(
    '/:commentId',
    requireProjectPermission('comment:view'),
    deleteCommentController,
  );

  return router;
}
