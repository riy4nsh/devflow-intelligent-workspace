import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  WORK_ITEM_PRIORITIES,
  WORK_ITEM_PRIORITY_LABELS,
  WORK_ITEM_STATUSES,
  WORK_ITEM_STATUS_LABELS,
  WORK_ITEM_TYPES,
  type ProjectMemberDto,
  type WorkItemStatus,
} from '@devflow/shared';
import { ApiClientError } from '../../api/client';
import { workItemsApi } from '../../api/endpoints';
import { Modal } from '../../components/ui';

const formSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
  description: z.string().trim().max(5000).optional(),
  type: z.enum(WORK_ITEM_TYPES),
  priority: z.enum(WORK_ITEM_PRIORITIES),
  status: z.enum(WORK_ITEM_STATUSES),
  assigneeId: z.string().optional(),
  labelsText: z.string().optional(),
  dueDate: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function WorkItemFormModal({
  open,
  projectId,
  members,
  defaultStatus = 'backlog',
  onClose,
}: {
  open: boolean;
  projectId: string;
  members: ProjectMemberDto[];
  defaultStatus?: WorkItemStatus;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      description: '',
      type: 'task',
      priority: 'medium',
      status: defaultStatus,
      assigneeId: '',
      labelsText: '',
      dueDate: '',
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        title: '',
        description: '',
        type: 'task',
        priority: 'medium',
        status: defaultStatus,
        assigneeId: '',
        labelsText: '',
        dueDate: '',
      });
      setServerError(null);
    }
  }, [open, defaultStatus, reset]);

  const createMutation = useMutation({
    mutationFn: (values: FormValues) => {
      const labels = (values.labelsText || '')
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean);

      return workItemsApi.create(projectId, {
        title: values.title,
        description: values.description || '',
        type: values.type,
        priority: values.priority,
        status: values.status,
        assigneeId: values.assigneeId ? values.assigneeId : null,
        labels,
        dueDate: values.dueDate ? new Date(`${values.dueDate}T12:00:00.000Z`).toISOString() : null,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['workItems', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setServerError(null);
      reset();
      onClose();
    },
    onError: (err) => {
      setServerError(err instanceof ApiClientError ? err.message : 'Failed to create work item');
    },
  });

  return (
    <Modal open={open} title="Create work item" onClose={onClose} maxWidth="max-w-xl">
      {serverError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {serverError}
        </div>
      )}

      <form
        onSubmit={handleSubmit((values) => createMutation.mutate(values))}
        className="space-y-4"
        noValidate
      >
        <div>
          <label
            htmlFor="wi-title"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Title
          </label>
          <input
            id="wi-title"
            type="text"
            {...register('title')}
            placeholder="Implement webhook signature validation"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
          {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title.message}</p>}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="wi-type"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Type
            </label>
            <select
              id="wi-type"
              {...register('type')}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="task">Task</option>
              <option value="bug">Bug</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="wi-priority"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Priority
            </label>
            <select
              id="wi-priority"
              {...register('priority')}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {WORK_ITEM_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {WORK_ITEM_PRIORITY_LABELS[priority]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="wi-status"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Status
            </label>
            <select
              id="wi-status"
              {...register('status')}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              {WORK_ITEM_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {WORK_ITEM_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="wi-assignee"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Assignee
            </label>
            <select
              id="wi-assignee"
              {...register('assigneeId')}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.name} ({m.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="wi-due"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Due date
            </label>
            <input
              id="wi-due"
              type="date"
              {...register('dueDate')}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="wi-labels"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Labels (comma separated)
          </label>
          <input
            id="wi-labels"
            type="text"
            {...register('labelsText')}
            placeholder="api, security, backend"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="wi-description"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            Description
          </label>
          <textarea
            id="wi-description"
            rows={4}
            {...register('description')}
            placeholder="Describe acceptance criteria, reproduction steps, or context..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {createMutation.isPending ? 'Creating...' : 'Create work item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
