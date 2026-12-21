import type { GlobalRole, ProjectRole } from './constants.js';

export type ProjectPermission =
  | 'project:view'
  | 'project:edit'
  | 'project:archive'
  | 'project:delete'
  | 'member:view'
  | 'member:manage'
  | 'member:manageOwners'
  | 'workItem:view'
  | 'workItem:create'
  | 'workItem:edit'
  | 'workItem:assign'
  | 'workItem:delete'
  | 'comment:view'
  | 'comment:create'
  | 'comment:deleteAny'
  | 'activity:view'
  | 'analytics:view';

export const PROJECT_ROLE_PERMISSIONS: Record<ProjectRole, ReadonlyArray<ProjectPermission>> = {
  owner: [
    'project:view',
    'project:edit',
    'project:archive',
    'project:delete',
    'member:view',
    'member:manage',
    'member:manageOwners',
    'workItem:view',
    'workItem:create',
    'workItem:edit',
    'workItem:assign',
    'workItem:delete',
    'comment:view',
    'comment:create',
    'comment:deleteAny',
    'activity:view',
    'analytics:view',
  ],
  manager: [
    'project:view',
    'project:edit',
    'project:archive',
    'member:view',
    'member:manage',
    'workItem:view',
    'workItem:create',
    'workItem:edit',
    'workItem:assign',
    'workItem:delete',
    'comment:view',
    'comment:create',
    'comment:deleteAny',
    'activity:view',
    'analytics:view',
  ],
  developer: [
    'project:view',
    'member:view',
    'workItem:view',
    'workItem:create',
    'workItem:edit',
    'workItem:assign',
    'comment:view',
    'comment:create',
    'activity:view',
    'analytics:view',
  ],
  viewer: [
    'project:view',
    'member:view',
    'workItem:view',
    'comment:view',
    'activity:view',
    'analytics:view',
  ],
};

export function isGlobalAdmin(globalRole: GlobalRole | null | undefined): boolean {
  return globalRole === 'admin';
}

export function hasProjectPermission(
  globalRole: GlobalRole | null | undefined,
  projectRole: ProjectRole | null | undefined,
  permission: ProjectPermission,
): boolean {
  if (isGlobalAdmin(globalRole)) {
    return true;
  }
  if (!projectRole) {
    return false;
  }
  return PROJECT_ROLE_PERMISSIONS[projectRole].includes(permission);
}

export function canManageMemberRole(
  globalRole: GlobalRole | null | undefined,
  actorProjectRole: ProjectRole | null | undefined,
  targetRole: ProjectRole,
): boolean {
  if (isGlobalAdmin(globalRole)) {
    return true;
  }
  if (!actorProjectRole) {
    return false;
  }
  if (targetRole === 'owner') {
    return hasProjectPermission(globalRole, actorProjectRole, 'member:manageOwners');
  }
  return hasProjectPermission(globalRole, actorProjectRole, 'member:manage');
}

export function canDeleteComment(
  globalRole: GlobalRole | null | undefined,
  actorProjectRole: ProjectRole | null | undefined,
  actorUserId: string,
  commentAuthorId: string,
): boolean {
  if (hasProjectPermission(globalRole, actorProjectRole, 'comment:deleteAny')) {
    return true;
  }
  return (
    actorUserId === commentAuthorId &&
    hasProjectPermission(globalRole, actorProjectRole, 'comment:create')
  );
}
