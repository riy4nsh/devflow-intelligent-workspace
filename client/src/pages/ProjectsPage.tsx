import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { createProjectSchema, type CreateProjectInput } from '@devflow/shared';
import { Plus, Search, Users } from 'lucide-react';
import { ApiClientError } from '../api/client';
import { projectsApi } from '../api/endpoints';
import {
  Avatar,
  EmptyState,
  ErrorState,
  HealthBadge,
  LoadingState,
  Modal,
  RoleBadge,
} from '../components/ui';

export function ProjectsPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialStatusParam = searchParams.get('status');
  const initialStatus: 'active' | 'archived' | 'all' =
    initialStatusParam === 'all' ||
    initialStatusParam === 'archived' ||
    initialStatusParam === 'active'
      ? initialStatusParam
      : 'active';
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'active' | 'archived' | 'all'>(initialStatus);
  const [sortBy, setSortBy] = useState<'updatedAt' | 'createdAt' | 'name' | 'key'>('updatedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const projectsQuery = useQuery({
    queryKey: ['projects', { search, status, sortBy, sortOrder, page }],
    queryFn: () =>
      projectsApi.list({
        search: search.trim() || undefined,
        status,
        sortBy,
        sortOrder,
        page,
        limit: 9,
      }),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.input<typeof createProjectSchema>, unknown, CreateProjectInput>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { name: '', key: '', description: '' },
  });

  const createMutation = useMutation({
    mutationFn: (input: CreateProjectInput) => projectsApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setCreateOpen(false);
      setCreateError(null);
      reset();
    },
    onError: (err) => {
      setCreateError(err instanceof ApiClientError ? err.message : 'Failed to create project');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create, organize, and monitor your team&apos;s software projects.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreateError(null);
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        >
          <Plus className="h-4 w-4" />
          New project
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by project name, key, or description..."
            aria-label="Search projects"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        <select
          aria-label="Filter projects by status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as 'active' | 'archived' | 'all');
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="active">Active projects</option>
          <option value="archived">Archived projects</option>
          <option value="all">All projects</option>
        </select>

        <select
          aria-label="Sort projects"
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => {
            const [field, order] = e.target.value.split(':');
            setSortBy(field as 'updatedAt' | 'createdAt' | 'name' | 'key');
            setSortOrder(order as 'asc' | 'desc');
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          <option value="updatedAt:desc">Recently updated</option>
          <option value="createdAt:desc">Newest first</option>
          <option value="name:asc">Name (A-Z)</option>
          <option value="key:asc">Key (A-Z)</option>
        </select>
      </div>

      {projectsQuery.isLoading ? (
        <LoadingState label="Loading projects..." />
      ) : projectsQuery.isError ? (
        <ErrorState
          message={projectsQuery.error.message}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : projectsQuery.data && projectsQuery.data.items.length === 0 ? (
        <EmptyState
          title="No matching projects"
          description="Try clearing your filters or create a new software project to get started."
          action={
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Create project
            </button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projectsQuery.data!.items.map((project) => (
              <Link
                key={project.id}
                to={`/projects/${project.id}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-card transition-all hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                        {project.key}
                      </span>
                      {project.currentUserRole && <RoleBadge role={project.currentUserRole} />}
                    </div>
                    <HealthBadge status={project.health.status} score={project.health.score} />
                  </div>

                  <h2 className="mt-3 text-base font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                    {project.name}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
                    {project.description || 'No project description provided.'}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Completion</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {project.stats.completionPercentage}% ({project.stats.completedItems}/
                        {project.stats.totalItems})
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${project.stats.completionPercentage}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-2">
                      <Avatar
                        name={project.owner.name}
                        avatarId={project.owner.avatarId}
                        email={project.owner.email}
                        color={project.owner.avatarColor}
                        roleLabel="Project Owner"
                        size="xs"
                      />
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {project.stats.memberCount} members
                      </span>
                    </span>
                    <span>
                      {project.stats.bugCount} bugs • {project.stats.overdueItems} overdue
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {projectsQuery.data!.pagination.totalPages > 1 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900">
              <span className="text-slate-500 dark:text-slate-400">
                Page {projectsQuery.data!.pagination.page} of{' '}
                {projectsQuery.data!.pagination.totalPages} ({projectsQuery.data!.pagination.total}{' '}
                projects)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= projectsQuery.data!.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      <Modal open={createOpen} title="Create new project" onClose={() => setCreateOpen(false)}>
        {createError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {createError}
          </div>
        )}
        <form
          onSubmit={handleSubmit((data) => createMutation.mutate(data))}
          className="space-y-4"
          noValidate
        >
          <div>
            <label
              htmlFor="project-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Project name
            </label>
            <input
              id="project-name"
              type="text"
              {...register('name')}
              placeholder="Payments Platform"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="project-key"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Project key
            </label>
            <input
              id="project-key"
              type="text"
              {...register('key')}
              placeholder="PAY"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <p className="mt-1 text-xs text-slate-500">
              2–10 uppercase letters/numbers used to prefix work items (e.g. PAY-1).
            </p>
            {errors.key && <p className="mt-1 text-xs text-rose-600">{errors.key.message}</p>}
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <textarea
              id="project-description"
              rows={3}
              {...register('description')}
              placeholder="Outline scope, goals, and core services..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-600">{errors.description.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {createMutation.isPending ? 'Creating...' : 'Create project'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
