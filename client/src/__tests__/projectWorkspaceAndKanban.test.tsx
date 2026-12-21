import { describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type {
  CommentDto,
  ProjectDto,
  ProjectMemberDto,
  ProjectRole,
  UserDto,
  WorkItemDto,
  WorkItemPriority,
  WorkItemStatus,
  WorkItemType,
} from '@devflow/shared';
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

const ownerUser: UserDto = {
  id: 'u-owner',
  name: 'Chandrama Yadav',
  email: 'superadmin@devflow.app',
  globalRole: 'admin',
  status: 'active',
  avatarColor: '#4338ca',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

const devSummary = {
  id: 'u-dev',
  name: 'Suraj',
  email: 'suraj@devflow.app',
  avatarColor: '#059669',
};

const baseHealth = {
  score: 82,
  status: 'healthy' as const,
  metrics: {
    totalItems: 2,
    completedItems: 1,
    activeItems: 1,
    overdueItems: 0,
    openBugs: 1,
    urgentOpenItems: 0,
    completionRate: 0.5,
    overdueRate: 0,
    openBugRate: 1,
    urgentOpenRate: 0,
  },
  penalties: {
    overduePenalty: 0,
    bugPenalty: 25,
    urgentPenalty: 0,
    incompletePenalty: 10,
  },
};

function setupProjectHandlers({ failMove = false }: { failMove?: boolean } = {}) {
  let project: ProjectDto = {
    id: 'p-1',
    name: 'Core Platform API',
    key: 'CORE',
    description: 'Platform services',
    status: 'active',
    archivedAt: null,
    owner: {
      id: 'u-owner',
      name: 'Chandrama Yadav',
      email: 'superadmin@devflow.app',
      avatarColor: '#4338ca',
    },
    currentUserRole: 'owner',
    stats: {
      totalItems: 2,
      completedItems: 1,
      pendingItems: 1,
      overdueItems: 0,
      bugCount: 1,
      memberCount: 2,
      completionPercentage: 50,
    },
    health: baseHealth,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-15T10:00:00.000Z',
  };

  let members: ProjectMemberDto[] = [
    {
      id: 'm-1',
      projectId: 'p-1',
      role: 'owner',
      user: project.owner,
      addedAt: '2026-12-01T10:00:00.000Z',
    },
    {
      id: 'm-2',
      projectId: 'p-1',
      role: 'developer',
      user: devSummary,
      addedAt: '2026-12-02T10:00:00.000Z',
    },
  ];

  let workItems: WorkItemDto[] = [
    {
      id: 'wi-1',
      projectId: 'p-1',
      key: 'CORE-1',
      title: 'Fix webhook retry bug',
      description: 'Deduplicate retries',
      type: 'bug',
      priority: 'high',
      status: 'todo',
      order: 0,
      assignee: devSummary,
      reporter: project.owner,
      labels: ['webhooks'],
      dueDate: '2026-12-01T12:00:00.000Z',
      completedAt: null,
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-10T10:00:00.000Z',
    },
  ];

  let comments: CommentDto[] = [
    {
      id: 'c-1',
      projectId: 'p-1',
      workItemId: 'wi-1',
      body: 'Initial triage completed.',
      author: project.owner,
      createdAt: '2026-12-10T11:00:00.000Z',
      updatedAt: '2026-12-10T11:00:00.000Z',
    },
  ];

  mswServer.use(
    http.get('*/api/v1/auth/me', () => HttpResponse.json({ user: ownerUser })),
    http.get('*/api/v1/projects/p-1', () => HttpResponse.json({ project })),
    http.patch('*/api/v1/projects/p-1', async ({ request }) => {
      const body = (await request.json()) as { name?: string; description?: string };
      project = { ...project, ...body };
      return HttpResponse.json({ project });
    }),
    http.post('*/api/v1/projects/p-1/archive', () => {
      project = { ...project, status: 'archived', archivedAt: new Date().toISOString() };
      return HttpResponse.json({ project });
    }),
    http.post('*/api/v1/projects/p-1/restore', () => {
      project = { ...project, status: 'active', archivedAt: null };
      return HttpResponse.json({ project });
    }),
    http.get('*/api/v1/projects/p-1/members', () => HttpResponse.json({ items: members })),
    http.get('*/api/v1/users/lookup', () =>
      HttpResponse.json({
        items: [
          {
            id: 'u-new',
            name: 'Anish',
            email: 'anish@devflow.app',
            avatarColor: '#0f766e',
          },
        ],
      }),
    ),
    http.post('*/api/v1/projects/p-1/members', async ({ request }) => {
      const body = (await request.json()) as { email: string; role: ProjectRole };
      const added: ProjectMemberDto = {
        id: 'm-3',
        projectId: 'p-1',
        role: body.role,
        user: {
          id: 'u-new',
          name: 'Anish',
          email: body.email,
          avatarColor: '#0f766e',
        },
        addedAt: new Date().toISOString(),
      };
      members = [...members, added];
      return HttpResponse.json({ member: added }, { status: 201 });
    }),
    http.patch('*/api/v1/projects/p-1/members/:memberId', async ({ params, request }) => {
      const body = (await request.json()) as { role: ProjectRole };
      members = members.map((m) => (m.id === params.memberId ? { ...m, role: body.role } : m));
      return HttpResponse.json({ member: members.find((m) => m.id === params.memberId) });
    }),
    http.delete('*/api/v1/projects/p-1/members/:memberId', ({ params }) => {
      members = members.filter((m) => m.id !== params.memberId);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('*/api/v1/projects/p-1/work-items', () =>
      HttpResponse.json({
        items: workItems,
        pagination: { page: 1, limit: 50, total: workItems.length, totalPages: 1 },
      }),
    ),
    http.post('*/api/v1/projects/p-1/work-items', async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      const created: WorkItemDto = {
        ...workItems[0],
        id: 'wi-2',
        key: 'CORE-2',
        title: String(body.title),
        type: body.type as WorkItemType,
        status: body.status as WorkItemStatus,
        priority: body.priority as WorkItemPriority,
      };
      workItems = [...workItems, created];
      return HttpResponse.json({ workItem: created }, { status: 201 });
    }),
    http.patch('*/api/v1/projects/p-1/work-items/:id', async ({ params, request }) => {
      const body = (await request.json()) as Partial<WorkItemDto>;
      workItems = workItems.map((w) => (w.id === params.id ? { ...w, ...body } : w));
      return HttpResponse.json({ workItem: workItems.find((w) => w.id === params.id) });
    }),
    http.patch('*/api/v1/projects/p-1/work-items/:id/move', async ({ params, request }) => {
      if (failMove) {
        return HttpResponse.json(
          { error: { code: 'INTERNAL_SERVER_ERROR', message: 'Move conflict error' } },
          { status: 500 },
        );
      }
      const body = (await request.json()) as { status: WorkItemStatus; targetOrder: number };
      workItems = workItems.map((w) =>
        w.id === params.id ? { ...w, status: body.status, order: body.targetOrder } : w,
      );
      return HttpResponse.json({ workItem: workItems.find((w) => w.id === params.id) });
    }),
    http.delete('*/api/v1/projects/p-1/work-items/:id', ({ params }) => {
      workItems = workItems.filter((w) => w.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('*/api/v1/projects/p-1/work-items/:id/comments', () =>
      HttpResponse.json({
        items: comments,
        pagination: { page: 1, limit: 10, total: comments.length, totalPages: 1 },
      }),
    ),
    http.post('*/api/v1/projects/p-1/work-items/:id/comments', async ({ request }) => {
      const body = (await request.json()) as { body: string };
      const added = {
        id: `c-${comments.length + 1}`,
        projectId: 'p-1',
        workItemId: 'wi-1',
        body: body.body,
        author: ownerUser,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      comments = [...comments, added];
      return HttpResponse.json({ comment: added }, { status: 201 });
    }),
    http.delete('*/api/v1/projects/p-1/work-items/:id/comments/:cid', ({ params }) => {
      comments = comments.filter((c) => c.id !== params.cid);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('*/api/v1/projects/p-1/activity', () =>
      HttpResponse.json({
        items: [
          {
            id: 'a-1',
            projectId: 'p-1',
            action: 'project_created',
            targetType: 'project',
            targetId: 'p-1',
            summary: 'Created project Core Platform API (CORE)',
            metadata: {},
            actor: ownerUser,
            createdAt: '2026-12-01T10:00:00.000Z',
          },
        ],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
    ),
    http.get('*/api/v1/projects/p-1/analytics', () =>
      HttpResponse.json({
        projectId: 'p-1',
        projectName: 'Core Platform API',
        projectKey: 'CORE',
        summary: {
          totalTasks: 2,
          completedTasks: 1,
          pendingTasks: 1,
          overdueTasks: 0,
          bugCount: 1,
          completionPercentage: 50,
        },
        health: baseHealth,
        completionTrend: [{ date: '2026-12-20', created: 1, completed: 1 }],
        statusDistribution: [{ status: 'todo', label: 'To Do', count: 1 }],
        priorityDistribution: [{ priority: 'high', label: 'High', count: 1 }],
        workloadDistribution: [],
      }),
    ),
  );
}

describe('Project workspace, Kanban board, work item modals, team, activity, and analytics', () => {
  it('supports Kanban create/move, work item edit/comment/delete confirm, member lookup/manage, and all tabs', async () => {
    setupProjectHandlers();
    const user = userEvent.setup();
    renderAt('/projects/p-1');

    expect(await screen.findByText('Core Platform API')).toBeInTheDocument();
    expect(await screen.findByTestId('kanban-card-CORE-1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add work item to in review/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/^status$/i)).toHaveValue('in_review');
    await user.type(within(dialog).getByLabelText(/^title$/i), 'Add unit tests');
    await user.click(within(dialog).getByRole('button', { name: /create work item/i }));
    expect(await screen.findByTestId('kanban-card-CORE-2')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/change status for CORE-1/i), 'done');
    await waitFor(() => {
      expect(
        within(screen.getByTestId('kanban-column-done')).getByTestId('kanban-card-CORE-1'),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Fix webhook retry bug' }));
    const detailDialog = await screen.findByRole('dialog');
    expect(within(detailDialog).getByText('Initial triage completed.')).toBeInTheDocument();
    await user.type(within(detailDialog).getByLabelText(/add a comment/i), 'Confirmed patch');
    await user.click(within(detailDialog).getByRole('button', { name: /^post$/i }));
    expect(await within(detailDialog).findByText('Confirmed patch')).toBeInTheDocument();

    await user.click(within(detailDialog).getByRole('button', { name: /delete work item/i }));
    await user.click(within(detailDialog).getByRole('button', { name: /confirm delete/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /work items/i }));
    expect(await screen.findByText('Add unit tests')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^overview$/i }));
    expect(await screen.findByText(/deterministic project health/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /team \(2\)/i }));
    await user.click(screen.getByRole('button', { name: /add member/i }));
    const memberDialog = await screen.findByRole('dialog');
    await user.type(within(memberDialog).getByLabelText(/user email/i), 'ani');
    const suggestion = await within(memberDialog).findByRole('button', { name: /anish/i });
    await user.click(suggestion);
    await user.selectOptions(within(memberDialog).getByLabelText(/project role/i), 'manager');
    await user.click(within(memberDialog).getByRole('button', { name: /add member/i }));
    expect(await screen.findByText('Anish')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^activity$/i }));
    expect(await screen.findByText(/created project core platform api/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^analytics$/i }));
    expect(await screen.findByText(/CORE Health Breakdown/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^edit$/i }));
    const editDialog = await screen.findByRole('dialog');
    await user.click(within(editDialog).getByRole('button', { name: /save changes/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: /^archive$/i }));
    expect(await screen.findByRole('button', { name: /^restore$/i })).toBeInTheDocument();
  });

  it('rolls back optimistic Kanban move and shows error alert when move API fails', async () => {
    setupProjectHandlers({ failMove: true });
    const user = userEvent.setup();
    renderAt('/projects/p-1');

    expect(await screen.findByTestId('kanban-card-CORE-1')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/change status for CORE-1/i), 'done');

    expect(await screen.findByRole('alert')).toHaveTextContent(/move conflict error/i);
    expect(
      within(screen.getByTestId('kanban-column-todo')).getByTestId('kanban-card-CORE-1'),
    ).toBeInTheDocument();
  });
});
