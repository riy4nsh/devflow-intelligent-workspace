import { expect, test } from '@playwright/test';

test.describe('DevFlow End-to-End Critical Workflows', () => {
  test('full 17-step journey: register, project, members, task & bug, Kanban, reload, comment, activity, analytics, unauthorized access, logout, login, session restore', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const serverErrors: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    const uniqueEmail = `e2e.lead.${Date.now()}@example.com`;
    const password = 'E2ePassword123!';

    await page.goto('/register');
    await page.getByLabel(/full name/i).fill('Vikram Verma');
    await page.getByLabel(/work email/i).fill(uniqueEmail);
    await page.getByLabel(/^password$/i).fill(password);
    await page.getByRole('button', { name: /create account/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/welcome back, vikram/i)).toBeVisible();

    // Auth tokens localStorage mein kabhi store nahi hone chahiye
    const storageKeys = await page.evaluate(() => Object.keys(window.localStorage));
    expect(storageKeys.some((k) => /token|jwt|auth/i.test(k))).toBe(false);

    await page.getByRole('link', { name: /^projects$/i }).click();
    await expect(page).toHaveURL(/\/projects$/);
    await page.getByRole('button', { name: /new project/i }).click();
    await page.getByLabel(/project name/i).fill('Cloud Pipeline');
    await page.getByLabel(/project key/i).fill('PIPE');
    await page.getByLabel(/description/i).fill('CI/CD orchestration and deployment workspace');
    await page.getByRole('dialog').getByRole('button', { name: /create project/i }).click();

    await expect(page.getByText('Cloud Pipeline')).toBeVisible();
    await page.getByText('Cloud Pipeline').click();
    await expect(page).toHaveURL(/\/projects\/[a-f0-9]+/);
    const projectUrl = page.url();

    await page.getByRole('button', { name: /team \(1\)/i }).click();
    await page.getByRole('button', { name: /add member/i }).click();
    await page.getByLabel(/user email/i).fill('suraj@devflow.app');
    await page.getByLabel(/project role/i).selectOption('developer');
    await page.getByRole('dialog').getByRole('button', { name: /add member/i }).click();

    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByText('Suraj', { exact: true })).toBeVisible();
    await page.getByLabel(/role for suraj/i).selectOption('manager');

    await page.getByRole('button', { name: /kanban board/i }).click();
    await page.getByRole('button', { name: /new work item/i }).click();
    await page.getByLabel(/^title$/i).fill('Automate Canary Rollback');
    await page.getByLabel(/^type$/i).selectOption('task');
    await page.getByLabel(/^priority$/i).selectOption('high');
    await page.getByLabel(/^status$/i).selectOption('todo');
    await page.getByLabel(/^assignee$/i).selectOption({ label: 'Suraj (manager)' });
    await page.getByLabel(/labels/i).fill('release, automation');
    await page.getByRole('dialog').getByRole('button', { name: /create work item/i }).click();

    const taskCard = page.getByTestId('kanban-card-PIPE-1');
    await expect(taskCard).toBeVisible();

    // Column quick-add (+) button us column ka status pre-select karna chahiye
    await page.getByRole('button', { name: /add work item to in progress/i }).click();
    await expect(page.getByLabel(/^status$/i)).toHaveValue('in_progress');
    await page.getByLabel(/^title$/i).fill('Fix Race Condition in Rollback Lock');
    await page.getByLabel(/^type$/i).selectOption('bug');
    await page.getByLabel(/^priority$/i).selectOption('urgent');
    await page.getByLabel(/^assignee$/i).selectOption({ label: 'Suraj (manager)' });
    await page.getByRole('dialog').getByRole('button', { name: /create work item/i }).click();

    await expect(
      page.getByTestId('kanban-column-in_progress').getByTestId('kanban-card-PIPE-2'),
    ).toBeVisible();

    await page.getByLabel(/change status for PIPE-1/i).selectOption('done');
    await expect(
      page.getByTestId('kanban-column-done').getByTestId('kanban-card-PIPE-1'),
    ).toBeVisible();

    await page.reload();
    await expect(
      page.getByTestId('kanban-column-done').getByTestId('kanban-card-PIPE-1'),
    ).toBeVisible();
    await expect(
      page.getByTestId('kanban-column-in_progress').getByTestId('kanban-card-PIPE-2'),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Automate Canary Rollback' }).click();
    await page.getByLabel(/add a comment/i).fill('Verified canary rollback threshold in staging.');
    await page.getByRole('button', { name: /^post$/i }).click();
    await expect(page.getByText('Verified canary rollback threshold in staging.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    await page.getByRole('button', { name: /^activity$/i }).click();
    await expect(page.getByText(/completed PIPE-1/i)).toBeVisible();
    await expect(page.getByText(/commented on PIPE-1/i)).toBeVisible();

    await page.getByRole('button', { name: /^analytics$/i }).click();
    await expect(page.getByText(/PIPE Health Breakdown/i)).toBeVisible();
    await expect(page.getByText(/50% \(1\/2\)/i)).toBeVisible();

    // Non-admin user ko /admin/users aur /api/v1/users par access nahi milna chahiye
    await page.goto('/admin/users');
    await expect(page).toHaveURL(/\/dashboard/);

    const adminApiStatus = await page.evaluate(async () => {
      const res = await fetch('http://127.0.0.1:5055/api/v1/users', { credentials: 'include' });
      return res.status;
    });
    expect(adminApiStatus).toBe(403);

    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.goto(projectUrl);
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel(/email address/i).fill(uniqueEmail);
    await page.getByLabel(/^password$/i).fill(password);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/projects\/[a-f0-9]+/);
    await expect(page.getByText('Cloud Pipeline')).toBeVisible();

    await page.reload();
    await expect(page.getByText('Cloud Pipeline')).toBeVisible();

    expect(serverErrors).toEqual([]);
    expect(consoleErrors.filter((e) => !e.includes('403') && !e.includes('401'))).toEqual([]);
  });
});
