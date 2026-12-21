import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  clearIntegrationDb,
  setupIntegrationDb,
  teardownIntegrationDb,
  type IntegrationContext,
} from './testHarness.js';

describe('Projects, Members, and RBAC Authorization Integration', () => {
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

  it('enforces project isolation (anti-IDOR), role permissions, and member management', async () => {
    const ownerAgent = request.agent(ctx.app);
    const viewerAgent = request.agent(ctx.app);
    const outsiderAgent = request.agent(ctx.app);

    await ownerAgent.post('/api/v1/auth/register').send({
      name: 'Owner One',
      email: 'owner@example.com',
      password: 'Password123',
    });
    await viewerAgent.post('/api/v1/auth/register').send({
      name: 'Viewer One',
      email: 'viewer@example.com',
      password: 'Password123',
    });
    await outsiderAgent.post('/api/v1/auth/register').send({
      name: 'Outsider One',
      email: 'outsider@example.com',
      password: 'Password123',
    });

    const createRes = await ownerAgent.post('/api/v1/projects').send({
      name: 'Alpha Platform',
      key: 'ALPHA',
      description: 'Core project',
    });
    expect(createRes.status).toBe(201);
    const projectId = createRes.body.project.id as string;

    // Non-member ko project read nahi milna chahiye (anti-IDOR)
    const outsiderGet = await outsiderAgent.get(`/api/v1/projects/${projectId}`);
    expect(outsiderGet.status).toBe(403);

    const addMemberRes = await ownerAgent
      .post(`/api/v1/projects/${projectId}/members`)
      .send({ email: 'viewer@example.com', role: 'viewer' });
    expect(addMemberRes.status).toBe(201);
    const viewerMemberId = addMemberRes.body.member.id as string;

    expect((await viewerAgent.get(`/api/v1/projects/${projectId}`)).status).toBe(200);
    expect(
      (
        await viewerAgent
          .patch(`/api/v1/projects/${projectId}`)
          .send({ name: 'Hijacked' })
      ).status,
    ).toBe(403);
    expect(
      (
        await viewerAgent
          .post(`/api/v1/projects/${projectId}/work-items`)
          .send({ title: 'Unauthorized task' })
      ).status,
    ).toBe(403);

    expect((await viewerAgent.get('/api/v1/users/lookup?search=owner')).status).toBe(403);
    const ownerLookup = await ownerAgent.get('/api/v1/users/lookup?search=viewer');
    expect(ownerLookup.status).toBe(200);
    expect(ownerLookup.body.items).toHaveLength(1);

    const itemRes = await ownerAgent
      .post(`/api/v1/projects/${projectId}/work-items`)
      .send({ title: 'Immutable archived task' });
    expect(itemRes.status).toBe(201);
    const workItemId = itemRes.body.workItem.id as string;

    const promoteRes = await ownerAgent
      .patch(`/api/v1/projects/${projectId}/members/${viewerMemberId}`)
      .send({ role: 'manager' });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.member.role).toBe('manager');

    expect(
      (
        await viewerAgent
          .patch(`/api/v1/projects/${projectId}`)
          .send({ description: 'Updated by manager' })
      ).status,
    ).toBe(200);

    expect((await viewerAgent.delete(`/api/v1/projects/${projectId}`)).status).toBe(403);

    expect((await ownerAgent.post(`/api/v1/projects/${projectId}/archive`)).status).toBe(200);
    expect(
      (await ownerAgent.delete(`/api/v1/projects/${projectId}/work-items/${workItemId}`)).status,
    ).toBe(400);
    const archivedList = await ownerAgent.get('/api/v1/projects?status=archived');
    expect(archivedList.body.items).toHaveLength(1);

    expect((await ownerAgent.post(`/api/v1/projects/${projectId}/restore`)).status).toBe(200);

    expect((await ownerAgent.delete(`/api/v1/projects/${projectId}`)).status).toBe(204);
    expect((await ownerAgent.get(`/api/v1/projects/${projectId}`)).status).toBe(404);
  });
});
