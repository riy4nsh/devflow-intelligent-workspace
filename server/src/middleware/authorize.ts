import type { NextFunction, Request, Response } from 'express';
import {
  hasProjectPermission,
  isGlobalAdmin,
  type ProjectPermission,
  type ProjectRole,
} from '@devflow/shared';
import { ProjectModel } from '../models/Project.js';
import { ProjectMemberModel } from '../models/ProjectMember.js';
import { forbidden, notFound, unauthorized } from '../utils/appError.js';
import { parseObjectId } from '../utils/objectId.js';

export function requireGlobalAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    next(unauthorized());
    return;
  }
  if (!isGlobalAdmin(req.auth.globalRole)) {
    next(forbidden('Global administrator privileges required'));
    return;
  }
  next();
}

export function requireProjectPermission(permission: ProjectPermission) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) {
        throw unauthorized();
      }

      const projectId = parseObjectId(req.params.projectId, 'projectId');
      const project = await ProjectModel.findById(projectId);
      if (!project) {
        throw notFound('Project not found');
      }

      const membership = await ProjectMemberModel.findOne({
        projectId: project._id,
        userId: req.auth.user._id,
      });

      const role: ProjectRole | null = membership ? membership.role : null;
      if (!hasProjectPermission(req.auth.globalRole, role, permission)) {
        throw forbidden('Insufficient permissions for this project operation');
      }

      req.projectContext = {
        project,
        role,
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}
