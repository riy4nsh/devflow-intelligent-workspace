import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  clearIntegrationDb,
  setupIntegrationDb,
  teardownIntegrationDb,
  type IntegrationContext,
} from './testHarness.js';

describe('Work Items, Kanban Ordering, Comments, Activity, and Analytics Integration', () => {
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

  it('validates assignees, persists Kanban moves, handles comments, and computes analytics', async () => {
    const ownerAgent = request.agent(ctx.app);
    const devAgent = request.agent(ctx.app);
    const nonMemberAgent = request.agent(ctx.app);

    await ownerAgent.post('/api/v1/auth/register').send({
      name: 'Owner Dev',
      email: 'owner2@example.com',
      password: 'Password123',
    });
    const devReg = await devAgent.post('/api/v1/auth/register').send({
      name: 'Developer Two',
      email: 'dev2@example.com',
      password: 'Password123',
    });
    const nonMemberReg = await nonMemberAgent.post('/api/v1/auth/register').send({
      name: 'Stranger Two',
      email: 'stranger@example.com',
      password: 'Password123',
    });

    const devId = devReg.body.user.id as string;
    const nonMemberId = nonMemberReg.body.user.id as string;

    const proj1Res = await ownerAgent.post('/api/v1/projects').send({
      name: 'Service Alpha',
      key: 'SRV',
      description: 'API service',
    });
    const proj2Res = await ownerAgent.post('/api/v1/projects').send({
      name: 'Service Beta',
      key: 'BETA',
      description: 'Secondary service',
    });

    const proj1Id = proj1Res.body.project.id as string;
    const proj2Id = proj2Res.body.project.id as string;

    await ownerAgent
      .post(`/api/v1/projects/${proj1Id}/members`)
      .send({ email: 'dev2@example.com', role: 'developer' });

    // Non-member ko task assign karna server par reject hona chahiye
    const badAssignRes = await devAgent
      .post(`/api/v1/projects/${proj1Id}/work-items`)
      .send({
        title: 'Invalid assignee item',
        assigneeId: nonMemberId,
      });
    expect(badAssignRes.status).toBe(400);

    const taskRes = await devAgent.post(`/api/v1/projects/${proj1Id}/work-items`).send({
      title: 'Implement health endpoint',
      type: 'task',
      priority: 'high',
      status: 'todo',
      assigneeId: devId,
      labels: ['api', 'ops'],
    });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.workItem.id as string;
    expect(taskRes.body.workItem.key).toBe('SRV-1');

    const bugRes = await ownerAgent.post(`/api/v1/projects/${proj1Id}/work-items`).send({
      title: 'Fix null pointer on timeout',
      type: 'bug',
      priority: 'urgent',
      status: 'in_progress',
      assigneeId: devId,
      dueDate: new Date(Date.now() - 86400 * 1000).toISOString(),
    });
    expect(bugRes.status).toBe(201);

    // Doosre project ke URL se SRV-1 access karne par 404 milna chahiye
    const crossProjRes = await ownerAgent.get(`/api/v1/projects/${proj2Id}/work-items/${taskId}`);
    expect(crossProjRes.status).toBe(404);

    const moveRes = await devAgent
      .patch(`/api/v1/projects/${proj1Id}/work-items/${taskId}/move`)
      .send({ status: 'done', targetOrder: 0 });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.workItem.status).toBe('done');
    expect(moveRes.body.workItem.completedAt).toBeTruthy();

    const commentRes = await devAgent
      .post(`/api/v1/projects/${proj1Id}/work-items/${taskId}/comments`)
      .send({ body: 'Ready for release verification.' });
    expect(commentRes.status).toBe(201);

    const commentsList = await devAgent.get(
      `/api/v1/projects/${proj1Id}/work-items/${taskId}/comments`,
    );
    expect(commentsList.status).toBe(200);
    expect(commentsList.body.items).toHaveLength(1);

    const activityRes = await devAgent.get(`/api/v1/projects/${proj1Id}/activity`);
    expect(activityRes.status).toBe(200);
    expect(activityRes.body.items.length).toBeGreaterThanOrEqual(4);

    const analyticsRes = await devAgent.get(`/api/v1/projects/${proj1Id}/analytics`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.summary.totalTasks).toBe(2);
    expect(analyticsRes.body.summary.completedTasks).toBe(1);
    expect(analyticsRes.body.summary.overdueTasks).toBe(1);
    expect(analyticsRes.body.summary.bugCount).toBe(1);
    expect(analyticsRes.body.health.metrics.overdueItems).toBe(1);
    expect(analyticsRes.body.health.score).toBeLessThan(75);
  });
});
