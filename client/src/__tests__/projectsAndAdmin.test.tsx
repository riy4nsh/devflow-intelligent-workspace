import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { UserDto } from '@devflow/shared';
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

const adminUser: UserDto = {
  id: 'u-admin',
  name: 'Chandrama Yadav',
  email: 'superadmin@devflow.app',
  globalRole: 'admin',
  status: 'active',
  avatarColor: '#4338ca',
  memberships: [
    { projectId: 'p-1', projectKey: 'CORE', projectName: 'Core Platform API', role: 'owner' },
  ],
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

const sampleProject = {
  id: 'p-1',
  name: 'Core Platform API',
  key: 'CORE',
  description: 'Identity and gateway services',
  status: 'active' as const,
  archivedAt: null,
  owner: {
    id: 'u-admin',
    name: 'Chandrama Yadav',
    email: 'superadmin@devflow.app',
    avatarColor: '#4338ca',
  },
  currentUserRole: 'owner' as const,
  stats: {
    totalItems: 8,
    completedItems: 4,
    pendingItems: 4,
    overdueItems: 1,
    bugCount: 2,
    memberCount: 5,
    completionPercentage: 50,
  },
  health: {
    score: 72,
    status: 'at_risk' as const,
    metrics: {
      totalItems: 8,
      completedItems: 4,
      activeItems: 4,
      overdueItems: 1,
      openBugs: 1,
      urgentOpenItems: 0,
      completionRate: 0.5,
      overdueRate: 0.25,
      openBugRate: 0.25,
      urgentOpenRate: 0,
    },
    penalties: {
      overduePenalty: 10,
      bugPenalty: 6.25,
      urgentPenalty: 0,
      incompletePenalty: 10,
    },
  },
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-10T10:00:00.000Z',
};

describe('Projects directory, Admin user management, and AppShell controls', () => {
  it('filters, sorts, creates projects, and handles theme toggle and logout', async () => {
    const projects = [sampleProject];
    let logoutCalled = false;

    mswServer.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ user: adminUser })),
      http.post('*/api/v1/auth/logout', () => {
        logoutCalled = true;
        return HttpResponse.json({ message: 'Signed out' });
      }),
      http.get('*/api/v1/projects', ({ request }) => {
        const url = new URL(request.url);
        const search = (url.searchParams.get('search') || '').toLowerCase();
        const filtered = projects.filter((p) => p.name.toLowerCase().includes(search));
        return HttpResponse.json({
          items: filtered,
          pagination: { page: 1, limit: 9, total: filtered.length, totalPages: 1 },
        });
      }),
      http.post('*/api/v1/projects', async ({ request }) => {
        const body = (await request.json()) as { name: string; key: string; description: string };
        const created = { ...sampleProject, id: 'p-2', ...body };
        projects.push(created);
        return HttpResponse.json({ project: created }, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderAt('/projects');

    expect(await screen.findByText('Core Platform API')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/filter projects by status/i), 'all');
    await user.selectOptions(screen.getByLabelText(/sort projects/i), 'name:asc');

    await user.click(screen.getByRole('button', { name: /new project/i }));
    await user.type(screen.getByLabelText(/project name/i), 'Billing Engine');
    await user.type(screen.getByLabelText(/project key/i), 'BILL');
    await user.type(screen.getByLabelText(/description/i), 'Invoice processing service');
    await user.click(screen.getByRole('button', { name: /^create project$/i }));

    expect(await screen.findByText('Billing Engine')).toBeInTheDocument();

    const themeBtn = screen.getByRole('button', { name: /switch to dark theme/i });
    await user.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    await user.click(screen.getByRole('button', { name: /switch to light theme/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    await user.click(screen.getByRole('button', { name: /sign out/i }));
    await waitFor(() => {
      expect(logoutCalled).toBe(true);
      expect(screen.getByText(/sign in to devflow/i)).toBeInTheDocument();
    });
  });

  it('allows global admins to search and toggle user suspension status', async () => {
    const accounts: UserDto[] = [
      { ...adminUser },
      {
        ...adminUser,
        id: 'u-dev',
        name: 'Suraj',
        email: 'suraj@devflow.app',
        globalRole: 'user',
        status: 'active',
        memberships: [
          {
            projectId: 'p-1',
            projectKey: 'CORE',
            projectName: 'Core Platform API',
            role: 'developer',
          },
        ],
      },
    ];

    mswServer.use(
      http.get('*/api/v1/auth/me', () => HttpResponse.json({ user: adminUser })),
      http.get('*/api/v1/users', ({ request }) => {
        const url = new URL(request.url);
        const search = (url.searchParams.get('search') || '').toLowerCase();
        const items = accounts.filter((a) => a.name.toLowerCase().includes(search));
        return HttpResponse.json({ items });
      }),
      http.patch('*/api/v1/users/:userId/status', async ({ params, request }) => {
        const body = (await request.json()) as { status: 'active' | 'suspended' };
        const target = accounts.find((a) => a.id === params.userId)!;
        target.status = body.status;
        return HttpResponse.json({ user: target });
      }),
    );

    const user = userEvent.setup();
    renderAt('/admin/users');

    expect(await screen.findByText('Suraj')).toBeInTheDocument();
    expect(screen.getAllByText(/super admin/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/current session/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^suspend$/i }));
    expect(await screen.findByRole('button', { name: /^activate$/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/search users/i), 'Suraj');
    expect(await screen.findByText('Suraj')).toBeInTheDocument();
  });
});
