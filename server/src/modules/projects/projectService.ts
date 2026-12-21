import { Types } from 'mongoose';
import {
  calculateProjectHealth,
  canManageMemberRole,
  isGlobalAdmin,
  type AddProjectMemberInput,
  type CreateProjectInput,
  type GlobalRole,
  type PaginatedResponse,
  type ProjectDto,
  type ProjectHealthDto,
  type ProjectListQuery,
  type ProjectMemberDto,
  type ProjectRole,
  type ProjectStatsDto,
  type UpdateProjectInput,
  type UpdateProjectMemberInput,
} from '@devflow/shared';
import { ActivityEventModel } from '../../models/ActivityEvent.js';
import { CommentModel } from '../../models/Comment.js';
import { ProjectModel, type ProjectDocument } from '../../models/Project.js';
import { ProjectMemberModel } from '../../models/ProjectMember.js';
import { UserModel } from '../../models/User.js';
import { WorkItemModel } from '../../models/WorkItem.js';
import { badRequest, conflict, forbidden, notFound } from '../../utils/appError.js';
import { escapeRegex, parseObjectId } from '../../utils/objectId.js';
import { serializeProject, serializeProjectMember } from '../../utils/serializers.js';
import { withTransaction } from '../../utils/transactions.js';
import { recordActivity } from '../activity/activityService.js';

export async function computeProjectStatsAndHealth(
  projectId: Types.ObjectId,
): Promise<{ stats: ProjectStatsDto; health: ProjectHealthDto }> {
  const now = new Date();
  const [workItems, memberCount] = await Promise.all([
    WorkItemModel.find(
      { projectId },
      { status: 1, type: 1, priority: 1, dueDate: 1 },
    ).lean(),
    ProjectMemberModel.countDocuments({ projectId }),
  ]);

  const totalItems = workItems.length;
  let completedItems = 0;
  let overdueItems = 0;
  let bugCount = 0;
  let openBugs = 0;
  let urgentOpenItems = 0;

  for (const item of workItems) {
    const isDone = item.status === 'done';
    if (isDone) {
      completedItems += 1;
    } else {
      if (item.dueDate && item.dueDate < now) {
        overdueItems += 1;
      }
      if (item.type === 'bug') {
        openBugs += 1;
      }
      if (item.priority === 'urgent') {
        urgentOpenItems += 1;
      }
    }
    if (item.type === 'bug') {
      bugCount += 1;
    }
  }

  const pendingItems = totalItems - completedItems;
  const completionPercentage =
    totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  const stats: ProjectStatsDto = {
    totalItems,
    completedItems,
    pendingItems,
    overdueItems,
    bugCount,
    memberCount,
    completionPercentage,
  };

  const health = calculateProjectHealth({
    totalItems,
    completedItems,
    overdueItems,
    openBugs,
    urgentOpenItems,
  });

  return { stats, health };
}

async function hydrateProjects(
  projects: ProjectDocument[],
  roleMap: Map<string, ProjectRole>,
): Promise<ProjectDto[]> {
  if (projects.length === 0) {
    return [];
  }

  const ownerIds = Array.from(new Set(projects.map((p) => p.ownerId.toString())));
  const owners = await UserModel.find({ _id: { $in: ownerIds } });
  const ownerMap = new Map(owners.map((u) => [u._id.toString(), u]));

  const results = await Promise.all(
    projects.map(async (project) => {
      const owner = ownerMap.get(project.ownerId.toString());
      if (!owner) {
        throw notFound('Project owner not found');
      }
      const { stats, health } = await computeProjectStatsAndHealth(project._id);
      return serializeProject(
        project,
        owner,
        roleMap.get(project._id.toString()) ?? null,
        stats,
        health,
      );
    }),
  );

  return results;
}

export async function listProjectsForUser(
  userId: Types.ObjectId,
  globalRole: GlobalRole,
  query: ProjectListQuery,
): Promise<PaginatedResponse<ProjectDto>> {
  const memberships = await ProjectMemberModel.find({ userId });
  const roleMap = new Map<string, ProjectRole>(
    memberships.map((m) => [m.projectId.toString(), m.role]),
  );

  const filter: Record<string, unknown> = {};
  if (!isGlobalAdmin(globalRole)) {
    const memberProjectIds = memberships.map((m) => m.projectId);
    if (memberProjectIds.length === 0) {
      return {
        items: [],
        pagination: { page: query.page, limit: query.limit, total: 0, totalPages: 1 },
      };
    }
    filter._id = { $in: memberProjectIds };
  }

  if (query.status !== 'all') {
    filter.status = query.status;
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: regex }, { key: regex }, { description: regex }];
  }

  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const skip = (query.page - 1) * query.limit;

  const [projects, total] = await Promise.all([
    ProjectModel.find(filter)
      .sort({ [query.sortBy]: sortDirection })
      .skip(skip)
      .limit(query.limit),
    ProjectModel.countDocuments(filter),
  ]);

  const items = await hydrateProjects(projects, roleMap);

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

export async function getProjectDetail(
  project: ProjectDocument,
  currentUserRole: ProjectRole | null,
): Promise<ProjectDto> {
  const roleMap = new Map<string, ProjectRole>();
  if (currentUserRole) {
    roleMap.set(project._id.toString(), currentUserRole);
  }
  const [hydrated] = await hydrateProjects([project], roleMap);
  return hydrated;
}

export async function createProject(
  actorId: Types.ObjectId,
  input: CreateProjectInput,
): Promise<ProjectDto> {
  const existingKey = await ProjectModel.findOne({ key: input.key });
  if (existingKey) {
    throw conflict(`Project key "${input.key}" is already in use`);
  }

  const created = await withTransaction(async (session) => {
    const [project] = await ProjectModel.create(
      [
        {
          name: input.name,
          key: input.key,
          description: input.description,
          status: 'active',
          ownerId: actorId,
          workItemSequence: 0,
        },
      ],
      { session },
    );

    await ProjectMemberModel.create(
      [
        {
          projectId: project._id,
          userId: actorId,
          role: 'owner',
          addedBy: actorId,
        },
      ],
      { session },
    );

    await recordActivity(
      {
        projectId: project._id,
        actorId,
        action: 'project_created',
        targetType: 'project',
        targetId: project._id.toString(),
        summary: `Created project ${project.name} (${project.key})`,
        metadata: { key: project.key },
      },
      session,
    );

    return project;
  });

  return getProjectDetail(created, 'owner');
}

export async function updateProject(
  project: ProjectDocument,
  actorId: Types.ObjectId,
  currentUserRole: ProjectRole | null,
  input: UpdateProjectInput,
): Promise<ProjectDto> {
  if (input.name !== undefined) {
    project.name = input.name;
  }
  if (input.description !== undefined) {
    project.description = input.description;
  }

  await withTransaction(async (session) => {
    await project.save({ session });
    await recordActivity(
      {
        projectId: project._id,
        actorId,
        action: 'project_updated',
        targetType: 'project',
        targetId: project._id.toString(),
        summary: `Updated project details for ${project.name}`,
      },
      session,
    );
  });

  return getProjectDetail(project, currentUserRole);
}

export async function archiveProject(
  project: ProjectDocument,
  actorId: Types.ObjectId,
  currentUserRole: ProjectRole | null,
): Promise<ProjectDto> {
  if (project.status === 'archived') {
    return getProjectDetail(project, currentUserRole);
  }

  project.status = 'archived';
  project.archivedAt = new Date();

  await withTransaction(async (session) => {
    await project.save({ session });
    await recordActivity(
      {
        projectId: project._id,
        actorId,
        action: 'project_archived',
        targetType: 'project',
        targetId: project._id.toString(),
        summary: `Archived project ${project.name}`,
      },
      session,
    );
  });

  return getProjectDetail(project, currentUserRole);
}

export async function restoreProject(
  project: ProjectDocument,
  actorId: Types.ObjectId,
  currentUserRole: ProjectRole | null,
): Promise<ProjectDto> {
  if (project.status === 'active') {
    return getProjectDetail(project, currentUserRole);
  }

  project.status = 'active';
  project.archivedAt = null;

  await withTransaction(async (session) => {
    await project.save({ session });
    await recordActivity(
      {
        projectId: project._id,
        actorId,
        action: 'project_restored',
        targetType: 'project',
        targetId: project._id.toString(),
        summary: `Restored project ${project.name}`,
      },
      session,
    );
  });

  return getProjectDetail(project, currentUserRole);
}

export async function deleteProjectSafely(project: ProjectDocument): Promise<void> {
  await withTransaction(async (session) => {
    await CommentModel.deleteMany({ projectId: project._id }, { session });
    await WorkItemModel.deleteMany({ projectId: project._id }, { session });
    await ActivityEventModel.deleteMany({ projectId: project._id }, { session });
    await ProjectMemberModel.deleteMany({ projectId: project._id }, { session });
    await ProjectModel.deleteOne({ _id: project._id }, { session });
  });
}

export async function listProjectMembers(
  projectId: Types.ObjectId,
): Promise<ProjectMemberDto[]> {
  const members = await ProjectMemberModel.find({ projectId }).sort({ createdAt: 1 });
  const userIds = members.map((m) => m.userId);
  const users = await UserModel.find({ _id: { $in: userIds } });
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return members
    .map((member) => {
      const user = userMap.get(member.userId.toString());
      if (!user) return null;
      return serializeProjectMember(member, user);
    })
    .filter((item): item is ProjectMemberDto => item !== null);
}

export async function addProjectMember(
  project: ProjectDocument,
  actorId: Types.ObjectId,
  actorGlobalRole: GlobalRole,
  actorProjectRole: ProjectRole | null,
  input: AddProjectMemberInput,
): Promise<ProjectMemberDto> {
  if (!canManageMemberRole(actorGlobalRole, actorProjectRole, input.role)) {
    throw forbidden('You do not have permission to assign this project role');
  }

  const targetUser = input.userId
    ? await UserModel.findById(parseObjectId(input.userId, 'userId'))
    : await UserModel.findOne({ email: input.email });

  if (!targetUser) {
    throw notFound('User not found');
  }
  if (targetUser.status !== 'active') {
    throw badRequest('Suspended users cannot be added to projects');
  }

  const existing = await ProjectMemberModel.findOne({
    projectId: project._id,
    userId: targetUser._id,
  });
  if (existing) {
    throw conflict('User is already a member of this project');
  }

  const member = await withTransaction(async (session) => {
    const [created] = await ProjectMemberModel.create(
      [
        {
          projectId: project._id,
          userId: targetUser._id,
          role: input.role,
          addedBy: actorId,
        },
      ],
      { session },
    );

    await recordActivity(
      {
        projectId: project._id,
        actorId,
        action: 'member_added',
        targetType: 'member',
        targetId: targetUser._id.toString(),
        summary: `Added ${targetUser.name} as ${input.role}`,
        metadata: { userId: targetUser._id.toString(), role: input.role },
      },
      session,
    );

    return created;
  });

  return serializeProjectMember(member, targetUser);
}

export async function updateProjectMemberRole(
  project: ProjectDocument,
  memberIdParam: string,
  actorId: Types.ObjectId,
  actorGlobalRole: GlobalRole,
  actorProjectRole: ProjectRole | null,
  input: UpdateProjectMemberInput,
): Promise<ProjectMemberDto> {
  const memberId = parseObjectId(memberIdParam, 'memberId');
  const member = await ProjectMemberModel.findOne({
    _id: memberId,
    projectId: project._id,
  });

  if (!member) {
    throw notFound('Project member not found');
  }

  if (
    !canManageMemberRole(actorGlobalRole, actorProjectRole, member.role) ||
    !canManageMemberRole(actorGlobalRole, actorProjectRole, input.role)
  ) {
    throw forbidden('You do not have permission to change this member role');
  }

  if (member.role === 'owner' && input.role !== 'owner') {
    const ownerCount = await ProjectMemberModel.countDocuments({
      projectId: project._id,
      role: 'owner',
    });
    if (ownerCount <= 1) {
      throw badRequest('Project must retain at least one owner');
    }
  }

  const previousRole = member.role;
  const targetUser = await UserModel.findById(member.userId);
  if (!targetUser) {
    throw notFound('Member user account not found');
  }

  if (previousRole === input.role) {
    return serializeProjectMember(member, targetUser);
  }

  member.role = input.role;

  await withTransaction(async (session) => {
    await member.save({ session });
    await recordActivity(
      {
        projectId: project._id,
        actorId,
        action: 'member_role_changed',
        targetType: 'member',
        targetId: targetUser._id.toString(),
        summary: `Changed ${targetUser.name}'s role from ${previousRole} to ${input.role}`,
        metadata: {
          userId: targetUser._id.toString(),
          previousRole,
          newRole: input.role,
        },
      },
      session,
    );
  });

  return serializeProjectMember(member, targetUser);
}

export async function removeProjectMember(
  project: ProjectDocument,
  memberIdParam: string,
  actorId: Types.ObjectId,
  actorGlobalRole: GlobalRole,
  actorProjectRole: ProjectRole | null,
): Promise<void> {
  const memberId = parseObjectId(memberIdParam, 'memberId');
  const member = await ProjectMemberModel.findOne({
    _id: memberId,
    projectId: project._id,
  });

  if (!member) {
    throw notFound('Project member not found');
  }

  if (!canManageMemberRole(actorGlobalRole, actorProjectRole, member.role)) {
    throw forbidden('You do not have permission to remove this member');
  }

  if (member.role === 'owner') {
    const ownerCount = await ProjectMemberModel.countDocuments({
      projectId: project._id,
      role: 'owner',
    });
    if (ownerCount <= 1) {
      throw badRequest('Cannot remove the last owner of a project');
    }
  }

  const targetUser = await UserModel.findById(member.userId);

  await withTransaction(async (session) => {
    await ProjectMemberModel.deleteOne({ _id: member._id }, { session });

    // Member hatne par uske open tasks unassign karo taaki non-member pe kaam na rahe
    await WorkItemModel.updateMany(
      { projectId: project._id, assigneeId: member.userId, status: { $ne: 'done' } },
      { $set: { assigneeId: null } },
      { session },
    );

    await recordActivity(
      {
        projectId: project._id,
        actorId,
        action: 'member_removed',
        targetType: 'member',
        targetId: member.userId.toString(),
        summary: `Removed ${targetUser ? targetUser.name : 'member'} from project`,
        metadata: { userId: member.userId.toString(), role: member.role },
      },
      session,
    );
  });
}
