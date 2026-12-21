import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RefreshSessionModel } from '../../models/RefreshSession.js';
import { UserModel } from '../../models/User.js';
import { SEED_USERS, seedDemoData } from '../../seed/seedDemo.js';
import {
  clearIntegrationDb,
  setupIntegrationDb,
  teardownIntegrationDb,
  type IntegrationContext,
} from './testHarness.js';

describe('Comprehensive API, Admin, Edge-Cases, and Seed Integration', () => {
  let ctx: IntegrationContext;

  beforeAll(async () => {
    ctx = await setupIntegrationDb();
  });

  beforeEach(async () => {
    await clearIntegrationDb();
  });

  afterAll(async () => {
    await teardownIntegrationDb(ctx);
  });

  it('serves health, readiness, OpenAPI JSON, validation errors, and 404 responses', async () => {
    const rootGet = await request(ctx.app).get('/');
    expect(rootGet.status).toBe(200);
    expect(rootGet.body).toEqual({ success: true, message: 'DevFlow API is running' });

    const rootHead = await request(ctx.app).head('/');
    expect(rootHead.status).toBe(200);

    const rootHealth = await request(ctx.app).get('/health');
    expect(rootHealth.status).toBe(200);
    expect(rootHealth.body).toEqual({ success: true, message: 'DevFlow API is running' });

    const favicon = await request(ctx.app).get('/favicon.ico');
    expect(favicon.status).toBe(204);

    const health = await request(ctx.app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');
    expect(health.headers['x-request-id']).toBeTruthy();

    const ready = await request(ctx.app).get('/api/v1/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.database).toBe('connected');

    const openApi = await request(ctx.app).get('/api/docs/openapi.json');
    expect(openApi.status).toBe(200);
    expect(openApi.body.openapi).toBe('3.0.3');

    const missing = await request(ctx.app).get('/api/v1/does-not-exist');
    expect(missing.status).toBe(404);

    const badValidation = await request(ctx.app)
      .post('/api/v1/auth/register')
      .send({ name: 'A', email: 'invalid', password: 'short' });
    expect(badValidation.status).toBe(400);
    expect(badValidation.body.error.code).toBe('VALIDATION_ERROR');
    expect(badValidation.body.error.details).toBeTruthy();

    const badJson = await request(ctx.app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"broken":');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('INVALID_JSON');
  });

  it('handles auth edge cases: all seeded Indian accounts login, bad credentials, missing/expired refresh, single logout, admin user suspension', async () => {
    await seedDemoData();

    const byEmail = new Map(SEED_USERS.map((u) => [u.email, u.password]));

    // Verify all 5 seeded users can authenticate with their individual bcrypt-hashed passwords
    for (const seedUser of SEED_USERS) {
      const loginRes = await request(ctx.app).post('/api/v1/auth/login').send({
        email: seedUser.email,
        password: seedUser.password,
      });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.user.name).toBe(seedUser.name);
      expect(loginRes.body.user.globalRole).toBe(seedUser.globalRole);
    }

    expect(
      (await request(ctx.app).post('/api/v1/auth/login').send({
        email: 'superadmin@devflow.app',
        password: 'WrongPassword123',
      })).status,
    ).toBe(401);

    expect(
      (await request(ctx.app).post('/api/v1/auth/login').send({
        email: 'unknown@devflow.app',
        password: 'Password123',
      })).status,
    ).toBe(401);

    expect((await request(ctx.app).post('/api/v1/auth/refresh')).status).toBe(401);
    expect(
      (
        await request(ctx.app)
          .post('/api/v1/auth/refresh')
          .set('Cookie', ['devflow_refresh=unknown-token-value'])
      ).status,
    ).toBe(401);

    const adminAgent = request.agent(ctx.app);
    const devAgent = request.agent(ctx.app);

    const adminLogin = await adminAgent.post('/api/v1/auth/login').send({
      email: 'superadmin@devflow.app',
      password: byEmail.get('superadmin@devflow.app')!,
    });
    expect(adminLogin.status).toBe(200);
    const adminId = adminLogin.body.user.id as string;

    const devLogin = await devAgent.post('/api/v1/auth/login').send({
      email: 'suraj@devflow.app',
      password: byEmail.get('suraj@devflow.app')!,
    });
    expect(devLogin.status).toBe(200);
    const devId = devLogin.body.user.id as string;

    expect((await devAgent.get('/api/v1/users')).status).toBe(403);

    const usersRes = await adminAgent.get('/api/v1/users?search=suraj&status=active&globalRole=user');
    expect(usersRes.status).toBe(200);
    expect(usersRes.body.items).toHaveLength(1);
    expect(usersRes.body.items[0].name).toBe('Suraj');
    expect(usersRes.body.items[0].memberships).toHaveLength(2);

    expect(
      (await adminAgent.patch(`/api/v1/users/${adminId}/status`).send({ status: 'suspended' }))
        .status,
    ).toBe(400);

    // Suspend hote hi dev ka active access aur refresh dono block hone chahiye
    const suspendRes = await adminAgent
      .patch(`/api/v1/users/${devId}/status`)
      .send({ status: 'suspended' });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.user.status).toBe('suspended');

    expect((await devAgent.get('/api/v1/auth/me')).status).toBe(403);
    expect((await devAgent.post('/api/v1/auth/refresh')).status).toBe(401);

    const reactivateRes = await adminAgent
      .patch(`/api/v1/users/${devId}/status`)
      .send({ status: 'active' });
    expect(reactivateRes.status).toBe(200);

    const freshLogin = await request(ctx.app).post('/api/v1/auth/login').send({
      email: 'suraj@devflow.app',
      password: byEmail.get('suraj@devflow.app')!,
    });
    const refreshCookie = (freshLogin.headers['set-cookie'] as unknown as string[]).find((c) =>
      c.startsWith('devflow_refresh='),
    )!;
    await RefreshSessionModel.updateMany(
      { userId: devId },
      { $set: { expiresAt: new Date(Date.now() - 60_000) } },
    );
    const expiredRes = await request(ctx.app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [refreshCookie]);
    expect(expiredRes.status).toBe(401);

    expect((await adminAgent.post('/api/v1/auth/logout')).status).toBe(200);
    expect((await adminAgent.get('/api/v1/auth/me')).status).toBe(401);
  });

  it('exercises full project, member, work-item filtering/reordering, comment moderation, and workspace analytics', async () => {
    await seedDemoData();

    const byEmail = new Map(SEED_USERS.map((u) => [u.email, u.password]));
    const adminAgent = request.agent(ctx.app);
    const managerAgent = request.agent(ctx.app);
    const devAgent = request.agent(ctx.app);

    await adminAgent.post('/api/v1/auth/login').send({
      email: 'superadmin@devflow.app',
      password: byEmail.get('superadmin@devflow.app')!,
    });
    await managerAgent.post('/api/v1/auth/login').send({
      email: 'anish@devflow.app',
      password: byEmail.get('anish@devflow.app')!,
    });
    await devAgent.post('/api/v1/auth/login').send({
      email: 'suraj@devflow.app',
      password: byEmail.get('suraj@devflow.app')!,
    });

    expect(
      (
        await adminAgent.post('/api/v1/projects').send({
          name: 'Duplicate Core',
          key: 'CORE',
        })
      ).status,
    ).toBe(409);

    const projectsRes = await adminAgent.get(
      '/api/v1/projects?status=all&search=core&sortBy=name&sortOrder=asc&page=1&limit=10',
    );
    expect(projectsRes.status).toBe(200);
    expect(projectsRes.body.items).toHaveLength(1);
    const coreProjectId = projectsRes.body.items[0].id as string;

    const membersRes = await adminAgent.get(`/api/v1/projects/${coreProjectId}/members`);
    expect(membersRes.status).toBe(200);
    const ownerMember = membersRes.body.items.find(
      (m: { role: string }) => m.role === 'owner',
    ) as { id: string; user: { id: string } };
    const riyanshMember = membersRes.body.items.find(
      (m: { user: { email: string } }) => m.user.email === 'riyansh@devflow.app',
    ) as { id: string; user: { id: string } };

    expect(
      (
        await adminAgent
          .post(`/api/v1/projects/${coreProjectId}/members`)
          .send({ email: 'suraj@devflow.app', role: 'developer' })
      ).status,
    ).toBe(409);

    expect(
      (
        await managerAgent
          .patch(`/api/v1/projects/${coreProjectId}/members/${riyanshMember.id}`)
          .send({ role: 'owner' })
      ).status,
    ).toBe(403);

    // Last owner ko demote ya remove nahi kar sakte
    expect(
      (
        await adminAgent
          .patch(`/api/v1/projects/${coreProjectId}/members/${ownerMember.id}`)
          .send({ role: 'manager' })
      ).status,
    ).toBe(400);
    expect(
      (
        await adminAgent.delete(`/api/v1/projects/${coreProjectId}/members/${ownerMember.id}`)
      ).status,
    ).toBe(400);

    expect(
      (
        await adminAgent.delete(
          `/api/v1/projects/${coreProjectId}/members/${riyanshMember.id}`,
        )
      ).status,
    ).toBe(204);

    const unassignedRes = await adminAgent.get(
      `/api/v1/projects/${coreProjectId}/work-items?assigneeId=unassigned&type=bug&priority=medium`,
    );
    expect(unassignedRes.status).toBe(200);
    expect(unassignedRes.body.items.length).toBeGreaterThanOrEqual(1);

    const labeledRes = await adminAgent.get(
      `/api/v1/projects/${coreProjectId}/work-items?label=security&search=token&sortBy=updatedAt&sortOrder=desc`,
    );
    expect(labeledRes.status).toBe(200);
    expect(labeledRes.body.items.length).toBeGreaterThanOrEqual(1);
    const doneItemId = labeledRes.body.items[0].id as string;

    const reopenRes = await devAgent
      .patch(`/api/v1/projects/${coreProjectId}/work-items/${doneItemId}`)
      .send({
        title: 'Reopened token rotation check',
        status: 'in_progress',
        priority: 'urgent',
        assigneeId: null,
        labels: ['security', 'audit'],
      });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.workItem.completedAt).toBeNull();
    expect(reopenRes.body.workItem.assignee).toBeNull();

    const sameColMove = await devAgent
      .patch(`/api/v1/projects/${coreProjectId}/work-items/${doneItemId}/move`)
      .send({ status: 'in_progress', targetOrder: 0 });
    expect(sameColMove.status).toBe(200);
    expect(sameColMove.body.workItem.order).toBe(0);

    const managerComment = await managerAgent
      .post(`/api/v1/projects/${coreProjectId}/work-items/${doneItemId}/comments`)
      .send({ body: 'Manager note on security review' });
    expect(managerComment.status).toBe(201);
    const managerCommentId = managerComment.body.comment.id as string;

    const devComment = await devAgent
      .post(`/api/v1/projects/${coreProjectId}/work-items/${doneItemId}/comments`)
      .send({ body: 'Developer note to remove' });
    expect(devComment.status).toBe(201);
    const devCommentId = devComment.body.comment.id as string;

    expect(
      (
        await devAgent.delete(
          `/api/v1/projects/${coreProjectId}/work-items/${doneItemId}/comments/${managerCommentId}`,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await devAgent.delete(
          `/api/v1/projects/${coreProjectId}/work-items/${doneItemId}/comments/${devCommentId}`,
        )
      ).status,
    ).toBe(204);
    expect(
      (
        await managerAgent.delete(
          `/api/v1/projects/${coreProjectId}/work-items/${doneItemId}/comments/${managerCommentId}`,
        )
      ).status,
    ).toBe(204);

    expect(
      (await devAgent.delete(`/api/v1/projects/${coreProjectId}/work-items/${doneItemId}`)).status,
    ).toBe(403);
    expect(
      (await managerAgent.delete(`/api/v1/projects/${coreProjectId}/work-items/${doneItemId}`))
        .status,
    ).toBe(204);

    const recentRes = await devAgent.get('/api/v1/activity/recent?limit=5');
    expect(recentRes.status).toBe(200);
    expect(recentRes.body.items.length).toBeGreaterThan(0);

    const adminAnalytics = await adminAgent.get('/api/v1/analytics/overview');
    expect(adminAnalytics.status).toBe(200);
    expect(adminAnalytics.body.summary.totalProjects).toBe(3);
    expect(adminAnalytics.body.upcomingDeadlines.length).toBeGreaterThan(0);

    const devAnalytics = await devAgent.get('/api/v1/analytics/overview');
    expect(devAnalytics.status).toBe(200);
    // Developer sirf CORE aur WEB ka member hai, BILL ka nahi
    expect(devAnalytics.body.summary.totalProjects).toBe(2);

    const newUserAgent = request.agent(ctx.app);
    await newUserAgent.post('/api/v1/auth/register').send({
      name: 'Fresh User',
      email: 'fresh@example.com',
      password: 'Password123',
    });
    const emptyAnalytics = await newUserAgent.get('/api/v1/analytics/overview');
    expect(emptyAnalytics.status).toBe(200);
    expect(emptyAnalytics.body.summary.totalProjects).toBe(0);
    const emptyRecent = await newUserAgent.get('/api/v1/activity/recent');
    expect(emptyRecent.status).toBe(200);
    expect(emptyRecent.body.items).toEqual([]);

    const freshUser = await UserModel.findOne({ email: 'fresh@example.com' });
    await UserModel.updateOne({ _id: freshUser!._id }, { $set: { status: 'suspended' } });
    expect(
      (
        await adminAgent
          .post(`/api/v1/projects/${coreProjectId}/members`)
          .send({ email: 'fresh@example.com', role: 'viewer' })
      ).status,
    ).toBe(400);
  });
});
