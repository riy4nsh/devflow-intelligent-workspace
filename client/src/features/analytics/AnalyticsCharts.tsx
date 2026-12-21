import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  CompletionTrendPoint,
  PriorityDistributionItem,
  ProjectHealthDto,
  StatusDistributionItem,
  WorkloadDistributionItem,
} from '@devflow/shared';
import { HealthBadge } from '../../components/ui';

const STATUS_COLORS: Record<string, string> = {
  backlog: '#64748b',
  todo: '#0284c7',
  in_progress: '#4f46e5',
  in_review: '#7c3aed',
  done: '#059669',
};

const PRIORITY_COLORS: Record<string, string> = {
  low: '#94a3b8',
  medium: '#4f46e5',
  high: '#d97706',
  urgent: '#e11d48',
};

export function CompletionTrendChart({ data }: { data: CompletionTrendPoint[] }) {
  const formatted = data.map((point) => ({
    ...point,
    shortDate: point.date.slice(5),
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={formatted} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#64748b' }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Line
            type="monotone"
            dataKey="created"
            name="Created"
            stroke="#4f46e5"
            strokeWidth={2}
            dot={{ r: 3 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="completed"
            name="Completed"
            stroke="#059669"
            strokeWidth={2}
            dot={{ r: 3 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusDistributionChart({ data }: { data: StatusDistributionItem[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="count" name="Work items" radius={[6, 6, 0, 0]} isAnimationActive={false}>
            {data.map((entry) => (
              <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || '#4f46e5'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PriorityDistributionChart({ data }: { data: PriorityDistributionItem[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
            }}
          />
          <Bar dataKey="count" name="Work items" radius={[6, 6, 0, 0]} isAnimationActive={false}>
            {data.map((entry) => (
              <Cell key={entry.priority} fill={PRIORITY_COLORS[entry.priority] || '#4f46e5'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WorkloadDistributionChart({ data }: { data: WorkloadDistributionItem[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500 dark:text-slate-400">
        No assigned work items yet.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
          <Tooltip
            contentStyle={{
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              fontSize: '12px',
            }}
          />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar
            dataKey="openAssigned"
            name="Open items"
            stackId="a"
            fill="#4f46e5"
            isAnimationActive={false}
          />
          <Bar
            dataKey="completedAssigned"
            name="Completed items"
            stackId="a"
            fill="#059669"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ProjectHealthBreakdown({
  title,
  subtitle,
  health,
}: {
  title: string;
  subtitle?: string;
  health: ProjectHealthDto;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
          )}
        </div>
        <HealthBadge status={health.status} score={health.score} />
      </div>

      <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
        <div
          className={`h-full rounded-full ${
            health.status === 'healthy'
              ? 'bg-emerald-500'
              : health.status === 'at_risk'
                ? 'bg-amber-500'
                : 'bg-rose-500'
          }`}
          style={{ width: `${health.score}%` }}
        />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
        <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/70">
          <dt className="text-slate-500 dark:text-slate-400">Completion</dt>
          <dd className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
            {Math.round(health.metrics.completionRate * 100)}% ({health.metrics.completedItems}/
            {health.metrics.totalItems})
          </dd>
        </div>
        <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/70">
          <dt className="text-slate-500 dark:text-slate-400">Overdue</dt>
          <dd className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
            {health.metrics.overdueItems} ({Math.round(health.metrics.overdueRate * 100)}%)
          </dd>
        </div>
        <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/70">
          <dt className="text-slate-500 dark:text-slate-400">Open Bugs</dt>
          <dd className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
            {health.metrics.openBugs} ({Math.round(health.metrics.openBugRate * 100)}%)
          </dd>
        </div>
        <div className="rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/70">
          <dt className="text-slate-500 dark:text-slate-400">Urgent Open</dt>
          <dd className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">
            {health.metrics.urgentOpenItems} (-{health.penalties.urgentPenalty} pts)
          </dd>
        </div>
      </dl>
    </div>
  );
}
