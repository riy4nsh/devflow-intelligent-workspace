import { useEffect, useId, type ReactNode } from 'react';
import { AlertCircle, Inbox, ShieldCheck, X } from 'lucide-react';
import type { HealthStatus, ProjectRole, WorkItemPriority, WorkItemStatus } from '@devflow/shared';
import {
  PROJECT_ROLE_LABELS,
  WORK_ITEM_PRIORITY_LABELS,
  WORK_ITEM_STATUS_LABELS,
} from '@devflow/shared';
import { SwarmLoader } from './SwarmCanvas';
export { Avatar, type AvatarProps } from './Avatar';

export function PriorityBadge({ priority }: { priority: WorkItemPriority }) {
  const styles: Record<WorkItemPriority, string> = {
    low: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    medium: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
    high: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    urgent: 'bg-rose-50 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${styles[priority]}`}
    >
      {WORK_ITEM_PRIORITY_LABELS[priority]}
    </span>
  );
}

export function StatusBadge({ status }: { status: WorkItemStatus }) {
  const styles: Record<WorkItemStatus, string> = {
    backlog: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    todo: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
    in_progress: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
    in_review: 'bg-violet-50 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300',
    done: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {WORK_ITEM_STATUS_LABELS[status]}
    </span>
  );
}

export function HealthBadge({ status, score }: { status: HealthStatus; score: number }) {
  const styles: Record<HealthStatus, string> = {
    healthy:
      'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800',
    at_risk:
      'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800',
    critical:
      'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800',
  };
  const labels: Record<HealthStatus, string> = {
    healthy: 'Healthy',
    at_risk: 'At Risk',
    critical: 'Critical',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      <span>{labels[status]}</span>
      <span className="font-mono">{score}/100</span>
    </span>
  );
}

export function SuperAdminBadge({
  compact = false,
  variant,
}: {
  compact?: boolean;
  variant?: 'pill' | 'compact' | 'header';
}) {
  const mode = variant ?? (compact ? 'compact' : 'pill');
  const styleClass =
    mode === 'compact'
      ? 'rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[10px] leading-none text-indigo-200 ring-1 ring-inset ring-indigo-400/30'
      : mode === 'header'
        ? 'h-8 rounded-lg border border-indigo-200/90 bg-indigo-50/90 px-3 text-xs font-medium text-indigo-700 shadow-sm dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200'
        : 'rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs text-indigo-700 ring-1 ring-inset ring-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800';

  return (
    <span
      title="Super Admin"
      className={`inline-flex items-center gap-1.5 font-semibold tracking-tight ${styleClass}`}
    >
      <ShieldCheck
        className={
          mode === 'compact'
            ? 'h-3 w-3 shrink-0 text-emerald-400'
            : 'h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400'
        }
      />
      <span>Super Admin</span>
    </span>
  );
}

export function RoleBadge({ role }: { role: ProjectRole }) {
  const styles: Record<ProjectRole, string> = {
    owner: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
    manager: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    developer: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    viewer: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  };

  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${styles[role]}`}>
      {PROJECT_ROLE_LABELS[role]}
    </span>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 py-14 text-slate-500 dark:text-slate-400"
      role="status"
      aria-live="polite"
    >
      <SwarmLoader />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="rounded-xl border border-rose-200 bg-rose-50/70 p-6 text-center dark:border-rose-900 dark:bg-rose-950/30"
      role="alert"
    >
      <AlertCircle className="mx-auto h-6 w-6 text-rose-600 dark:text-rose-400" />
      <h3 className="mt-2 text-sm font-semibold text-rose-900 dark:text-rose-200">{title}</h3>
      <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2"
        >
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 ${maxWidth}`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 id={titleId} className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}
