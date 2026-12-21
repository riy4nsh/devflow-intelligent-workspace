import type { Types } from 'mongoose';
import {
  canDeleteComment,
  type CommentDto,
  type CreateCommentInput,
  type GlobalRole,
  type PaginatedResponse,
  type PaginationQuery,
  type ProjectRole,
} from '@devflow/shared';
import { CommentModel } from '../../models/Comment.js';
import type { ProjectDocument } from '../../models/Project.js';
import { UserModel } from '../../models/User.js';
import { WorkItemModel } from '../../models/WorkItem.js';
import { badRequest, forbidden, notFound } from '../../utils/appError.js';
import { parseObjectId } from '../../utils/objectId.js';
import { serializeComment } from '../../utils/serializers.js';
import { withTransaction } from '../../utils/transactions.js';
import { recordActivity } from '../activity/activityService.js';

export async function listComments(
  projectId: Types.ObjectId,
  workItemIdParam: string,
  query: PaginationQuery,
): Promise<PaginatedResponse<CommentDto>> {
  const workItemId = parseObjectId(workItemIdParam, 'workItemId');
  const workItem = await WorkItemModel.findOne({ _id: workItemId, projectId });
  if (!workItem) {
    throw notFound('Work item not found in this project');
  }

  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    CommentModel.find({ workItemId, projectId })
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(query.limit),
    CommentModel.countDocuments({ workItemId, projectId }),
  ]);

  const authorIds = Array.from(new Set(docs.map((c) => c.authorId.toString())));
  const authors = await UserModel.find({ _id: { $in: authorIds } });
  const authorMap = new Map(authors.map((u) => [u._id.toString(), u]));

  const items = docs
    .map((doc) => {
      const author = authorMap.get(doc.authorId.toString());
      if (!author) return null;
      return serializeComment(doc, author);
    })
    .filter((item): item is CommentDto => item !== null);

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

export async function createComment(
  project: ProjectDocument,
  workItemIdParam: string,
  actorId: Types.ObjectId,
  input: CreateCommentInput,
): Promise<CommentDto> {
  if (project.status === 'archived') {
    throw badRequest('Cannot comment on work items in an archived project');
  }

  const workItemId = parseObjectId(workItemIdParam, 'workItemId');
  const workItem = await WorkItemModel.findOne({ _id: workItemId, projectId: project._id });
  if (!workItem) {
    throw notFound('Work item not found in this project');
  }

  const created = await withTransaction(async (session) => {
    const [comment] = await CommentModel.create(
      [
        {
          projectId: project._id,
          workItemId: workItem._id,
          authorId: actorId,
          body: input.body,
        },
      ],
      { session },
    );

    await recordActivity(
      {
        projectId: project._id,
        actorId,
        action: 'comment_added',
        targetType: 'comment',
        targetId: comment._id.toString(),
        summary: `Commented on ${workItem.key}: ${workItem.title}`,
        metadata: { workItemId: workItem._id.toString(), key: workItem.key },
      },
      session,
    );

    return comment;
  });

  const author = await UserModel.findById(actorId);
  if (!author) {
    throw notFound('Comment author not found');
  }

  return serializeComment(created, author);
}

export async function deleteComment(
  project: ProjectDocument,
  workItemIdParam: string,
  commentIdParam: string,
  actorId: string,
  actorGlobalRole: GlobalRole,
  actorProjectRole: ProjectRole | null,
): Promise<void> {
  if (project.status === 'archived') {
    throw badRequest('Cannot delete comments in an archived project');
  }

  const workItemId = parseObjectId(workItemIdParam, 'workItemId');
  const commentId = parseObjectId(commentIdParam, 'commentId');

  const comment = await CommentModel.findOne({
    _id: commentId,
    workItemId,
    projectId: project._id,
  });

  if (!comment) {
    throw notFound('Comment not found');
  }

  if (
    !canDeleteComment(
      actorGlobalRole,
      actorProjectRole,
      actorId,
      comment.authorId.toString(),
    )
  ) {
    throw forbidden('You do not have permission to delete this comment');
  }

  await CommentModel.deleteOne({ _id: comment._id });
}
