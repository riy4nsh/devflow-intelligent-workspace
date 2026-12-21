import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { mswServer } from '../test/setup';

function renderAt(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

const superAdminUser = {
  id: 'u-admin',
  name: 'Chandrama Yadav',
  email: 'superadmin@devflow.app',
  globalRole: 'admin' as const,
  status: 'active' as const,
  avatarColor: '#4338ca',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

const analyticsPayload = {
  summary: {
    totalProjects: 2,
    activeProjects: 2,
    archivedProjects: 0,
    totalTasks: 10,
    completedTasks: 6,
    pendingTasks: 4,
    overdueTasks: 1,
    bugCount: 3,
    completionPercentage: 60,
  },
  completionTrend: [
    { date: '2026-12-19', created: 2, completed: 1 },
    { date: '2026-12-20', created: 1, completed: 2 },
  ],
  statusDistribution: [
    { status: 'backlog', label: 'Backlog', count: 1 },
    { status: 'todo', label: 'To Do', count: 1 },
    { status: 'in_progress', label: 'In Progress', count: 1 },
    { status: 'in_review', label: 'In Review', count: 1 },
    { status: 'done', label: 'Done', count: 6 },
  ],
  priorityDistribution: [
    { priority: 'low', label: 'Low', count: 2 },
    { priority: 'medium', label: 'Medium', count: 4 },
    { priority: 'high', label: 'High', count: 3 },
    { priority: 'urgent', label: 'Urgent', count: 1 },
  ],
  workloadDistribution: [
    {
      userId: 'u-dev',
      name: 'Suraj',
      totalAssigned: 6,
      openAssigned: 2,
      completedAssigned: 4,
      overdueAssigned: 1,
    },
  ],
  upcomingDeadlines: [
    {
      id: 'wi-4',
      projectId: 'p-1',
      projectKey: 'CORE',
      projectName: 'Core Platform API',
      key: 'CORE-4',
      title: 'Fix duplicate webhook delivery',
      type: 'bug' as const,
      priority: 'urgent' as const,
      status: 'in_progress' as const,
      dueDate: '2026-12-25T12:00:00.000Z',
      isOverdue: false,
      assigneeName: 'Suraj',
    },
  ],
  projectHealth: [
    {
      projectId: 'p-1',
      projectName: 'Core Platform API',
      projectKey: 'CORE',
      status: 'active',
      health: {
        score: 78,
        status: 'healthy',
        metrics: {
          totalItems: 10,
          completedItems: 6,
          activeItems: 4,
          overdueItems: 1,
          openBugs: 1,
          urgentOpenItems: 0,
          completionRate: 0.6,
          overdueRate: 0.25,
          openBugRate: 0.25,
          urgentOpenRate: 0,
        },
        penalties: {
          overduePenalty: 10,
          bugPenalty: 6.25,
          urgentPenalty: 0,
          incompletePenalty: 8,
        },
      },
    },
  ],
};

describe('Dashboard and Analytics pages', () => {
  it('renders Dashboard KPIs, project health summary, and recent activity feed', async () => {
    mswServer.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ user: superAdminUser })),
      http.get('*/api/v1/analytics/overview', () => HttpResponse.json(analyticsPayload)),
      http.get('*/api/v1/activity/recent', () =>
        HttpResponse.json({
          items: [
            {
              id: 'act-1',
              projectId: 'p-1',
              projectKey: 'CORE',
              projectName: 'Core Platform API',
              action: 'work_item_completed',
              targetType: 'work_item',
              targetId: 'wi-1',
              summary: 'Completed CORE-1: Auth rotation',
              metadata: {},
              actor: {
                id: 'u-dev',
                name: 'Suraj',
                email: 'suraj@devflow.app',
                avatarColor: '#059669',
              },
              createdAt: '2026-12-20T12:00:00.000Z',
            },
          ],
        }),
      ),
    );

    renderAt('/dashboard');

    expect(await screen.findByText(/welcome back, chandrama/i)).toBeInTheDocument();
    expect(screen.getAllByText(/super admin/i).length).toBeGreaterThan(0);
    expect(screen.getByText('60%')).toBeInTheDocument();
    expect(screen.getAllByText('Core Platform API').length).toBeGreaterThan(0);
    expect(screen.getByText('Fix duplicate webhook delivery')).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /profile avatar/i }).length).toBeGreaterThan(0);
    expect(screen.getByText('78/100')).toBeInTheDocument();
    expect(screen.getByText(/completed core-1/i)).toBeInTheDocument();
  });

  it('renders Workspace Analytics charts and deterministic health breakdowns', async () => {
    mswServer.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ user: superAdminUser })),
      http.get('*/api/v1/analytics/overview', () => HttpResponse.json(analyticsPayload)),
    );

    renderAt('/analytics');

    expect(await screen.findByText(/workspace analytics/i)).toBeInTheDocument();
    expect(screen.getByText(/team workload balance/i)).toBeInTheDocument();
    expect(screen.getByText(/CORE — Core Platform API/i)).toBeInTheDocument();
    expect(screen.getByText('60% (6/10)')).toBeInTheDocument();
  });

  it('displays error state when Workspace Analytics fails', async () => {
    mswServer.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ user: superAdminUser })),
      http.get('*/api/v1/analytics/overview', () =>
        HttpResponse.json(
          { error: { code: 'INTERNAL_SERVER_ERROR', message: 'Metrics store offline' } },
          { status: 500 },
        ),
      ),
    );

    renderAt('/analytics');
    expect(await screen.findByRole('alert')).toHaveTextContent(/metrics store offline/i);
  });
});
