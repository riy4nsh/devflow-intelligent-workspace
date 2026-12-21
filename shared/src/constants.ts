export const GLOBAL_ROLES = ['admin', 'user'] as const;
export type GlobalRole = (typeof GLOBAL_ROLES)[number];

export const USER_STATUSES = ['active', 'suspended'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const PROJECT_ROLES = ['owner', 'manager', 'developer', 'viewer'] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const PROJECT_STATUSES = ['active', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

export const WORK_ITEM_TYPES = ['task', 'bug'] as const;
export type WorkItemType = (typeof WORK_ITEM_TYPES)[number];

export const WORK_ITEM_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type WorkItemPriority = (typeof WORK_ITEM_PRIORITIES)[number];

export const WORK_ITEM_STATUSES = [
  'backlog',
  'todo',
  'in_progress',
  'in_review',
  'done',
] as const;
export type WorkItemStatus = (typeof WORK_ITEM_STATUSES)[number];

export const ACTIVITY_ACTIONS = [
  'project_created',
  'project_updated',
  'project_archived',
  'project_restored',
  'member_added',
  'member_role_changed',
  'member_removed',
  'work_item_created',
  'work_item_updated',
  'work_item_assigned',
  'work_item_status_changed',
  'work_item_completed',
  'work_item_deleted',
  'comment_added',
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

export const WORK_ITEM_STATUS_LABELS: Record<WorkItemStatus, string> = {
  backlog: 'Backlog',
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
};

export const WORK_ITEM_PRIORITY_LABELS: Record<WorkItemPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export const GLOBAL_ROLE_LABELS: Record<GlobalRole, string> = {
  admin: 'Super Admin',
  user: 'Member',
};

export const PROJECT_ROLE_LABELS: Record<ProjectRole, string> = {
  owner: 'Owner',
  manager: 'Manager',
  developer: 'Developer',
  viewer: 'Viewer',
};

export const KANBAN_COLUMNS: ReadonlyArray<{ id: WorkItemStatus; label: string }> = [
  { id: 'backlog', label: 'Backlog' },
  { id: 'todo', label: 'To Do' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'in_review', label: 'In Review' },
  { id: 'done', label: 'Done' },
];

export const AVATAR_IDS = [
  'chandrama',
  'anish',
  'anshu',
  'suraj',
  'riyansh',
  'member-1',
  'member-2',
  'member-3',
] as const;
export type AvatarId = (typeof AVATAR_IDS)[number];

export const MEMBER_AVATAR_POOL: ReadonlyArray<AvatarId> = [
  'member-1',
  'member-2',
  'member-3',
  'anish',
  'anshu',
  'suraj',
  'riyansh',
];

export const DEFAULT_AVATAR_ID: AvatarId = 'member-2';

const SEEDED_AVATAR_BY_EMAIL: Record<string, AvatarId> = {
  'superadmin@devflow.app': 'chandrama',
  'anish@devflow.app': 'anish',
  'anshu@devflow.app': 'anshu',
  'suraj@devflow.app': 'suraj',
  'riyansh@devflow.app': 'riyansh',
};

const SEEDED_AVATAR_BY_NAME: Record<string, AvatarId> = {
  'chandrama yadav': 'chandrama',
  anish: 'anish',
  anshu: 'anshu',
  suraj: 'suraj',
  riyansh: 'riyansh',
};

const AVATAR_ID_SET = new Set<string>(AVATAR_IDS);

export function isValidAvatarId(value: string | null | undefined): value is AvatarId {
  return typeof value === 'string' && AVATAR_ID_SET.has(value);
}

export function pickAvatarId(seed: string): AvatarId {
  const normalized = seed.trim().toLowerCase();
  if (normalized in SEEDED_AVATAR_BY_EMAIL) {
    return SEEDED_AVATAR_BY_EMAIL[normalized];
  }
  if (normalized in SEEDED_AVATAR_BY_NAME) {
    return SEEDED_AVATAR_BY_NAME[normalized];
  }
  if (!normalized) {
    return DEFAULT_AVATAR_ID;
  }

  let hash = 0;
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 31 + normalized.charCodeAt(i)) >>> 0;
  }
  return MEMBER_AVATAR_POOL[hash % MEMBER_AVATAR_POOL.length];
}

export function resolveAvatarSrc(
  avatarId?: string | null,
  fallbackSeed?: string | null,
): string {
  const resolved = isValidAvatarId(avatarId)
    ? avatarId
    : pickAvatarId(fallbackSeed ?? '');
  return `/avatars/${resolved}.png`;
}
