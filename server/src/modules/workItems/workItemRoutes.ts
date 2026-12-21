import { Router } from 'express';
import {
  createWorkItemSchema,
  moveWorkItemSchema,
  updateWorkItemSchema,
  workItemListQuerySchema,
} from '@devflow/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { requireProjectPermission } from '../../middleware/authorize.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import {
  createWorkItemController,
  deleteWorkItemController,
  getWorkItemController,
  listWorkItemsController,
  moveWorkItemController,
  updateWorkItemController,
} from './workItemController.js';

export function createWorkItemsRouter(): Router {
  const router = Router({ mergeParams: true });

  router.use(authenticate);

  router.get(
    '/',
    requireProjectPermission('workItem:view'),
    validateQuery(workItemListQuerySchema),
    listWorkItemsController,
  );
  router.post(
    '/',
    requireProjectPermission('workItem:create'),
    validateBody(createWorkItemSchema),
    createWorkItemController,
  );
  router.get(
    '/:workItemId',
    requireProjectPermission('workItem:view'),
    getWorkItemController,
  );
  router.patch(
    '/:workItemId',
    requireProjectPermission('workItem:edit'),
    validateBody(updateWorkItemSchema),
    updateWorkItemController,
  );
  router.patch(
    '/:workItemId/move',
    requireProjectPermission('workItem:edit'),
    validateBody(moveWorkItemSchema),
    moveWorkItemController,
  );
  router.delete(
    '/:workItemId',
    requireProjectPermission('workItem:delete'),
    deleteWorkItemController,
  );

  return router;
}
