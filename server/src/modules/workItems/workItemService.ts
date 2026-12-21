import { Types } from 'mongoose';
import {
  WORK_ITEM_STATUS_LABELS,
  type CreateWorkItemInput,
  type MoveWorkItemInput,
  type PaginatedResponse,
  type UpdateWorkItemInput,
  type WorkItemDto,
  type WorkItemListQuery,
} from '@devflow/shared';
import { CommentModel } from '../../models/Comment.js';
import { ProjectModel, type ProjectDocument } from '../../models/Project.js';
import { ProjectMemberModel } from '../../models/ProjectMember.js';
import { UserModel } from '../../models/User.js';
import { WorkItemModel, type WorkItemDocument } from '../../models/WorkItem.js';
import { badRequest, notFound } from '../../utils/appError.js';
import { escapeRegex, parseObjectId } from '../../utils/objectId.js';
import { serializeWorkItem } from '../../utils/serializers.js';
import { withTransaction } from '../../utils/transactions.js';
import { recordActivity } from '../activity/activityService.js';

async function validateEligibleAssignee(
  projectId: Types.ObjectId,
  assigneeId: string | null | undefined,
): Promise<Types.ObjectId | null> {
  if (!assigneeId) {
    return null;
  }
  const parsedId = parseObjectId(assigneeId, 'assigneeId');
  const membership = await ProjectMemberModel.findOne({
    projectId,
    userId: parsedId,
  });
  if (!membership) {
    throw badRequest('Assignee must be an active member of this project');
  }
  const user = await UserModel.findOne({ _id: parsedId, status: 'active' });
  if (!user) {
    throw badRequest('Assignee account is not active');
  }
  return parsedId;
}

async function hydrateWorkItems(items: WorkItemDocument[]): Promise<WorkItemDto[]> {
  if (items.length === 0) {
    return [];
  }
  const userIds = new Set<string>();
  for (const item of items) {
    userIds.add(item.reporterId.toString());
    if (item.assigneeId) {
      userIds.add(item.assigneeId.toString());
    }
  }
  const users = await UserModel.find({ _id: { $in: Array.from(userIds) } });
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  return items.map((item) => {
    const reporter = userMap.get(item.reporterId.toString());
    if (!reporter) {
      throw notFound('Work item reporter not found');
    }
    const assignee = item.assigneeId ? userMap.get(item.assigneeId.toString()) ?? null : null;
    return serializeWorkItem(item, reporter, assignee);
  });
}

export async function listWorkItems(
  projectId: Types.ObjectId,
  query: WorkItemListQuery,
): Promise<PaginatedResponse<WorkItemDto>> {
  const filter: Record<string, unknown> = { projectId };

  if (query.type !== 'all') {
    filter.type = query.type;
  }
  if (query.status !== 'all') {
    filter.status = query.status;
  }
  if (query.priority !== 'all') {
    filter.priority = query.priority;
  }
  if (query.assigneeId) {
    if (query.assigneeId === 'unassigned') {
      filter.assigneeId = null;
    } else {
      filter.assigneeId = parseObjectId(query.assigneeId, 'assigneeId');
    }
  }
  if (query.label) {
    filter.labels = query.label;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { key: regex }, { labels: regex }];
  }

  const direction = query.sortOrder === 'asc' ? 1 : -1;
  const sortObj: Record<string, 1 | -1> =
    query.sortBy === 'order'
      ? { order: direction, createdAt: 1 }
      : { [query.sortBy]: direction, _id: -1 };

  const skip = (query.page - 1) * query.limit;

  const [docs, total] = await Promise.all([
    WorkItemModel.find(filter).sort(sortObj).skip(skip).limit(query.limit),
    WorkItemModel.countDocuments(filter),
  ]);

  const items = await hydrateWorkItems(docs);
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

export async function getWorkItemById(
  projectId: Types.ObjectId,
  workItemIdParam: string,
): Promise<WorkItemDto> {
  const workItemId = parseObjectId(workItemIdParam, 'workItemId');
  const item = await WorkItemModel.findOne({ _id: workItemId, projectId });
  if (!item) {
    throw notFound('Work item not found in this project');
  }
  const [dto] = await hydrateWorkItems([item]);
  return dto;
}

export async function createWorkItem(
  project: ProjectDocument,
  actorId: Types.ObjectId,
  input: CreateWorkItemInput,
): Promise<WorkItemDto> {
  if (project.status === 'archived') {
    throw badRequest('Cannot create work items in an archived project');
  }

  const assigneeId = await validateEligibleAssignee(project._id, input.assigneeId);

  const created = await withTransaction(async (session) => {
    const updatedProject = await ProjectModel.findOneAndUpdate(
      { _id: project._id },
      { $inc: { workItemSequence: 1 } },
      { returnDocument: 'after', session },
    );
    if (!updatedProject) {
      throw notFound('Project not found');
    }

    const lastInColumn = await WorkItemModel.findOne({
      projectId: project._id,
      status: input.status,
    })
      .sort({ order: -1 })
      .session(session);

    const nextOrder = lastInColumn ? lastInColumn.order + 1 : 0;
    const itemKey = `${updatedProject.key}-${updatedProject.workItemSequence}`;

    const [item] = await WorkItemModel.create(
      [
        {
          projectId: project._id,
          key: itemKey,
          title: input.title,
          description: input.description,
          type: input.type,
          priority: input.priority,
          status: input.status,
          order: nextOrder,
          assigneeId,
          reporterId: actorId,
          labels: Array.from(new Set(input.labels)),
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
          completedAt: input.status === 'done' ? new Date() : null,
        },
      ],
      { session },
    );

    await recordActivity(
      {
        projectId: project._id,
        actorId,
        action: 'work_item_created',
        targetType: 'work_item',
        targetId: item._id.toString(),
        summary: `Created ${item.type} ${item.key}: ${item.title}`,
        metadata: { key: item.key, type: item.type, priority: item.priority },
      },
      session,
    );

    if (assigneeId) {
      const assignee = await UserModel.findById(assigneeId).session(session);
      await recordActivity(
        {
          projectId: project._id,
          actorId,
          action: 'work_item_assigned',
          targetType: 'work_item',
          targetId: item._id.toString(),
          summary: `Assigned ${item.key} to ${assignee ? assignee.name : 'team member'}`,
          metadata: { key: item.key, assigneeId: assigneeId.toString() },
        },
        session,
      );
    }

    return item;
  });

  const [dto] = await hydrateWorkItems([created]);
  return dto;
}

export async function updateWorkItem(
  project: ProjectDocument,
  workItemIdParam: string,
  actorId: Types.ObjectId,
  input: UpdateWorkItemInput,
): Promise<WorkItemDto> {
  if (project.status === 'archived') {
    throw badRequest('Cannot modify work items in an archived project');
  }

  const workItemId = parseObjectId(workItemIdParam, 'workItemId');
  const item = await WorkItemModel.findOne({ _id: workItemId, projectId: project._id });
  if (!item) {
    throw notFound('Work item not found in this project');
  }

  let nextAssigneeId: Types.ObjectId | null | undefined;
  if (input.assigneeId !== undefined) {
    nextAssigneeId = await validateEligibleAssignee(project._id, input.assigneeId);
  }

  const previousStatus = item.status;
  const previousAssignee = item.assigneeId ? item.assigneeId.toString() : null;

  await withTransaction(async (session) => {
    const doc = await WorkItemModel.findOne({ _id: workItemId, projectId: project._id }).session(
      session,
    );
    if (!doc) {
      throw notFound('Work item not found in this project');
    }

    if (input.title !== undefined) doc.title = input.title;
    if (input.description !== undefined) doc.description = input.description;
    if (input.type !== undefined) doc.type = input.type;
    if (input.priority !== undefined) doc.priority = input.priority;
    if (input.labels !== undefined) doc.labels = Array.from(new Set(input.labels));
    if (input.dueDate !== undefined) {
      doc.dueDate = input.dueDate ? new Date(input.dueDate) : null;
    }

    if (nextAssigneeId !== undefined) {
      doc.assigneeId = nextAssigneeId;
    }

    if (input.status !== undefined && input.status !== previousStatus) {
      const lastInTarget = await WorkItemModel.findOne({
        projectId: project._id,
        status: input.status,
      })
        .sort({ order: -1 })
        .session(session);
      doc.status = input.status;
      doc.order = lastInTarget ? lastInTarget.order + 1 : 0;
      if (input.status === 'done') {
        doc.completedAt = new Date();
      } else if (previousStatus === 'done') {
        doc.completedAt = null;
      }
    }

    await doc.save({ session });

    const newAssignee = doc.assigneeId ? doc.assigneeId.toString() : null;
    if (nextAssigneeId !== undefined && newAssignee !== previousAssignee) {
      const assigneeUser = doc.assigneeId
        ? await UserModel.findById(doc.assigneeId).session(session)
        : null;
      await recordActivity(
        {
          projectId: project._id,
          actorId,
          action: 'work_item_assigned',
          targetType: 'work_item',
          targetId: doc._id.toString(),
          summary: assigneeUser
            ? `Assigned ${doc.key} to ${assigneeUser.name}`
            : `Unassigned ${doc.key}`,
          metadata: { key: doc.key, assigneeId: newAssignee },
        },
        session,
      );
    }

    if (input.status !== undefined && input.status !== previousStatus) {
      const isCompleted = input.status === 'done';
      await recordActivity(
        {
          projectId: project._id,
          actorId,
          action: isCompleted ? 'work_item_completed' : 'work_item_status_changed',
          targetType: 'work_item',
          targetId: doc._id.toString(),
          summary: isCompleted
            ? `Completed ${doc.key}: ${doc.title}`
            : `Moved ${doc.key} from ${WORK_ITEM_STATUS_LABELS[previousStatus]} to ${WORK_ITEM_STATUS_LABELS[input.status]}`,
          metadata: {
            key: doc.key,
            previousStatus,
            newStatus: input.status,
          },
        },
        session,
      );
    } else if (
      input.title !== undefined ||
      input.description !== undefined ||
      input.priority !== undefined ||
      input.type !== undefined ||
      input.labels !== undefined ||
      input.dueDate !== undefined
    ) {
      await recordActivity(
        {
          projectId: project._id,
          actorId,
          action: 'work_item_updated',
          targetType: 'work_item',
          targetId: doc._id.toString(),
          summary: `Updated ${doc.key}: ${doc.title}`,
          metadata: { key: doc.key },
        },
        session,
      );
    }
  });

  return getWorkItemById(project._id, workItemIdParam);
}

export async function moveWorkItem(
  project: ProjectDocument,
  workItemIdParam: string,
  actorId: Types.ObjectId,
  input: MoveWorkItemInput,
): Promise<WorkItemDto> {
  if (project.status === 'archived') {
    throw badRequest('Cannot move work items in an archived project');
  }

  const workItemId = parseObjectId(workItemIdParam, 'workItemId');

  await withTransaction(async (session) => {
    const item = await WorkItemModel.findOne({ _id: workItemId, projectId: project._id }).session(
      session,
    );
    if (!item) {
      throw notFound('Work item not found in this project');
    }

    const sourceStatus = item.status;
    const targetStatus = input.status;

    if (sourceStatus === targetStatus) {
      const columnItems = await WorkItemModel.find({
        projectId: project._id,
        status: sourceStatus,
      })
        .sort({ order: 1, createdAt: 1 })
        .session(session);

      const withoutItem = columnItems.filter((doc) => !doc._id.equals(item._id));
      const clampedIndex = Math.max(0, Math.min(input.targetOrder, withoutItem.length));
      withoutItem.splice(clampedIndex, 0, item);

      await Promise.all(
        withoutItem.map((doc, idx) =>
          WorkItemModel.updateOne({ _id: doc._id }, { $set: { order: idx } }, { session }),
        ),
      );
    } else {
      const [sourceItems, targetItems] = await Promise.all([
        WorkItemModel.find({ projectId: project._id, status: sourceStatus })
          .sort({ order: 1, createdAt: 1 })
          .session(session),
        WorkItemModel.find({ projectId: project._id, status: targetStatus })
          .sort({ order: 1, createdAt: 1 })
          .session(session),
      ]);

      const remainingSource = sourceItems.filter((doc) => !doc._id.equals(item._id));
      const clampedTargetIndex = Math.max(0, Math.min(input.targetOrder, targetItems.length));
      targetItems.splice(clampedTargetIndex, 0, item);

      const completedAt =
        targetStatus === 'done'
          ? new Date()
          : sourceStatus === 'done'
            ? null
            : item.completedAt;

      await Promise.all([
        ...remainingSource.map((doc, idx) =>
          WorkItemModel.updateOne({ _id: doc._id }, { $set: { order: idx } }, { session }),
        ),
        ...targetItems.map((doc, idx) =>
          WorkItemModel.updateOne(
            { _id: doc._id },
            {
              $set: {
                order: idx,
                ...(doc._id.equals(item._id) ? { status: targetStatus, completedAt } : {}),
              },
            },
            { session },
          ),
        ),
      ]);

      const isCompleted = targetStatus === 'done';
      await recordActivity(
        {
          projectId: project._id,
          actorId,
          action: isCompleted ? 'work_item_completed' : 'work_item_status_changed',
          targetType: 'work_item',
          targetId: item._id.toString(),
          summary: isCompleted
            ? `Completed ${item.key}: ${item.title}`
            : `Moved ${item.key} from ${WORK_ITEM_STATUS_LABELS[sourceStatus]} to ${WORK_ITEM_STATUS_LABELS[targetStatus]}`,
          metadata: {
            key: item.key,
            previousStatus: sourceStatus,
            newStatus: targetStatus,
          },
        },
        session,
      );
    }
  });

  return getWorkItemById(project._id, workItemIdParam);
}

export async function deleteWorkItem(
  project: ProjectDocument,
  workItemIdParam: string,
  actorId: Types.ObjectId,
): Promise<void> {
  if (project.status === 'archived') {
    throw badRequest('Cannot delete work items in an archived project');
  }

  const workItemId = parseObjectId(workItemIdParam, 'workItemId');

  await withTransaction(async (session) => {
    const item = await WorkItemModel.findOne({ _id: workItemId, projectId: project._id }).session(
      session,
    );
    if (!item) {
      throw notFound('Work item not found in this project');
    }

    await CommentModel.deleteMany({ workItemId: item._id, projectId: project._id }, { session });
    await WorkItemModel.deleteOne({ _id: item._id }, { session });

    await recordActivity(
      {
        projectId: project._id,
        actorId,
        action: 'work_item_deleted',
        targetType: 'work_item',
        targetId: item._id.toString(),
        summary: `Deleted ${item.type} ${item.key}: ${item.title}`,
        metadata: { key: item.key },
      },
      session,
    );
  });
}
