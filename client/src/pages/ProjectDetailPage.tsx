import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PROJECT_ROLES,
  PROJECT_ROLE_LABELS,
  WORK_ITEM_PRIORITIES,
  WORK_ITEM_PRIORITY_LABELS,
  WORK_ITEM_STATUSES,
  WORK_ITEM_STATUS_LABELS,
  canManageMemberRole,
  hasProjectPermission,
  type ProjectRole,
  type WorkItemDto,
  type WorkItemStatus,
} from '@devflow/shared';
import {
  Activity,
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Bug,
  CheckCircle2,
  CheckSquare,
  Edit3,
  Kanban,
  ListTodo,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ApiClientError } from '../api/client';
import { activityApi, analyticsApi, projectsApi, usersApi, workItemsApi } from '../api/endpoints';
import {
  Avatar,
  EmptyState,
  ErrorState,
  HealthBadge,
  LoadingState,
  Modal,
  PriorityBadge,
  RoleBadge,
  StatusBadge,
} from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { formatRelativeDateTime, formatShortDate } from '../utils/format';
import {
  CompletionTrendChart,
  PriorityDistributionChart,
  ProjectHealthBreakdown,
  StatusDistributionChart,
  WorkloadDistributionChart,
} from '../features/analytics/AnalyticsCharts';
import { KanbanBoard } from '../features/kanban/KanbanBoard';
import { WorkItemDetailModal } from '../features/workItems/WorkItemDetailModal';
import { WorkItemFormModal } from '../features/workItems/WorkItemFormModal';

type ProjectTab = 'board' | 'list' | 'overview' | 'members' | 'activity' | 'analytics';

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<ProjectTab>('board');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [assigneeFilter, setAssigneeFilter] = useState('');
  const [listPage, setListPage] = useState(1);
  const [activityPage, setActivityPage] = useState(1);

  const [createItemOpen, setCreateItemOpen] = useState(false);
  const [defaultCreateStatus, setDefaultCreateStatus] = useState<WorkItemStatus>('backlog');
  const [selectedItem, setSelectedItem] = useState<WorkItemDto | null>(null);

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);

  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [memberEmail, setMemberEmail] = useState('');
  const [memberRole, setMemberRole] = useState<ProjectRole>('developer');
  const [memberError, setMemberError] = useState<string | null>(null);

  const projectQuery = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectsApi.get(projectId!),
    enabled: Boolean(projectId),
  });

  const membersQuery = useQuery({
    queryKey: ['members', projectId],
    queryFn: () => projectsApi.listMembers(projectId!),
    enabled: Boolean(projectId),
  });

  const boardQueryKey = [
    'workItems',
    projectId,
    'board',
    { search, typeFilter, priorityFilter, assigneeFilter },
  ];

  const boardItemsQuery = useQuery({
    queryKey: boardQueryKey,
    queryFn: () =>
      workItemsApi.list(projectId!, {
        search: search.trim() || undefined,
        type: typeFilter,
        priority: priorityFilter,
        assigneeId: assigneeFilter || undefined,
        sortBy: 'order',
        sortOrder: 'asc',
        limit: 200,
      }),
    enabled: Boolean(projectId) && activeTab === 'board',
  });

  const listItemsQuery = useQuery({
    queryKey: [
      'workItems',
      projectId,
      'list',
      { search, typeFilter, statusFilter, priorityFilter, assigneeFilter, listPage },
    ],
    queryFn: () =>
      workItemsApi.list(projectId!, {
        search: search.trim() || undefined,
        type: typeFilter,
        status: statusFilter,
        priority: priorityFilter,
        assigneeId: assigneeFilter || undefined,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
        page: listPage,
        limit: 15,
      }),
    enabled: Boolean(projectId) && activeTab === 'list',
  });

  const activityQuery = useQuery({
    queryKey: ['activity', projectId, activityPage],
    queryFn: () => activityApi.listProject(projectId!, activityPage, 20),
    enabled: Boolean(projectId) && (activeTab === 'activity' || activeTab === 'overview'),
  });

  const analyticsQuery = useQuery({
    queryKey: ['analytics', 'project', projectId],
    queryFn: () => analyticsApi.projectOverview(projectId!),
    enabled: Boolean(projectId) && activeTab === 'analytics',
  });

  const userLookupQuery = useQuery({
    queryKey: ['users', 'lookup', memberEmail.trim()],
    queryFn: () => usersApi.lookup(memberEmail.trim()),
    enabled: addMemberOpen && memberEmail.trim().length >= 2,
  });

  const updateProjectMutation = useMutation({
    mutationFn: () =>
      projectsApi.update(projectId!, {
        name: editName.trim(),
        description: editDescription.trim(),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      setEditProjectOpen(false);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (shouldArchive: boolean) =>
      shouldArchive ? projectsApi.archive(projectId!) : projectsApi.restore(projectId!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
  });

  const deleteProjectMutation = useMutation({
    mutationFn: () => projectsApi.delete(projectId!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
      navigate('/projects');
    },
  });

  const addMemberMutation = useMutation({
    mutationFn: () =>
      projectsApi.addMember(projectId!, {
        email: memberEmail.trim(),
        role: memberRole,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['members', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['activity', projectId] });
      setAddMemberOpen(false);
      setMemberEmail('');
      setMemberRole('developer');
      setMemberError(null);
    },
    onError: (err) => {
      setMemberError(err instanceof ApiClientError ? err.message : 'Failed to add member');
    },
  });

  const updateMemberRoleMutation = useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: ProjectRole }) =>
      projectsApi.updateMember(projectId!, memberId, { role }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['members', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['activity', projectId] });
      setMemberError(null);
    },
    onError: (err) => {
      setMemberError(err instanceof ApiClientError ? err.message : 'Failed to update role');
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberId: string) => projectsApi.removeMember(projectId!, memberId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['members', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['project', projectId] });
      void queryClient.invalidateQueries({ queryKey: ['activity', projectId] });
      setMemberError(null);
    },
    onError: (err) => {
      setMemberError(err instanceof ApiClientError ? err.message : 'Failed to remove member');
    },
  });

  if (projectQuery.isLoading) {
    return <LoadingState label="Loading project workspace..." />;
  }

  if (projectQuery.isError) {
    return (
      <ErrorState
        message={projectQuery.error.message}
        onRetry={() => void projectQuery.refetch()}
      />
    );
  }

  const project = projectQuery.data!.project;
  const members = membersQuery.data?.items ?? [];
  const isArchived = project.status === 'archived';
  const role = project.currentUserRole;

  const canEditProject = hasProjectPermission(user?.globalRole, role, 'project:edit');
  const canArchiveProject = hasProjectPermission(user?.globalRole, role, 'project:archive');
  const canDeleteProject = hasProjectPermission(user?.globalRole, role, 'project:delete');
  const canManageMembers = hasProjectPermission(user?.globalRole, role, 'member:manage');
  const canCreateWorkItem =
    !isArchived && hasProjectPermission(user?.globalRole, role, 'workItem:create');
  const canEditWorkItem =
    !isArchived && hasProjectPermission(user?.globalRole, role, 'workItem:edit');

  const tabs: Array<{ id: ProjectTab; label: string; icon: typeof Kanban }> = [
    { id: 'board', label: 'Kanban Board', icon: Kanban },
    { id: 'list', label: 'Work Items', icon: ListTodo },
    { id: 'overview', label: 'Overview', icon: CheckSquare },
    { id: 'members', label: `Team (${members.length})`, icon: Users },
    { id: 'activity', label: 'Activity', icon: Activity },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-600 dark:text-slate-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to projects
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                {project.key}
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
                {project.name}
              </h1>
              {isArchived && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  Archived
                </span>
              )}
              {role && <RoleBadge role={role} />}
              <HealthBadge status={project.health.status} score={project.health.score} />
            </div>
            <p className="max-w-3xl text-sm text-slate-500 dark:text-slate-400">
              {project.description || 'No project description provided.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canCreateWorkItem && (
              <button
                type="button"
                onClick={() => {
                  setDefaultCreateStatus('backlog');
                  setCreateItemOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                New work item
              </button>
            )}
            {canEditProject && (
              <button
                type="button"
                onClick={() => {
                  setEditName(project.name);
                  setEditDescription(project.description);
                  setEditProjectOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit
              </button>
            )}
            {canArchiveProject && (
              <button
                type="button"
                disabled={archiveMutation.isPending}
                onClick={() => archiveMutation.mutate(!isArchived)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {isArchived ? (
                  <>
                    <ArchiveRestore className="h-3.5 w-3.5" />
                    Restore
                  </>
                ) : (
                  <>
                    <Archive className="h-3.5 w-3.5" />
                    Archive
                  </>
                )}
              </button>
            )}
            {canDeleteProject && (
              <button
                type="button"
                onClick={() => setDeleteProjectOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="border-b border-slate-200 dark:border-slate-800">
        <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label="Project sections">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {(activeTab === 'board' || activeTab === 'list') && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setListPage(1);
              }}
              placeholder="Search tasks, bugs, keys, labels..."
              aria-label="Search work items"
              className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setListPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">All types</option>
            <option value="task">Tasks</option>
            <option value="bug">Bugs</option>
          </select>

          {activeTab === 'list' && (
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setListPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">All statuses</option>
              {WORK_ITEM_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {WORK_ITEM_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setListPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="all">All priorities</option>
            {WORK_ITEM_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {WORK_ITEM_PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(e) => {
              setAssigneeFilter(e.target.value);
              setListPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <option value="">All assignees</option>
            <option value="unassigned">Unassigned</option>
            {members.map((m) => (
              <option key={m.user.id} value={m.user.id}>
                {m.user.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {activeTab === 'board' &&
        (boardItemsQuery.isLoading ? (
          <LoadingState label="Loading Kanban board..." />
        ) : boardItemsQuery.isError ? (
          <ErrorState
            message={boardItemsQuery.error.message}
            onRetry={() => void boardItemsQuery.refetch()}
          />
        ) : (
          <KanbanBoard
            projectId={project.id}
            queryKey={boardQueryKey}
            items={boardItemsQuery.data?.items ?? []}
            canEdit={canEditWorkItem}
            onSelectItem={setSelectedItem}
            onAddInColumn={(colStatus) => {
              setDefaultCreateStatus(colStatus);
              setCreateItemOpen(true);
            }}
          />
        ))}

      {activeTab === 'list' &&
        (listItemsQuery.isLoading ? (
          <LoadingState label="Loading work items..." />
        ) : listItemsQuery.isError ? (
          <ErrorState
            message={listItemsQuery.error.message}
            onRetry={() => void listItemsQuery.refetch()}
          />
        ) : listItemsQuery.data && listItemsQuery.data.items.length === 0 ? (
          <EmptyState
            title="No work items found"
            description="Adjust filters or create a new task or bug in this project."
          />
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
              <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-800/60">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Item
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Priority
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Assignee
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Due Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {listItemsQuery.data!.items.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {item.type === 'bug' ? (
                            <Bug className="h-4 w-4 shrink-0 text-rose-600" />
                          ) : (
                            <CheckSquare className="h-4 w-4 shrink-0 text-indigo-600" />
                          )}
                          <span className="font-mono text-xs font-semibold text-slate-500">
                            {item.key}
                          </span>
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {item.title}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3">
                        <PriorityBadge priority={item.priority} />
                      </td>
                      <td className="px-4 py-3">
                        {item.assignee ? (
                          <div className="flex items-center gap-2">
                            <Avatar
                              name={item.assignee.name}
                              avatarId={item.assignee.avatarId}
                              email={item.assignee.email}
                              color={item.assignee.avatarColor}
                              size="xs"
                            />
                            <span className="text-xs text-slate-700 dark:text-slate-300">
                              {item.assignee.name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatShortDate(item.dueDate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {listItemsQuery.data!.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">
                  Page {listItemsQuery.data!.pagination.page} of{' '}
                  {listItemsQuery.data!.pagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={listPage <= 1}
                    onClick={() => setListPage((p) => p - 1)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium disabled:opacity-50 dark:border-slate-700"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={listPage >= listItemsQuery.data!.pagination.totalPages}
                    onClick={() => setListPage((p) => p + 1)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium disabled:opacity-50 dark:border-slate-700"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              {
                label: 'Total Work Items',
                value: project.stats.totalItems,
                icon: CheckSquare,
                accentBar: 'bg-indigo-500',
                iconTone:
                  'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
                onClick: () => {
                  setTypeFilter('all');
                  setStatusFilter('all');
                  setPriorityFilter('all');
                  setListPage(1);
                  setActiveTab('list');
                },
              },
              {
                label: 'Completed',
                value: `${project.stats.completedItems} (${project.stats.completionPercentage}%)`,
                icon: CheckCircle2,
                accentBar: 'bg-emerald-500',
                iconTone:
                  'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
                onClick: () => {
                  setTypeFilter('all');
                  setStatusFilter('done');
                  setPriorityFilter('all');
                  setListPage(1);
                  setActiveTab('list');
                },
              },
              {
                label: 'Overdue',
                value: project.stats.overdueItems,
                icon: AlertTriangle,
                accentBar: 'bg-amber-500',
                iconTone:
                  'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
                onClick: () => {
                  setTypeFilter('all');
                  setStatusFilter('all');
                  setPriorityFilter('all');
                  setListPage(1);
                  setActiveTab('list');
                },
              },
              {
                label: 'Bugs Tracked',
                value: project.stats.bugCount,
                icon: Bug,
                accentBar: 'bg-rose-500',
                iconTone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
                onClick: () => {
                  setTypeFilter('bug');
                  setStatusFilter('all');
                  setPriorityFilter('all');
                  setListPage(1);
                  setActiveTab('list');
                },
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={card.onClick}
                  className="group relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-card transition-all duration-200 ease-out hover:-translate-y-1 hover:border-indigo-300/90 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/70 active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:transition-none ${card.accentBar}`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-500 transition-colors group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-200">
                      {card.label}
                    </p>
                    <span
                      className={`shrink-0 rounded-md p-1.5 transition-transform duration-200 group-hover:scale-110 motion-reduce:transform-none ${card.iconTone}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-end justify-between gap-2">
                    <p className="text-2xl font-semibold tracking-tight text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                      {card.value}
                    </p>
                    <ArrowUpRight className="h-3.5 w-3.5 -translate-x-1 translate-y-1 text-indigo-500 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100 motion-reduce:transition-none dark:text-indigo-400" />
                  </div>
                </button>
              );
            })}
          </div>

          <ProjectHealthBreakdown
            title="Deterministic Project Health"
            subtitle={`Owner: ${project.owner.name} • Created ${formatShortDate(project.createdAt)}`}
            health={project.health}
          />
        </div>
      )}

      {activeTab === 'members' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Project Members
              </h2>
              <p className="text-xs text-slate-500">
                Manage who can view, edit work items, and administer this project.
              </p>
            </div>
            {canManageMembers && (
              <button
                type="button"
                onClick={() => {
                  setMemberError(null);
                  setAddMemberOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Add member
              </button>
            )}
          </div>

          {memberError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {memberError}
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
            <table className="min-w-full divide-y divide-slate-200 text-sm dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Member
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Role
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Added
                  </th>
                  {canManageMembers && (
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {members.map((member) => {
                  const canModifyThisMember = canManageMemberRole(
                    user?.globalRole,
                    role,
                    member.role,
                  );
                  return (
                    <tr key={member.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={member.user.name}
                            avatarId={member.user.avatarId}
                            email={member.user.email}
                            color={member.user.avatarColor}
                            roleLabel={PROJECT_ROLE_LABELS[member.role]}
                            size="sm"
                          />
                          <div>
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {member.user.name}
                            </div>
                            <div className="text-xs text-slate-500">{member.user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {canModifyThisMember ? (
                          <select
                            aria-label={`Role for ${member.user.name}`}
                            value={member.role}
                            onChange={(e) =>
                              updateMemberRoleMutation.mutate({
                                memberId: member.id,
                                role: e.target.value as ProjectRole,
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {PROJECT_ROLES.filter((r) =>
                              canManageMemberRole(user?.globalRole, role, r),
                            ).map((r) => (
                              <option key={r} value={r}>
                                {PROJECT_ROLE_LABELS[r]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <RoleBadge role={member.role} />
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {formatShortDate(member.addedAt)}
                      </td>
                      {canManageMembers && (
                        <td className="px-4 py-3 text-right">
                          {canModifyThisMember && (
                            <button
                              type="button"
                              onClick={() => removeMemberMutation.mutate(member.id)}
                              className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                            >
                              Remove
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'activity' &&
        (activityQuery.isLoading ? (
          <LoadingState label="Loading activity timeline..." />
        ) : activityQuery.data && activityQuery.data.items.length > 0 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {activityQuery.data.items.map((event) => (
                  <li key={event.id} className="flex items-start gap-3 py-3.5">
                    <Avatar
                      name={event.actor.name}
                      avatarId={event.actor.avatarId}
                      email={event.actor.email}
                      color={event.actor.avatarColor}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-slate-800 dark:text-slate-200">
                        <span className="font-semibold">{event.actor.name}</span>{' '}
                        <span>{event.summary}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatRelativeDateTime(event.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {activityQuery.data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">
                  Page {activityQuery.data.pagination.page} of{' '}
                  {activityQuery.data.pagination.totalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={activityPage <= 1}
                    onClick={() => setActivityPage((p) => p - 1)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium disabled:opacity-50 dark:border-slate-700"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={activityPage >= activityQuery.data.pagination.totalPages}
                    onClick={() => setActivityPage((p) => p + 1)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium disabled:opacity-50 dark:border-slate-700"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <EmptyState
            title="No activity yet"
            description="Project changes, member updates, work-item transitions, and comments appear here."
          />
        ))}

      {activeTab === 'analytics' &&
        (analyticsQuery.isLoading ? (
          <LoadingState label="Loading project analytics..." />
        ) : analyticsQuery.isError ? (
          <ErrorState
            message={analyticsQuery.error.message}
            onRetry={() => void analyticsQuery.refetch()}
          />
        ) : (
          analyticsQuery.data && (
            <div className="space-y-6">
              <ProjectHealthBreakdown
                title={`${project.key} Health Breakdown`}
                subtitle="Calculated from live project work-item metrics"
                health={analyticsQuery.data.health}
              />

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    14-Day Completion Trend
                  </h3>
                  <CompletionTrendChart data={analyticsQuery.data.completionTrend} />
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Status Distribution
                  </h3>
                  <StatusDistributionChart data={analyticsQuery.data.statusDistribution} />
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Priority Distribution
                  </h3>
                  <PriorityDistributionChart data={analyticsQuery.data.priorityDistribution} />
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Team Workload Balance
                  </h3>
                  <WorkloadDistributionChart data={analyticsQuery.data.workloadDistribution} />
                </div>
              </div>
            </div>
          )
        ))}

      <WorkItemFormModal
        open={createItemOpen}
        projectId={project.id}
        members={members}
        defaultStatus={defaultCreateStatus}
        onClose={() => setCreateItemOpen(false)}
      />

      <WorkItemDetailModal
        workItem={selectedItem}
        projectId={project.id}
        projectArchived={isArchived}
        projectRole={role}
        members={members}
        onClose={() => setSelectedItem(null)}
      />

      <Modal
        open={editProjectOpen}
        title="Edit project"
        onClose={() => setEditProjectOpen(false)}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            updateProjectMutation.mutate();
          }}
        >
          <div>
            <label htmlFor="edit-proj-name" className="block text-sm font-medium">
              Project name
            </label>
            <input
              id="edit-proj-name"
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="edit-proj-desc" className="block text-sm font-medium">
              Description
            </label>
            <textarea
              id="edit-proj-desc"
              rows={3}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditProjectOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateProjectMutation.isPending}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Save changes
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={addMemberOpen}
        title="Add project member"
        onClose={() => setAddMemberOpen(false)}
      >
        {memberError && (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700"
          >
            {memberError}
          </div>
        )}
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addMemberMutation.mutate();
          }}
        >
          <div>
            <label htmlFor="member-email" className="block text-sm font-medium">
              User email
            </label>
            <input
              id="member-email"
              type="email"
              required
              value={memberEmail}
              onChange={(e) => setMemberEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            {userLookupQuery.data && userLookupQuery.data.items.length > 0 && (
              <ul
                aria-label="Matching active users"
                className="mt-1.5 max-h-36 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 text-xs dark:border-slate-700 dark:bg-slate-800/80"
              >
                {userLookupQuery.data.items
                  .filter((candidate) => !members.some((m) => m.user.id === candidate.id))
                  .map((candidate) => (
                    <li key={candidate.id}>
                      <button
                        type="button"
                        onClick={() => setMemberEmail(candidate.email)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Avatar
                            name={candidate.name}
                            avatarId={candidate.avatarId}
                            email={candidate.email}
                            color={candidate.avatarColor}
                            size="xs"
                          />
                          <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                            {candidate.name}
                          </span>
                        </span>
                        <span className="shrink-0 text-slate-500 dark:text-slate-400">
                          {candidate.email}
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>
          <div>
            <label htmlFor="member-role" className="block text-sm font-medium">
              Project role
            </label>
            <select
              id="member-role"
              value={memberRole}
              onChange={(e) => setMemberRole(e.target.value as ProjectRole)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            >
              {PROJECT_ROLES.filter((r) => canManageMemberRole(user?.globalRole, role, r)).map(
                (r) => (
                  <option key={r} value={r}>
                    {PROJECT_ROLE_LABELS[r]}
                  </option>
                ),
              )}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddMemberOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={addMemberMutation.isPending}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {addMemberMutation.isPending ? 'Adding...' : 'Add member'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={deleteProjectOpen}
        title="Delete project permanently"
        onClose={() => setDeleteProjectOpen(false)}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Deleting <span className="font-semibold">{project.name}</span> ({project.key}) permanently
          removes all work items, comments, memberships, and activity history in a single atomic
          transaction. This action cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setDeleteProjectOpen(false)}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium dark:border-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleteProjectMutation.isPending}
            onClick={() => deleteProjectMutation.mutate()}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            {deleteProjectMutation.isPending ? 'Deleting...' : 'Delete project'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
