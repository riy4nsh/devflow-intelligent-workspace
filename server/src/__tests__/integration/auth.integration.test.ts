import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RefreshSessionModel } from '../../models/RefreshSession.js';
import { UserModel } from '../../models/User.js';
import {
  clearIntegrationDb,
  setupIntegrationDb,
  teardownIntegrationDb,
  type IntegrationContext,
} from './testHarness.js';

describe('Authentication & Session Security Integration', () => {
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

  it('registers, restores session via HttpOnly cookies, and never leaks secrets', async () => {
    const agent = request.agent(ctx.app);

    const registerRes = await agent.post('/api/v1/auth/register').send({
      name: 'Kavita Joshi',
      email: 'kavita@devflow.app',
      password: 'Password123',
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.user.email).toBe('kavita@devflow.app');
    expect(registerRes.body.user.passwordHash).toBeUndefined();
    expect(registerRes.body.accessToken).toBeUndefined();
    expect(registerRes.body.refreshToken).toBeUndefined();

    const setCookies = registerRes.headers['set-cookie'] as unknown as string[];
    expect(setCookies.some((c) => c.includes('devflow_access=') && c.includes('HttpOnly'))).toBe(
      true,
    );
    expect(setCookies.some((c) => c.includes('devflow_refresh=') && c.includes('HttpOnly'))).toBe(
      true,
    );

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('kavita@devflow.app');

    const dupRes = await agent.post('/api/v1/auth/register').send({
      name: 'Kavita Clone',
      email: 'kavita@devflow.app',
      password: 'Password123',
    });
    expect(dupRes.status).toBe(409);
  });

  it('rotates refresh tokens and revokes the entire token family on reuse detection', async () => {
    const registerRes = await request(ctx.app).post('/api/v1/auth/register').send({
      name: 'Arjun Mehta',
      email: 'arjun@devflow.app',
      password: 'Password123',
    });
    expect(registerRes.status).toBe(201);

    const initialCookies = registerRes.headers['set-cookie'] as unknown as string[];
    const initialRefreshCookie = initialCookies.find((c) => c.startsWith('devflow_refresh='))!;

    const rotatedRes = await request(ctx.app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [initialRefreshCookie]);
    expect(rotatedRes.status).toBe(200);

    const rotatedCookies = rotatedRes.headers['set-cookie'] as unknown as string[];
    const secondRefreshCookie = rotatedCookies.find((c) => c.startsWith('devflow_refresh='))!;
    expect(secondRefreshCookie).not.toBe(initialRefreshCookie);

    // Purana rotated refresh token replay karne par poori token family revoke honi chahiye
    const replayRes = await request(ctx.app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [initialRefreshCookie]);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.message).toMatch(/reuse/i);

    const afterReuseRes = await request(ctx.app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', [secondRefreshCookie]);
    expect(afterReuseRes.status).toBe(401);

    const activeSessions = await RefreshSessionModel.countDocuments({ revokedAt: null });
    expect(activeSessions).toBe(0);
  });

  it('supports logout-all and blocks suspended users', async () => {
    const agent1 = request.agent(ctx.app);
    const agent2 = request.agent(ctx.app);

    await agent1.post('/api/v1/auth/register').send({
      name: 'Neha Kapoor',
      email: 'neha@devflow.app',
      password: 'Password123',
    });

    await agent2.post('/api/v1/auth/login').send({
      email: 'neha@devflow.app',
      password: 'Password123',
    });

    const logoutAllRes = await agent1.post('/api/v1/auth/logout-all');
    expect(logoutAllRes.status).toBe(200);

    // logout-all ke baad doosre device ka unexpired access token bhi turant reject hona chahiye
    const meAgent2 = await agent2.get('/api/v1/auth/me');
    expect(meAgent2.status).toBe(401);

    const refreshAgent2 = await agent2.post('/api/v1/auth/refresh');
    expect(refreshAgent2.status).toBe(401);

    await UserModel.updateOne({ email: 'neha@devflow.app' }, { $set: { status: 'suspended' } });
    const suspendedLogin = await request(ctx.app).post('/api/v1/auth/login').send({
      email: 'neha@devflow.app',
      password: 'Password123',
    });
    expect(suspendedLogin.status).toBe(403);
  });

  it('rejects cross-origin state-changing requests from disallowed origins', async () => {
    const agent = request.agent(ctx.app);
    await agent.post('/api/v1/auth/register').send({
      name: 'Origin Guard',
      email: 'origin@example.com',
      password: 'Password123',
    });

    const csrfRes = await agent
      .post('/api/v1/projects')
      .set('Origin', 'https://evil.example')
      .send({ name: 'Malicious', key: 'EVIL' });

    expect(csrfRes.status).toBe(403);
    expect(csrfRes.body.error.code).toBe('FORBIDDEN');
  });
});
