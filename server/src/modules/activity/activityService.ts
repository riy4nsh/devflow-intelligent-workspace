import type { ClientSession, Types } from 'mongoose';
import type { ActivityAction, ActivityEventDto, PaginatedResponse, PaginationQuery } from '@devflow/shared';
import { ActivityEventModel } from '../../models/ActivityEvent.js';
import { ProjectModel } from '../../models/Project.js';
import { ProjectMemberModel } from '../../models/ProjectMember.js';
import { UserModel } from '../../models/User.js';
import { serializeActivityEvent } from '../../utils/serializers.js';

export interface RecordActivityInput {
  projectId: Types.ObjectId;
  actorId: Types.ObjectId;
  action: ActivityAction;
  targetType: 'project' | 'member' | 'work_item' | 'comment';
  targetId: string;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function recordActivity(
  input: RecordActivityInput,
  session?: ClientSession,
): Promise<void> {
  await ActivityEventModel.create(
    [
      {
        projectId: input.projectId,
        actorId: input.actorId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        summary: input.summary.slice(0, 400),
        metadata: input.metadata ?? {},
      },
    ],
    session ? { session } : undefined,
  );
}

export async function listProjectActivity(
  projectId: Types.ObjectId,
  query: PaginationQuery,
): Promise<PaginatedResponse<ActivityEventDto>> {
  const skip = (query.page - 1) * query.limit;
  const [events, total] = await Promise.all([
    ActivityEventModel.find({ projectId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit),
    ActivityEventModel.countDocuments({ projectId }),
  ]);

  const actorIds = Array.from(new Set(events.map((e) => e.actorId.toString())));
  const actors = await UserModel.find({ _id: { $in: actorIds } });
  const actorMap = new Map(actors.map((u) => [u._id.toString(), u]));

  const items = events
    .map((event) => {
      const actor = actorMap.get(event.actorId.toString());
      if (!actor) return null;
      return serializeActivityEvent(event, actor);
    })
    .filter((item): item is ActivityEventDto => item !== null);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function listRecentWorkspaceActivity(
  userId: Types.ObjectId,
  isAdmin: boolean,
  limit = 15,
): Promise<ActivityEventDto[]> {
  let projectIds: Types.ObjectId[];
  if (isAdmin) {
    const projects = await ProjectModel.find({}, { _id: 1 });
    projectIds = projects.map((p) => p._id);
  } else {
    const memberships = await ProjectMemberModel.find({ userId }, { projectId: 1 });
    projectIds = memberships.map((m) => m.projectId);
  }

  if (projectIds.length === 0) {
    return [];
  }

  const events = await ActivityEventModel.find({ projectId: { $in: projectIds } })
    .sort({ createdAt: -1 })
    .limit(limit);

  const actorIds = Array.from(new Set(events.map((e) => e.actorId.toString())));
  const [actors, projects] = await Promise.all([
    UserModel.find({ _id: { $in: actorIds } }),
    ProjectModel.find({ _id: { $in: projectIds } }, { _id: 1, name: 1, key: 1 }),
  ]);

  const actorMap = new Map(actors.map((u) => [u._id.toString(), u]));
  const projectMap = new Map(projects.map((p) => [p._id.toString(), { name: p.name, key: p.key }]));

  return events
    .map((event) => {
      const actor = actorMap.get(event.actorId.toString());
      if (!actor) return null;
      return serializeActivityEvent(event, actor, projectMap.get(event.projectId.toString()));
    })
    .filter((item): item is ActivityEventDto => item !== null);
}
