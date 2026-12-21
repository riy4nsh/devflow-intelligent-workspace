import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpRight,
  Bug,
  CheckCircle2,
  CheckSquare,
  FolderKanban,
  Layers,
} from 'lucide-react';
import { analyticsApi } from '../api/endpoints';
import { EmptyState, ErrorState, LoadingState } from '../components/ui';
import {
  CompletionTrendChart,
  PriorityDistributionChart,
  ProjectHealthBreakdown,
  StatusDistributionChart,
  WorkloadDistributionChart,
} from '../features/analytics/AnalyticsCharts';

export function AnalyticsPage() {
  const analyticsQuery = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: () => analyticsApi.workspaceOverview(),
  });

  if (analyticsQuery.isLoading) {
    return <LoadingState label="Computing delivery analytics..." />;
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

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const statCards = [
    {
      label: 'Total Projects',
      value: data.summary.totalProjects,
      icon: FolderKanban,
      accentBar: 'bg-indigo-500',
      iconTone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
      to: '/projects?status=all',
    },
    {
      label: 'Active Projects',
      value: data.summary.activeProjects,
      icon: Layers,
      accentBar: 'bg-sky-500',
      iconTone: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
      to: '/projects?status=active',
    },
    {
      label: 'Total Work Items',
      value: data.summary.totalTasks,
      icon: CheckSquare,
      accentBar: 'bg-violet-500',
      iconTone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400',
      sectionId: 'status-distribution',
    },
    {
      label: 'Completed',
      value: data.summary.completedTasks,
      icon: CheckCircle2,
      accentBar: 'bg-emerald-500',
      iconTone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
      sectionId: 'completion-trend',
    },
    {
      label: 'Overdue',
      value: data.summary.overdueTasks,
      icon: AlertTriangle,
      accentBar: 'bg-amber-500',
      iconTone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
      sectionId: 'project-health-breakdown',
    },
    {
      label: 'Bugs Tracked',
      value: data.summary.bugCount,
      icon: Bug,
      accentBar: 'bg-rose-500',
      iconTone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
      sectionId: 'priority-distribution',
    },
  ];

  const cardClass =
    'group relative block w-full overflow-hidden rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-card transition-all duration-200 ease-out hover:-translate-y-1 hover:border-indigo-300/90 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/70 active:translate-y-0 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/50';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Workspace Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Transparent delivery progress, team workload distribution, and deterministic project
          health scores.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {statCards.map((metric) => {
          const Icon = metric.icon;
          const inner = (
            <>
              <span
                aria-hidden="true"
                className={`absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:transition-none ${metric.accentBar}`}
              />
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-medium text-slate-500 transition-colors group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-200">
                  {metric.label}
                </p>
                <span
                  className={`shrink-0 rounded-md p-1.5 transition-transform duration-200 group-hover:scale-110 motion-reduce:transform-none ${metric.iconTone}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2.5 flex items-end justify-between gap-2">
                <p className="text-2xl font-semibold tracking-tight text-slate-900 transition-colors group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                  {metric.value}
                </p>
                <ArrowUpRight className="h-3.5 w-3.5 -translate-x-1 translate-y-1 text-indigo-500 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100 motion-reduce:transition-none dark:text-indigo-400" />
              </div>
            </>
          );

          return metric.to ? (
            <Link key={metric.label} to={metric.to} className={cardClass}>
              {inner}
            </Link>
          ) : (
            <button
              key={metric.label}
              type="button"
              onClick={() => scrollToSection(metric.sectionId!)}
              className={cardClass}
            >
              {inner}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          id="completion-trend"
          className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Task Completion Trend (14 Days)
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Daily work-item creation versus completion velocity
          </p>
          <CompletionTrendChart data={data.completionTrend} />
        </section>

        <section
          id="status-distribution"
          className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Status Distribution
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Count of work items across Kanban workflow stages
          </p>
          <StatusDistributionChart data={data.statusDistribution} />
        </section>

        <section
          id="priority-distribution"
          className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Priority Distribution
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Breakdown of tasks and bugs by priority level
          </p>
          <PriorityDistributionChart data={data.priorityDistribution} />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Team Workload Balance
          </h2>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Assigned open and completed work items per member to help balance capacity
          </p>
          <WorkloadDistributionChart data={data.workloadDistribution} />
        </section>
      </div>

      <section id="project-health-breakdown" className="scroll-mt-20 space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Project Health Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Weighted 0–100 score based on completion progress, overdue work, open bugs, and urgent
              backlog pressure.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Healthy 75–100
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              At Risk 45–74
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
              Critical 0–44
            </span>
          </div>
        </div>
        {data.projectHealth.length === 0 ? (
          <EmptyState
            title="No project health data"
            description="Create a project and add work items to view deterministic health breakdowns."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.projectHealth.map((proj) => (
              <ProjectHealthBreakdown
                key={proj.projectId}
                title={`${proj.projectKey} — ${proj.projectName}`}
                subtitle={proj.status === 'archived' ? 'Archived project' : 'Active project'}
                health={proj.health}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
