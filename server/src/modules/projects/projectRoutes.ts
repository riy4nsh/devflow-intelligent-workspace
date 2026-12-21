import { Router } from 'express';
import {
  addProjectMemberSchema,
  createProjectSchema,
  projectListQuerySchema,
  updateProjectMemberSchema,
  updateProjectSchema,
} from '@devflow/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { requireProjectPermission } from '../../middleware/authorize.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import {
  addMemberController,
  archiveProjectController,
  createProjectController,
  deleteProjectController,
  getProjectController,
  listMembersController,
  listProjectsController,
  removeMemberController,
  restoreProjectController,
  updateMemberController,
  updateProjectController,
} from './projectController.js';

export function createProjectsRouter(): Router {
  const router = Router();

  router.use(authenticate);

  router.get('/', validateQuery(projectListQuerySchema), listProjectsController);
  router.post('/', validateBody(createProjectSchema), createProjectController);

  router.get('/:projectId', requireProjectPermission('project:view'), getProjectController);
  router.patch(
    '/:projectId',
    requireProjectPermission('project:edit'),
    validateBody(updateProjectSchema),
    updateProjectController,
  );
  router.post(
    '/:projectId/archive',
    requireProjectPermission('project:archive'),
    archiveProjectController,
  );
  router.post(
    '/:projectId/restore',
    requireProjectPermission('project:archive'),
    restoreProjectController,
  );
  router.delete(
    '/:projectId',
    requireProjectPermission('project:delete'),
    deleteProjectController,
  );

  router.get(
    '/:projectId/members',
    requireProjectPermission('member:view'),
    listMembersController,
  );
  router.post(
    '/:projectId/members',
    requireProjectPermission('member:manage'),
    validateBody(addProjectMemberSchema),
    addMemberController,
  );
  router.patch(
    '/:projectId/members/:memberId',
    requireProjectPermission('member:manage'),
    validateBody(updateProjectMemberSchema),
    updateMemberController,
  );
  router.delete(
    '/:projectId/members/:memberId',
    requireProjectPermission('member:manage'),
    removeMemberController,
  );

  return router;
}
