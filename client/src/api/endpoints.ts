import type {
  ActivityEventDto,
  AddProjectMemberInput,
  CommentDto,
  CreateCommentInput,
  CreateProjectInput,
  CreateWorkItemInput,
  LoginInput,
  MoveWorkItemInput,
  PaginatedResponse,
  ProjectAnalyticsDto,
  ProjectDto,
  ProjectMemberDto,
  RegisterInput,
  UpdateProjectInput,
  UpdateProjectMemberInput,
  UpdateWorkItemInput,
  UserDto,
  UserStatus,
  UserSummaryDto,
  WorkItemDto,
  WorkspaceAnalyticsDto,
} from '@devflow/shared';
import { apiRequest, buildQueryString } from './client';

export const authApi = {
  register: (input: RegisterInput) =>
    apiRequest<{ user: UserDto }>('/auth/register', { method: 'POST', body: input }),
  login: (input: LoginInput) =>
    apiRequest<{ user: UserDto }>('/auth/login', { method: 'POST', body: input }),
  me: () => apiRequest<{ user: UserDto }>('/auth/me'),
  logout: () => apiRequest<{ message: string }>('/auth/logout', { method: 'POST' }),
  logoutAll: () => apiRequest<{ message: string }>('/auth/logout-all', { method: 'POST' }),
};

export const usersApi = {
  list: (params: string | { search?: string; status?: string; globalRole?: string } = {}) => {
    const query = typeof params === 'string' ? { search: params } : params;
    return apiRequest<{ items: UserDto[] }>(`/users${buildQueryString(query)}`);
  },
  lookup: (search: string) =>
    apiRequest<{ items: UserSummaryDto[] }>(`/users/lookup${buildQueryString({ search })}`),
  updateStatus: (userId: string, status: UserStatus) =>
    apiRequest<{ user: UserDto }>(`/users/${userId}/status`, {
      method: 'PATCH',
      body: { status },
    }),
};

export const projectsApi = {
  list: (params: {
    search?: string;
    status?: string;
    sortBy?: string;
    sortOrder?: string;
    page?: number;
    limit?: number;
  }) =>
    apiRequest<PaginatedResponse<ProjectDto>>(`/projects${buildQueryString(params)}`),
  get: (projectId: string) =>
    apiRequest<{ project: ProjectDto }>(`/projects/${projectId}`),
  create: (input: CreateProjectInput) =>
    apiRequest<{ project: ProjectDto }>('/projects', { method: 'POST', body: input }),
  update: (projectId: string, input: UpdateProjectInput) =>
    apiRequest<{ project: ProjectDto }>(`/projects/${projectId}`, {
      method: 'PATCH',
      body: input,
    }),
  archive: (projectId: string) =>
    apiRequest<{ project: ProjectDto }>(`/projects/${projectId}/archive`, { method: 'POST' }),
  restore: (projectId: string) =>
    apiRequest<{ project: ProjectDto }>(`/projects/${projectId}/restore`, { method: 'POST' }),
  delete: (projectId: string) =>
    apiRequest<void>(`/projects/${projectId}`, { method: 'DELETE' }),
  listMembers: (projectId: string) =>
    apiRequest<{ items: ProjectMemberDto[] }>(`/projects/${projectId}/members`),
  addMember: (projectId: string, input: AddProjectMemberInput) =>
    apiRequest<{ member: ProjectMemberDto }>(`/projects/${projectId}/members`, {
      method: 'POST',
      body: input,
    }),
  updateMember: (projectId: string, memberId: string, input: UpdateProjectMemberInput) =>
    apiRequest<{ member: ProjectMemberDto }>(`/projects/${projectId}/members/${memberId}`, {
      method: 'PATCH',
      body: input,
    }),
  removeMember: (projectId: string, memberId: string) =>
    apiRequest<void>(`/projects/${projectId}/members/${memberId}`, { method: 'DELETE' }),
};

export const workItemsApi = {
  list: (
    projectId: string,
    params: {
      search?: string;
      type?: string;
      status?: string;
      priority?: string;
      assigneeId?: string;
      label?: string;
      sortBy?: string;
      sortOrder?: string;
      page?: number;
      limit?: number;
    } = {},
  ) =>
    apiRequest<PaginatedResponse<WorkItemDto>>(
      `/projects/${projectId}/work-items${buildQueryString(params)}`,
    ),
  get: (projectId: string, workItemId: string) =>
    apiRequest<{ workItem: WorkItemDto }>(`/projects/${projectId}/work-items/${workItemId}`),
  create: (projectId: string, input: CreateWorkItemInput) =>
    apiRequest<{ workItem: WorkItemDto }>(`/projects/${projectId}/work-items`, {
      method: 'POST',
      body: input,
    }),
  update: (projectId: string, workItemId: string, input: UpdateWorkItemInput) =>
    apiRequest<{ workItem: WorkItemDto }>(`/projects/${projectId}/work-items/${workItemId}`, {
      method: 'PATCH',
      body: input,
    }),
  move: (projectId: string, workItemId: string, input: MoveWorkItemInput) =>
    apiRequest<{ workItem: WorkItemDto }>(
      `/projects/${projectId}/work-items/${workItemId}/move`,
      {
        method: 'PATCH',
        body: input,
      },
    ),
  delete: (projectId: string, workItemId: string) =>
    apiRequest<void>(`/projects/${projectId}/work-items/${workItemId}`, {
      method: 'DELETE',
    }),
};

export const commentsApi = {
  list: (projectId: string, workItemId: string, page = 1, limit = 20) =>
    apiRequest<PaginatedResponse<CommentDto>>(
      `/projects/${projectId}/work-items/${workItemId}/comments${buildQueryString({ page, limit })}`,
    ),
  create: (projectId: string, workItemId: string, input: CreateCommentInput) =>
    apiRequest<{ comment: CommentDto }>(
      `/projects/${projectId}/work-items/${workItemId}/comments`,
      {
        method: 'POST',
        body: input,
      },
    ),
  delete: (projectId: string, workItemId: string, commentId: string) =>
    apiRequest<void>(
      `/projects/${projectId}/work-items/${workItemId}/comments/${commentId}`,
      {
        method: 'DELETE',
      },
    ),
};

export const activityApi = {
  listProject: (projectId: string, page = 1, limit = 20) =>
    apiRequest<PaginatedResponse<ActivityEventDto>>(
      `/projects/${projectId}/activity${buildQueryString({ page, limit })}`,
    ),
  recentWorkspace: (limit = 12) =>
    apiRequest<{ items: ActivityEventDto[] }>(`/activity/recent${buildQueryString({ limit })}`),
};

export const analyticsApi = {
  workspaceOverview: () => apiRequest<WorkspaceAnalyticsDto>('/analytics/overview'),
  projectOverview: (projectId: string) =>
    apiRequest<ProjectAnalyticsDto>(`/projects/${projectId}/analytics`),
};
