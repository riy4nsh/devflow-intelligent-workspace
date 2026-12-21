import type { Types } from 'mongoose';
import {
  WORK_ITEM_PRIORITIES,
  WORK_ITEM_PRIORITY_LABELS,
  WORK_ITEM_STATUSES,
  WORK_ITEM_STATUS_LABELS,
  calculateProjectHealth,
  isGlobalAdmin,
  type CompletionTrendPoint,
  type GlobalRole,
  type PriorityDistributionItem,
  type ProjectAnalyticsDto,
  type ProjectHealthSummaryItem,
  type StatusDistributionItem,
  type UpcomingDeadlineItem,
  type WorkloadDistributionItem,
  type WorkspaceAnalyticsDto,
} from '@devflow/shared';
import { ProjectModel, type ProjectDocument } from '../../models/Project.js';
import { ProjectMemberModel } from '../../models/ProjectMember.js';
import { UserModel } from '../../models/User.js';
import { WorkItemModel, type WorkItemDocument } from '../../models/WorkItem.js';

type AnalyticsWorkItem = Pick<
  WorkItemDocument,
  | '_id'
  | 'projectId'
  | 'key'
  | 'title'
  | 'type'
  | 'priority'
  | 'status'
  | 'assigneeId'
  | 'dueDate'
  | 'completedAt'
  | 'createdAt'
>;

function formatDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function buildCompletionTrend(items: AnalyticsWorkItem[], days = 14): CompletionTrendPoint[] {
  const buckets = new Map<string, CompletionTrendPoint>();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const key = formatDateKey(d);
    buckets.set(key, { date: key, created: 0, completed: 0 });
  }

  for (const item of items) {
    const createdKey = formatDateKey(item.createdAt);
    const createdBucket = buckets.get(createdKey);
    if (createdBucket) {
      createdBucket.created += 1;
    }

    if (item.completedAt) {
      const completedKey = formatDateKey(item.completedAt);
      const completedBucket = buckets.get(completedKey);
      if (completedBucket) {
        completedBucket.completed += 1;
      }
    }
  }

  return Array.from(buckets.values());
}

function buildStatusDistribution(items: AnalyticsWorkItem[]): StatusDistributionItem[] {
  const counts = new Map<string, number>();
  for (const status of WORK_ITEM_STATUSES) {
    counts.set(status, 0);
  }
  for (const item of items) {
    counts.set(item.status, (counts.get(item.status) ?? 0) + 1);
  }
  return WORK_ITEM_STATUSES.map((status) => ({
    status,
    label: WORK_ITEM_STATUS_LABELS[status],
    count: counts.get(status) ?? 0,
  }));
}

function buildPriorityDistribution(items: AnalyticsWorkItem[]): PriorityDistributionItem[] {
  const counts = new Map<string, number>();
  for (const priority of WORK_ITEM_PRIORITIES) {
    counts.set(priority, 0);
  }
  for (const item of items) {
    counts.set(item.priority, (counts.get(item.priority) ?? 0) + 1);
  }
  return WORK_ITEM_PRIORITIES.map((priority) => ({
    priority,
    label: WORK_ITEM_PRIORITY_LABELS[priority],
    count: counts.get(priority) ?? 0,
  }));
}

async function buildWorkloadDistribution(
  items: AnalyticsWorkItem[],
  now: Date,
): Promise<WorkloadDistributionItem[]> {
  const assigneeIds = new Set<string>();
  for (const item of items) {
    if (item.assigneeId) {
      assigneeIds.add(item.assigneeId.toString());
    }
  }

  const users = await UserModel.find(
    { _id: { $in: Array.from(assigneeIds) } },
    { _id: 1, name: 1, email: 1, avatarId: 1 },
  ).lean();
  const userMetaMap = new Map(
    users.map((u) => [
      u._id.toString(),
      { name: u.name, avatarId: u.avatarId || undefined },
    ]),
  );

  const map = new Map<string, WorkloadDistributionItem>();

  for (const item of items) {
    const key = item.assigneeId ? item.assigneeId.toString() : 'unassigned';
    const meta = item.assigneeId ? userMetaMap.get(key) : undefined;
    const existing = map.get(key) ?? {
      userId: item.assigneeId ? key : null,
      name: item.assigneeId ? meta?.name ?? 'Former Member' : 'Unassigned',
      ...(meta?.avatarId ? { avatarId: meta.avatarId } : {}),
      totalAssigned: 0,
      openAssigned: 0,
      completedAssigned: 0,
      overdueAssigned: 0,
    };

    existing.totalAssigned += 1;
    if (item.status === 'done') {
      existing.completedAssigned += 1;
    } else {
      existing.openAssigned += 1;
      if (item.dueDate && item.dueDate < now) {
        existing.overdueAssigned += 1;
      }
    }

    map.set(key, existing);
  }

  return Array.from(map.values()).sort((a, b) => b.openAssigned - a.openAssigned);
}

function computeSummaryAndHealthInput(items: AnalyticsWorkItem[], now: Date) {
  let completedTasks = 0;
  let overdueTasks = 0;
  let bugCount = 0;
  let openBugs = 0;
  let urgentOpenItems = 0;

  for (const item of items) {
    const isDone = item.status === 'done';
    if (isDone) {
      completedTasks += 1;
    } else {
      if (item.dueDate && item.dueDate < now) {
        overdueTasks += 1;
      }
      if (item.type === 'bug') {
        openBugs += 1;
      }
      if (item.priority === 'urgent') {
        urgentOpenItems += 1;
      }
    }
    if (item.type === 'bug') {
      bugCount += 1;
    }
  }

  const totalTasks = items.length;
  const pendingTasks = totalTasks - completedTasks;
  const completionPercentage =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    bugCount,
    openBugs,
    urgentOpenItems,
    completionPercentage,
  };
}

export async function getWorkspaceAnalytics(
  userId: Types.ObjectId,
  globalRole: GlobalRole,
): Promise<WorkspaceAnalyticsDto> {
  const now = new Date();
  let projects: ProjectDocument[];

  if (isGlobalAdmin(globalRole)) {
    projects = await ProjectModel.find({}).sort({ updatedAt: -1 });
  } else {
    const memberships = await ProjectMemberModel.find({ userId }, { projectId: 1 });
    const projectIds = memberships.map((m) => m.projectId);
    projects =
      projectIds.length > 0
        ? await ProjectModel.find({ _id: { $in: projectIds } }).sort({ updatedAt: -1 })
        : [];
  }

  const projectIds = projects.map((p) => p._id);
  const workItems =
    projectIds.length > 0
      ? ((await WorkItemModel.find(
          { projectId: { $in: projectIds } },
          {
            _id: 1,
            projectId: 1,
            key: 1,
            title: 1,
            type: 1,
            priority: 1,
            status: 1,
            assigneeId: 1,
            dueDate: 1,
            completedAt: 1,
            createdAt: 1,
          },
        ).lean()) as unknown as AnalyticsWorkItem[])
      : [];

  const totals = computeSummaryAndHealthInput(workItems, now);
  const activeProjects = projects.filter((p) => p.status === 'active').length;
  const archivedProjects = projects.length - activeProjects;

  const itemsByProject = new Map<string, AnalyticsWorkItem[]>();
  for (const item of workItems) {
    const key = item.projectId.toString();
    const list = itemsByProject.get(key) ?? [];
    list.push(item);
    itemsByProject.set(key, list);
  }

  const projectHealth: ProjectHealthSummaryItem[] = projects.map((project) => {
    const projectItems = itemsByProject.get(project._id.toString()) ?? [];
    const stats = computeSummaryAndHealthInput(projectItems, now);
    return {
      projectId: project._id.toString(),
      projectName: project.name,
      projectKey: project.key,
      status: project.status,
      health: calculateProjectHealth({
        totalItems: stats.totalTasks,
        completedItems: stats.completedTasks,
        overdueItems: stats.overdueTasks,
        openBugs: stats.openBugs,
        urgentOpenItems: stats.urgentOpenItems,
      }),
    };
  });

  const workloadDistribution = await buildWorkloadDistribution(workItems, now);
  const projectMap = new Map(projects.map((p) => [p._id.toString(), p]));
  const assigneeMetaMap = new Map(
    workloadDistribution
      .filter((w) => w.userId)
      .map((w) => [w.userId!, { name: w.name, avatarId: w.avatarId ?? null }]),
  );

  const upcomingDeadlines: UpcomingDeadlineItem[] = workItems
    .filter((item) => item.status !== 'done' && item.dueDate !== null)
    .sort((a, b) => a.dueDate!.getTime() - b.dueDate!.getTime())
    .slice(0, 6)
    .map((item) => {
      const proj = projectMap.get(item.projectId.toString());
      const assigneeMeta = item.assigneeId
        ? assigneeMetaMap.get(item.assigneeId.toString()) ?? null
        : null;
      return {
        id: item._id.toString(),
        projectId: item.projectId.toString(),
        projectKey: proj?.key ?? '',
        projectName: proj?.name ?? '',
        key: item.key,
        title: item.title,
        type: item.type,
        priority: item.priority,
        status: item.status,
        dueDate: item.dueDate!.toISOString(),
        isOverdue: item.dueDate! < now,
        assigneeName: assigneeMeta?.name ?? null,
        assigneeAvatarId: assigneeMeta?.avatarId ?? null,
      };
    });

  return {
    summary: {
      totalProjects: projects.length,
      activeProjects,
      archivedProjects,
      totalTasks: totals.totalTasks,
      completedTasks: totals.completedTasks,
      pendingTasks: totals.pendingTasks,
      overdueTasks: totals.overdueTasks,
      bugCount: totals.bugCount,
      completionPercentage: totals.completionPercentage,
    },
    completionTrend: buildCompletionTrend(workItems),
    statusDistribution: buildStatusDistribution(workItems),
    priorityDistribution: buildPriorityDistribution(workItems),
    workloadDistribution,
    projectHealth,
    upcomingDeadlines,
  };
}

export async function getProjectAnalytics(
  project: ProjectDocument,
): Promise<ProjectAnalyticsDto> {
  const now = new Date();
  const workItems = (await WorkItemModel.find(
    { projectId: project._id },
    {
      projectId: 1,
      type: 1,
      priority: 1,
      status: 1,
      assigneeId: 1,
      dueDate: 1,
      completedAt: 1,
      createdAt: 1,
    },
  ).lean()) as unknown as AnalyticsWorkItem[];

  const stats = computeSummaryAndHealthInput(workItems, now);
  const health = calculateProjectHealth({
    totalItems: stats.totalTasks,
    completedItems: stats.completedTasks,
    overdueItems: stats.overdueTasks,
    openBugs: stats.openBugs,
    urgentOpenItems: stats.urgentOpenItems,
  });

  return {
    projectId: project._id.toString(),
    projectName: project.name,
    projectKey: project.key,
    summary: {
      totalTasks: stats.totalTasks,
      completedTasks: stats.completedTasks,
      pendingTasks: stats.pendingTasks,
      overdueTasks: stats.overdueTasks,
      bugCount: stats.bugCount,
      completionPercentage: stats.completionPercentage,
    },
    health,
    completionTrend: buildCompletionTrend(workItems),
    statusDistribution: buildStatusDistribution(workItems),
    priorityDistribution: buildPriorityDistribution(workItems),
    workloadDistribution: await buildWorkloadDistribution(workItems, now),
  };
}
