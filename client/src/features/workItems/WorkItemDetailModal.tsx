import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  WORK_ITEM_PRIORITIES,
  WORK_ITEM_PRIORITY_LABELS,
  WORK_ITEM_STATUSES,
  WORK_ITEM_STATUS_LABELS,
  canDeleteComment,
  hasProjectPermission,
  type ProjectMemberDto,
  type ProjectRole,
  type WorkItemDto,
  type WorkItemPriority,
  type WorkItemStatus,
  type WorkItemType,
} from '@devflow/shared';
import { Bug, CheckSquare, MessageSquare, Send, Trash2 } from 'lucide-react';
import { ApiClientError } from '../../api/client';
import { commentsApi, workItemsApi } from '../../api/endpoints';
import { Avatar, LoadingState, Modal } from '../../components/ui';
import { formatRelativeDateTime, formatShortDate } from '../../utils/format';
import { useAuth } from '../../hooks/useAuth';

export function WorkItemDetailModal({
  workItem,
  projectId,
  projectArchived,
  projectRole,
  members,
  onClose,
}: {
  workItem: WorkItemDto | null;
  projectId: string;
  projectArchived: boolean;
  projectRole: ProjectRole | null;
  members: ProjectMemberDto[];
  onClose: () => void;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<WorkItemType>('task');
  const [priority, setPriority] = useState<WorkItemPriority>('medium');
  const [status, setStatus] = useState<WorkItemStatus>('backlog');
  const [assigneeId, setAssigneeId] = useState('');
  const [labelsText, setLabelsText] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const [commentsPage, setCommentsPage] = useState(1);

  useEffect(() => {
    if (workItem) {
      setTitle(workItem.title);
      setDescription(workItem.description);
      setType(workItem.type);
      setPriority(workItem.priority);
      setStatus(workItem.status);
      setAssigneeId(workItem.assignee?.id ?? '');
      setLabelsText(workItem.labels.join(', '));
      setDueDate(workItem.dueDate ? workItem.dueDate.slice(0, 10) : '');
      setSaveError(null);
      setConfirmDelete(false);
      setCommentError(null);
      setCommentsPage(1);
    }
  }, [workItem]);

  const canEdit =
    !projectArchived && hasProjectPermission(user?.globalRole, projectRole, 'workItem:edit');
  const canDelete =
    !projectArchived && hasProjectPermission(user?.globalRole, projectRole, 'workItem:delete');
  const canComment =
    !projectArchived && hasProjectPermission(user?.globalRole, projectRole, 'comment:create');

  const commentsQuery = useQuery({
    queryKey: ['comments', projectId, workItem?.id, commentsPage],
    queryFn: () => commentsApi.list(projectId, workItem!.id, commentsPage, 10),
    enabled: Boolean(workItem),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      workItemsApi.update(projectId, workItem!.id, {
        title: title.trim(),
        description: description.trim(),
        type,
        priority,
        status,
        assigneeId: assigneeId || null,
        labels: labelsText
          .split(',')
          .map((l) => l.trim())
          .filter(Boolean),
        dueDate: dueDate ? new Date(`${dueDate}T12:00:00.000Z`).toISOString() : null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workItems', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setSaveError(null);
      onClose();
    },
    onError: (err) => {
      setSaveError(err instanceof ApiClientError ? err.message : 'Failed to update work item');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => workItemsApi.delete(projectId, workItem!.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workItems', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      onClose();
    },
    onError: (err) => {
      setSaveError(err instanceof ApiClientError ? err.message : 'Failed to delete work item');
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: () => commentsApi.create(projectId, workItem!.id, { body: commentBody.trim() }),
    onSuccess: () => {
      setCommentBody('');
      setCommentError(null);
      void queryClient.invalidateQueries({ queryKey: ['comments', projectId, workItem!.id] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
    },
    onError: (err) => {
      setCommentError(err instanceof ApiClientError ? err.message : 'Failed to add comment');
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) => commentsApi.delete(projectId, workItem!.id, commentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['comments', projectId, workItem!.id] });
    },
  });

  if (!workItem) {
    return null;
  }

  return (
    <Modal
      open={Boolean(workItem)}
      title={`${workItem.key} — ${workItem.type === 'bug' ? 'Bug' : 'Task'}`}
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-6">
        {saveError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {saveError}
          </div>
        )}

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            {workItem.type === 'bug' ? (
              <Bug className="h-4 w-4 text-rose-600" />
            ) : (
              <CheckSquare className="h-4 w-4 text-indigo-600" />
            )}
            <span className="inline-flex items-center gap-1.5">
              <Avatar
                name={workItem.reporter.name}
                avatarId={workItem.reporter.avatarId}
                email={workItem.reporter.email}
                color={workItem.reporter.avatarColor}
                size="xs"
              />
              <span>Reported by {workItem.reporter.name}</span>
            </span>
            <span>•</span>
            <span>Created {formatShortDate(workItem.createdAt)}</span>
          </div>

          <div>
            <label
              htmlFor="detail-title"
              className="block text-xs font-medium uppercase tracking-wider text-slate-500"
            >
              Title
            </label>
            <input
              id="detail-title"
              type="text"
              disabled={!canEdit}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 disabled:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="detail-type" className="block text-xs font-medium text-slate-500">
                Type
              </label>
              <select
                id="detail-type"
                disabled={!canEdit}
                value={type}
                onChange={(e) => setType(e.target.value as WorkItemType)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="task">Task</option>
                <option value="bug">Bug</option>
              </select>
            </div>

            <div>
              <label htmlFor="detail-status" className="block text-xs font-medium text-slate-500">
                Status
              </label>
              <select
                id="detail-status"
                disabled={!canEdit}
                value={status}
                onChange={(e) => setStatus(e.target.value as WorkItemStatus)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {WORK_ITEM_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {WORK_ITEM_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="detail-priority" className="block text-xs font-medium text-slate-500">
                Priority
              </label>
              <select
                id="detail-priority"
                disabled={!canEdit}
                value={priority}
                onChange={(e) => setPriority(e.target.value as WorkItemPriority)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {WORK_ITEM_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {WORK_ITEM_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="detail-assignee" className="block text-xs font-medium text-slate-500">
                Assignee
              </label>
              <select
                id="detail-assignee"
                disabled={!canEdit}
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.user.id} value={m.user.id}>
                    {m.user.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="detail-due" className="block text-xs font-medium text-slate-500">
                Due date
              </label>
              <input
                id="detail-due"
                type="date"
                disabled={!canEdit}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="detail-labels" className="block text-xs font-medium text-slate-500">
                Labels
              </label>
              <input
                id="detail-labels"
                type="text"
                disabled={!canEdit}
                value={labelsText}
                onChange={(e) => setLabelsText(e.target.value)}
                placeholder="api, auth"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="detail-desc" className="block text-xs font-medium text-slate-500">
              Description
            </label>
            <textarea
              id="detail-desc"
              rows={3}
              disabled={!canEdit}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {canDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-rose-700 dark:text-rose-300">
                    Delete {workItem.key}?
                  </span>
                  <button
                    type="button"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate()}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    {deleteMutation.isPending ? 'Deleting...' : 'Confirm delete'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete work item
                </button>
              )
            ) : (
              <span />
            )}

            {canEdit && (
              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() => {
                  if (title.trim().length < 2) {
                    setSaveError('Title must be at least 2 characters');
                    return;
                  }
                  updateMutation.mutate();
                }}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {updateMutation.isPending ? 'Saving...' : 'Save changes'}
              </button>
            )}
          </div>
        </div>

        <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="mb-3 flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-slate-500" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Discussion ({commentsQuery.data?.pagination.total ?? 0})
            </h3>
          </div>

          {commentsQuery.isLoading ? (
            <LoadingState label="Loading comments..." />
          ) : commentsQuery.data && commentsQuery.data.items.length > 0 ? (
            <ul className="space-y-3">
              {commentsQuery.data.items.map((comment) => {
                const allowDelete =
                  user &&
                  canDeleteComment(user.globalRole, projectRole, user.id, comment.author.id);
                return (
                  <li
                    key={comment.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Avatar
                          name={comment.author.name}
                          avatarId={comment.author.avatarId}
                          email={comment.author.email}
                          color={comment.author.avatarColor}
                          size="xs"
                        />
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {comment.author.name}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {formatRelativeDateTime(comment.createdAt)}
                        </span>
                      </div>
                      {allowDelete && (
                        <button
                          type="button"
                          onClick={() => deleteCommentMutation.mutate(comment.id)}
                          aria-label="Delete comment"
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
                      {comment.body}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
              No comments yet. Share updates or technical notes below.
            </p>
          )}

          {commentsQuery.data && commentsQuery.data.pagination.totalPages > 1 && (
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                disabled={commentsPage <= 1}
                onClick={() => setCommentsPage((p) => p - 1)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs disabled:opacity-50 dark:border-slate-700"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={commentsPage >= commentsQuery.data.pagination.totalPages}
                onClick={() => setCommentsPage((p) => p + 1)}
                className="rounded border border-slate-300 px-2.5 py-1 text-xs disabled:opacity-50 dark:border-slate-700"
              >
                Next
              </button>
            </div>
          )}

          {canComment && (
            <form
              className="mt-4 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!commentBody.trim()) {
                  setCommentError('Comment cannot be empty');
                  return;
                }
                addCommentMutation.mutate();
              }}
            >
              {commentError && <p className="text-xs text-rose-600">{commentError}</p>}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                  placeholder="Write a comment..."
                  aria-label="Add a comment"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={addCommentMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  Post
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </Modal>
  );
}
