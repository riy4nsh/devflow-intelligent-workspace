import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { isGlobalAdmin } from '@devflow/shared';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bug,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  FolderKanban,
  Users,
} from 'lucide-react';
import { activityApi, analyticsApi } from '../api/endpoints';
import { SwarmCanvas } from '../components/SwarmCanvas';
import {
  Avatar,
  EmptyState,
  ErrorState,
  HealthBadge,
  LoadingState,
  PriorityBadge,
  SuperAdminBadge,
} from '../components/ui';
import {
  CompletionTrendChart,
  PriorityDistributionChart,
  StatusDistributionChart,
} from '../features/analytics/AnalyticsCharts';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { formatRelativeDateTime, formatShortDate } from '../utils/format';

export function DashboardPage() {
  const { user } = useAuth();
  const { theme } = useTheme();

  const analyticsQuery = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: () => analyticsApi.workspaceOverview(),
  });

  const activityQuery = useQuery({
    queryKey: ['activity', 'recent'],
    queryFn: () => activityApi.recentWorkspace(10),
  });

  if (analyticsQuery.isLoading) {
    return <LoadingState label="Loading workspace overview..." />;
  }

  if (analyticsQuery.isError) {
    return (
      <ErrorState
        message={analyticsQuery.error.message}
        onRetry={() => void analyticsQuery.refetch()}
      />
    );
  }

  const data = analyticsQuery.data!;
  const upcomingDeadlines = data.upcomingDeadlines ?? [];
  const kpis = [
    {
      label: 'Active Projects',
      value: `${data.summary.activeProjects}`,
      subtext: `${data.summary.totalProjects} total projects`,
      icon: FolderKanban,
      to: '/projects?status=active',
      accentBar: 'bg-indigo-500',
      tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400',
    },
    {
      label: 'Completion Rate',
      value: `${data.summary.completionPercentage}%`,
      subtext: `${data.summary.completedTasks} of ${data.summary.totalTasks} completed`,
      icon: CheckCircle2,
      to: '/analytics',
      accentBar: 'bg-emerald-500',
      tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
    },
    {
      label: 'Pending Work',
      value: `${data.summary.pendingTasks}`,
      subtext: `${data.summary.bugCount} tracked bugs total`,
      icon: Clock,
      to: '/projects?status=active',
      accentBar: 'bg-sky-500',
      tone: 'text-sky-600 bg-sky-50 dark:bg-sky-950/60 dark:text-sky-400',
    },
    {
      label: 'Overdue Items',
      value: `${data.summary.overdueTasks}`,
      subtext: data.summary.overdueTasks > 0 ? 'Requires attention' : 'All deadlines on track',
      icon: data.summary.overdueTasks > 0 ? AlertTriangle : Bug,
      to: '/analytics',
      accentBar: data.summary.overdueTasks > 0 ? 'bg-rose-500' : 'bg-slate-400',
      tone:
        data.summary.overdueTasks > 0
          ? 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400'
          : 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300',
    },
  ];

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-white to-indigo-50/70 px-6 py-6 text-slate-900 shadow-card dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/40 dark:text-slate-100">
        <SwarmCanvas
          className="absolute inset-0 h-full w-full opacity-95"
          density="normal"
          tone={theme === 'dark' ? 'dark' : 'light'}
        />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {user && (
              <Avatar
                name={user.name}
                avatarId={user.avatarId}
                email={user.email}
                color={user.avatarColor}
                roleLabel={user.globalRole === 'admin' ? 'Super Admin' : 'Member'}
                size="lg"
                className="hidden ring-2 ring-indigo-500/20 sm:inline-flex dark:ring-indigo-400/25"
              />
            )}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  Welcome back, {user?.name.split(' ')[0]}
                </h1>
                {isGlobalAdmin(user?.globalRole) && <SuperAdminBadge />}
              </div>
              <p className="max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                Live delivery overview of active software projects, work distribution, upcoming
                deadlines, and team activity.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              View projects
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white/90 px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white hover:text-indigo-700 hover:shadow-md active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
            >
              <BarChart3 className="h-4 w-4" />
              Analytics
            </Link>
            {isGlobalAdmin(user?.globalRole) && (
              <Link
                to="/admin/users"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white/90 px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:bg-white hover:text-indigo-700 hover:shadow-md active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-700 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
              >
                <Users className="h-4 w-4" />
                Team directory
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              to={kpi.to}
              className="group relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-5 shadow-card transition-all duration-200 ease-out hover:-translate-y-1 hover:border-indigo-300/90 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/70 active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50"
            >
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:transition-none ${kpi.accentBar}`}
              />
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-500 transition-colors group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-200">
                  {kpi.label}
                </span>
                <span
                  className={`rounded-lg p-2 transition-transform duration-200 group-hover:scale-110 motion-reduce:transform-none ${kpi.tone}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <p className="text-3xl font-semibold tracking-tight text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                  {kpi.value}
                </p>
                <ArrowUpRight className="h-4 w-4 -translate-x-1 translate-y-1 text-indigo-500 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100 motion-reduce:transition-none dark:text-indigo-400" />
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{kpi.subtext}</p>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              14-Day Completion Trend
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Work items created vs completed daily
            </p>
          </div>
          <CompletionTrendChart data={data.completionTrend} />
        </section>

        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Work Distribution by Status
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Across all accessible projects
            </p>
          </div>
          <StatusDistributionChart data={data.statusDistribution} />
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Priority Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Distribution of tasks and bugs by urgency
            </p>
          </div>
          <PriorityDistributionChart data={data.priorityDistribution} />
        </section>

        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Deadlines
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Open tasks and bugs ordered by due date
              </p>
            </div>
            <CalendarClock className="h-4 w-4 text-slate-400" />
          </div>

          {upcomingDeadlines.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No pending work items with due dates.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingDeadlines.map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/projects/${item.projectId}`}
                    className="flex items-center justify-between gap-3 py-3 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {item.type === 'bug' ? (
                          <Bug className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                        ) : (
                          <CheckSquare className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                        )}
                        <span className="shrink-0 whitespace-nowrap font-mono text-xs font-semibold text-slate-500">
                          {item.key}
                        </span>
                        <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.title}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <span>{item.projectName}</span>
                        <span>•</span>
                        {item.assigneeName ? (
                          <span className="inline-flex items-center gap-1.5">
                            <Avatar
                              name={item.assigneeName}
                              avatarId={item.assigneeAvatarId}
                              size="xs"
                              className="h-4 w-4"
                            />
                            <span>{item.assigneeName}</span>
                          </span>
                        ) : (
                          <span>Unassigned</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <PriorityBadge priority={item.priority} />
                      <span
                        className={`text-xs font-medium ${
                          item.isOverdue
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {formatShortDate(item.dueDate)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Project Health Summary
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deterministic health score derived from completion, overdue, and bug metrics
              </p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Full analytics
            </Link>
          </div>

          {data.projectHealth.length === 0 ? (
            <EmptyState
              title="No projects yet"
              description="Create your first project to start tracking tasks, bugs, and health metrics."
              action={
                <Link
                  to="/projects"
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Go to projects
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.projectHealth.map((item) => (
                <Link
                  key={item.projectId}
                  to={`/projects/${item.projectId}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {item.projectKey}
                      </span>
                      <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {item.projectName}
                      </span>
                      {item.status === 'archived' && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800">
                          Archived
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {item.health.metrics.completedItems}/{item.health.metrics.totalItems} done •{' '}
                      {item.health.metrics.overdueItems} overdue • {item.health.metrics.openBugs}{' '}
                      open bugs
                    </p>
                  </div>
                  <HealthBadge status={item.health.status} score={item.health.score} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recent Activity
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Latest updates across your teams
          </p>

          {activityQuery.isLoading ? (
            <LoadingState label="Loading activity..." />
          ) : activityQuery.data && activityQuery.data.items.length > 0 ? (
            <ul className="space-y-3.5">
              {activityQuery.data.items.map((event) => (
                <li key={event.id} className="flex items-start gap-3">
                  <Avatar
                    name={event.actor.name}
                    avatarId={event.actor.avatarId}
                    email={event.actor.email}
                    color={event.actor.avatarColor}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-800 dark:text-slate-200">
                      <span className="font-semibold">{event.actor.name}</span>{' '}
                      <span>{event.summary}</span>
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {event.projectKey ? `${event.projectKey} • ` : ''}
                      {formatRelativeDateTime(event.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No recent activity recorded yet.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
