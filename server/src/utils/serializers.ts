import {
  isValidAvatarId,
  pickAvatarId,
  type ActivityEventDto,
  type CommentDto,
  type ProjectDto,
  type ProjectHealthDto,
  type ProjectMemberDto,
  type ProjectRole,
  type ProjectStatsDto,
  type UserDto,
  type UserSummaryDto,
  type WorkItemDto,
} from '@devflow/shared';
import type { ActivityEventDocument } from '../models/ActivityEvent.js';
import type { CommentDocument } from '../models/Comment.js';
import type { ProjectDocument } from '../models/Project.js';
import type { ProjectMemberDocument } from '../models/ProjectMember.js';
import type { UserDocument } from '../models/User.js';
import type { WorkItemDocument } from '../models/WorkItem.js';

type UserLike = Pick<UserDocument, '_id' | 'name' | 'email' | 'avatarColor'> &
  Partial<Pick<UserDocument, 'avatarId' | 'globalRole' | 'status' | 'createdAt' | 'updatedAt'>>;

function resolveStableAvatarId(user: UserLike): string {
  return isValidAvatarId(user.avatarId) ? user.avatarId : pickAvatarId(user.email);
}

export function serializeUser(user: UserDocument): UserDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    globalRole: user.globalRole,
    status: user.status,
    avatarId: resolveStableAvatarId(user),
    avatarColor: user.avatarColor,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export function serializeUserSummary(user: UserLike): UserSummaryDto {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatarId: resolveStableAvatarId(user),
    avatarColor: user.avatarColor,
  };
}

export function serializeProject(
  project: ProjectDocument,
  owner: UserLike,
  currentUserRole: ProjectRole | null,
  stats: ProjectStatsDto,
  health: ProjectHealthDto,
): ProjectDto {
  return {
    id: project._id.toString(),
    name: project.name,
    key: project.key,
    description: project.description,
    status: project.status,
    archivedAt: project.archivedAt ? project.archivedAt.toISOString() : null,
    owner: serializeUserSummary(owner),
    currentUserRole,
    stats,
    health,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export function serializeProjectMember(
  member: ProjectMemberDocument,
  user: UserLike,
): ProjectMemberDto {
  return {
    id: member._id.toString(),
    projectId: member.projectId.toString(),
    role: member.role,
    user: serializeUserSummary(user),
    addedAt: member.createdAt.toISOString(),
  };
}

export function serializeWorkItem(
  item: WorkItemDocument,
  reporter: UserLike,
  assignee: UserLike | null,
): WorkItemDto {
  return {
    id: item._id.toString(),
    projectId: item.projectId.toString(),
    key: item.key,
    title: item.title,
    description: item.description,
    type: item.type,
    priority: item.priority,
    status: item.status,
    order: item.order,
    assignee: assignee ? serializeUserSummary(assignee) : null,
    reporter: serializeUserSummary(reporter),
    labels: item.labels,
    dueDate: item.dueDate ? item.dueDate.toISOString() : null,
    completedAt: item.completedAt ? item.completedAt.toISOString() : null,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

export function serializeComment(comment: CommentDocument, author: UserLike): CommentDto {
  return {
    id: comment._id.toString(),
    projectId: comment.projectId.toString(),
    workItemId: comment.workItemId.toString(),
    body: comment.body,
    author: serializeUserSummary(author),
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}

export function serializeActivityEvent(
  event: ActivityEventDocument,
  actor: UserLike,
  projectMeta?: { name: string; key: string },
): ActivityEventDto {
  return {
    id: event._id.toString(),
    projectId: event.projectId.toString(),
    ...(projectMeta ? { projectName: projectMeta.name, projectKey: projectMeta.key } : {}),
    action: event.action,
    targetType: event.targetType,
    targetId: event.targetId,
    summary: event.summary,
    metadata: event.metadata ?? {},
    actor: serializeUserSummary(actor),
    createdAt: event.createdAt.toISOString(),
  };
}
