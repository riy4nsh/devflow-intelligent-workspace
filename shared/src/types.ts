import type {
  ActivityAction,
  AvatarId,
  GlobalRole,
  ProjectRole,
  ProjectStatus,
  UserStatus,
  WorkItemPriority,
  WorkItemStatus,
  WorkItemType,
} from './constants.js';

export interface UserProjectMembershipSummary {
  projectId: string;
  projectKey: string;
  projectName: string;
  role: ProjectRole;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
  globalRole: GlobalRole;
  status: UserStatus;
  avatarId?: AvatarId | string;
  avatarColor: string;
  memberships?: UserProjectMembershipSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface UserSummaryDto {
  id: string;
  name: string;
  email: string;
  avatarId?: AvatarId | string;
  avatarColor: string;
}

export type HealthStatus = 'healthy' | 'at_risk' | 'critical';

export interface ProjectHealthMetricsDto {
  totalItems: number;
  completedItems: number;
  activeItems: number;
  overdueItems: number;
  openBugs: number;
  urgentOpenItems: number;
  completionRate: number;
  overdueRate: number;
  openBugRate: number;
  urgentOpenRate: number;
}

export interface ProjectHealthPenaltiesDto {
  overduePenalty: number;
  bugPenalty: number;
  urgentPenalty: number;
  incompletePenalty: number;
}

export interface ProjectHealthDto {
  score: number;
  status: HealthStatus;
  metrics: ProjectHealthMetricsDto;
  penalties: ProjectHealthPenaltiesDto;
}

export interface ProjectStatsDto {
  totalItems: number;
  completedItems: number;
  pendingItems: number;
  overdueItems: number;
  bugCount: number;
  memberCount: number;
  completionPercentage: number;
}

export interface ProjectDto {
  id: string;
  name: string;
  key: string;
  description: string;
  status: ProjectStatus;
  archivedAt: string | null;
  owner: UserSummaryDto;
  currentUserRole: ProjectRole | null;
  stats: ProjectStatsDto;
  health: ProjectHealthDto;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMemberDto {
  id: string;
  projectId: string;
  role: ProjectRole;
  user: UserSummaryDto;
  addedAt: string;
}

export interface WorkItemDto {
  id: string;
  projectId: string;
  key: string;
  title: string;
  description: string;
  type: WorkItemType;
  priority: WorkItemPriority;
  status: WorkItemStatus;
  order: number;
  assignee: UserSummaryDto | null;
  reporter: UserSummaryDto;
  labels: string[];
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommentDto {
  id: string;
  projectId: string;
  workItemId: string;
  body: string;
  author: UserSummaryDto;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEventDto {
  id: string;
  projectId: string;
  projectName?: string;
  projectKey?: string;
  action: ActivityAction;
  targetType: 'project' | 'member' | 'work_item' | 'comment';
  targetId: string;
  summary: string;
  metadata: Record<string, unknown>;
  actor: UserSummaryDto;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface StatusDistributionItem {
  status: WorkItemStatus;
  label: string;
  count: number;
}

export interface PriorityDistributionItem {
  priority: WorkItemPriority;
  label: string;
  count: number;
}

export interface CompletionTrendPoint {
  date: string;
  created: number;
  completed: number;
}

export interface WorkloadDistributionItem {
  userId: string | null;
  name: string;
  avatarId?: string;
  totalAssigned: number;
  openAssigned: number;
  completedAssigned: number;
  overdueAssigned: number;
}

export interface ProjectHealthSummaryItem {
  projectId: string;
  projectName: string;
  projectKey: string;
  status: ProjectStatus;
  health: ProjectHealthDto;
}

export interface UpcomingDeadlineItem {
  id: string;
  projectId: string;
  projectKey: string;
  projectName: string;
  key: string;
  title: string;
  type: WorkItemType;
  priority: WorkItemPriority;
  status: WorkItemStatus;
  dueDate: string;
  isOverdue: boolean;
  assigneeName: string | null;
  assigneeAvatarId?: string | null;
}

export interface WorkspaceAnalyticsDto {
  summary: {
    totalProjects: number;
    activeProjects: number;
    archivedProjects: number;
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    bugCount: number;
    completionPercentage: number;
  };
  completionTrend: CompletionTrendPoint[];
  statusDistribution: StatusDistributionItem[];
  priorityDistribution: PriorityDistributionItem[];
  workloadDistribution: WorkloadDistributionItem[];
  projectHealth: ProjectHealthSummaryItem[];
  upcomingDeadlines?: UpcomingDeadlineItem[];
}

export interface ProjectAnalyticsDto {
  projectId: string;
  projectName: string;
  projectKey: string;
  summary: {
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    bugCount: number;
    completionPercentage: number;
  };
  health: ProjectHealthDto;
  completionTrend: CompletionTrendPoint[];
  statusDistribution: StatusDistributionItem[];
  priorityDistribution: PriorityDistributionItem[];
  workloadDistribution: WorkloadDistributionItem[];
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    requestId?: string;
    details?: Record<string, string[]>;
  };
}
