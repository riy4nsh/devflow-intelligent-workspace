import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { mswServer } from '../test/setup';

function renderAt(initialEntry: string) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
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

const sampleHealth = {
  score: 88,
  status: 'healthy' as const,
  metrics: {
    totalItems: 4,
    completedItems: 3,
    activeItems: 1,
    overdueItems: 0,
    openBugs: 0,
    urgentOpenItems: 0,
    completionRate: 0.75,
    overdueRate: 0,
    openBugRate: 0,
    urgentOpenRate: 0,
  },
  penalties: {
    overduePenalty: 0,
    bugPenalty: 0,
    urgentPenalty: 0,
    incompletePenalty: 5,
  },
};

describe('Navigation, states, and permission-aware UI', () => {
  it('redirects unauthenticated visitors from protected routes to login', async () => {
    mswServer.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } },
          { status: 401 },
        ),
      ),
      http.post('*/api/v1/auth/refresh', () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHORIZED', message: 'No refresh token' } },
          { status: 401 },
        ),
      ),
    );

    renderAt('/projects');
    expect(await screen.findByText(/sign in to devflow/i)).toBeInTheDocument();
  });

  it('hides admin navigation and mutation controls for project viewers', async () => {
    mswServer.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({
          user: {
            id: 'u-viewer',
            name: 'Meera Kulkarni',
            email: 'meera@devflow.app',
            globalRole: 'user',
            status: 'active',
            avatarColor: '#334155',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        }),
      ),
      http.get('*/api/v1/projects/proj-1', () =>
        HttpResponse.json({
          project: {
            id: 'proj-1',
            name: 'Core Platform API',
            key: 'CORE',
            description: 'Read-only test project',
            status: 'active',
            archivedAt: null,
            owner: {
              id: 'u-owner',
              name: 'Chandrama Yadav',
              email: 'superadmin@devflow.app',
              avatarColor: '#4338ca',
            },
            currentUserRole: 'viewer',
            stats: {
              totalItems: 4,
              completedItems: 3,
              pendingItems: 1,
              overdueItems: 0,
              bugCount: 0,
              memberCount: 2,
              completionPercentage: 75,
            },
            health: sampleHealth,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        }),
      ),
      http.get('*/api/v1/projects/proj-1/members', () => HttpResponse.json({ items: [] })),
      http.get('*/api/v1/projects/proj-1/work-items', () =>
        HttpResponse.json({
          items: [],
          pagination: { page: 1, limit: 200, total: 0, totalPages: 1 },
        }),
      ),
    );

    renderAt('/projects/proj-1');

    expect(await screen.findByText('Core Platform API')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /user directory/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /new work item/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^delete$/i })).not.toBeInTheDocument();
  });

  it('shows error state with retry action when dashboard analytics fail to load', async () => {
    mswServer.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({
          user: {
            id: 'u-admin',
            name: 'Chandrama Yadav',
            email: 'superadmin@devflow.app',
            globalRole: 'admin',
            status: 'active',
            avatarColor: '#4338ca',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        }),
      ),
      http.get('*/api/v1/analytics/overview', () =>
        HttpResponse.json(
          { error: { code: 'INTERNAL_SERVER_ERROR', message: 'Analytics service unavailable' } },
          { status: 500 },
        ),
      ),
      http.get('*/api/v1/activity/recent', () => HttpResponse.json({ items: [] })),
    );

    renderAt('/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/analytics service unavailable/i);
    });
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /user directory/i })).toBeInTheDocument();
  });
});
