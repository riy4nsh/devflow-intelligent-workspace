import { beforeAll, describe, expect, it } from 'vitest';
import { resetEnvCache } from '../../config/env.js';
import { assertSafeSeedEnvironment } from '../../seed/seedDemo.js';
import { redactValue } from '../../utils/logger.js';
import {
  generateRefreshToken,
  hashOpaqueToken,
  parseDurationToMs,
  signAccessToken,
  verifyAccessToken,
} from '../../utils/tokens.js';

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.APP_URL = 'http://localhost:5000';
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/devflow_unit_test';
  process.env.MONGODB_DB_NAME = 'devflow_unit_test';
  process.env.JWT_ACCESS_SECRET = 'unit-test-access-secret-key-minimum-32-chars';
  process.env.JWT_REFRESH_SECRET = 'unit-test-refresh-secret-key-minimum-32-chars';
  process.env.ACCESS_TOKEN_TTL = '15m';
  process.env.REFRESH_TOKEN_TTL = '7d';
  process.env.COOKIE_SECURE = 'false';
  process.env.COOKIE_SAME_SITE = 'lax';
  process.env.CORS_ORIGIN = 'http://localhost:5173';
  process.env.CLIENT_URL = 'http://localhost:5173';
  process.env.API_BASE_URL = 'http://localhost:5000/api/v1';
  process.env.LOG_LEVEL = 'silent';
  resetEnvCache();
});

describe('Security utilities and token handling', () => {
  it('redacts sensitive fields recursively in structured logs', () => {
    const redacted = redactValue({
      userId: '123',
      password: 'SecretPassword1',
      nested: {
        refreshToken: 'opaque-token',
        authorization: 'Bearer abc',
        safeField: 'visible',
      },
    }) as Record<string, unknown>;

    expect(redacted.userId).toBe('123');
    expect(redacted.password).toBe('[REDACTED]');
    const nested = redacted.nested as Record<string, unknown>;
    expect(nested.refreshToken).toBe('[REDACTED]');
    expect(nested.authorization).toBe('[REDACTED]');
    expect(nested.safeField).toBe('visible');
  });

  it('signs and verifies short-lived JWT access tokens', () => {
    const token = signAccessToken({ sub: 'user-1', globalRole: 'user', tv: 0 });
    const decoded = verifyAccessToken(token);
    expect(decoded).toEqual({ sub: 'user-1', globalRole: 'user', tv: 0 });
  });

  it('produces deterministic HMAC hashes for opaque refresh tokens', () => {
    const token = generateRefreshToken();
    expect(token.length).toBeGreaterThan(32);
    expect(hashOpaqueToken(token)).toBe(hashOpaqueToken(token));
    expect(hashOpaqueToken(token)).not.toBe(token);
  });

  it('parses duration strings to milliseconds accurately', () => {
    expect(parseDurationToMs('15m')).toBe(15 * 60 * 1000);
    expect(parseDurationToMs('2h')).toBe(2 * 60 * 60 * 1000);
    expect(parseDurationToMs('7d')).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('refuses demo seed execution in production environments', () => {
    expect(() =>
      assertSafeSeedEnvironment('production', 'mongodb://localhost/devflow'),
    ).toThrow(/production/i);
    expect(() =>
      assertSafeSeedEnvironment('development', 'mongodb://localhost/devflow_production'),
    ).toThrow(/production/i);
  });
});
