import type { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { sanitizeMongoTarget, scrubConnectionUri } from '../../config/database.js';
import {
  ROOT_ENV_PATH,
  getCorsOrigins,
  getEnv,
  isCookieSecure,
  resetEnvCache,
} from '../../config/env.js';
import { errorHandler, notFoundHandler } from '../../middleware/errorHandler.js';
import { originCheckMiddleware } from '../../middleware/originCheck.js';
import { requestIdMiddleware } from '../../middleware/requestId.js';
import { AppError, badRequest, conflict, forbidden, notFound, unauthorized } from '../../utils/appError.js';
import { clearAuthCookies, setAuthCookies } from '../../utils/cookies.js';
import { logger, redactValue } from '../../utils/logger.js';
import { escapeRegex, getRouteParam, parseObjectId } from '../../utils/objectId.js';

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.APP_URL = 'http://localhost:5000';
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/devflow_unit_test';
  process.env.MONGODB_DB_NAME = 'devflow_unit_test';
  process.env.JWT_ACCESS_SECRET = 'unit-test-access-secret-key-minimum-32-chars';
  process.env.JWT_REFRESH_SECRET = 'unit-test-refresh-secret-key-minimum-32-chars';
  process.env.ACCESS_TOKEN_TTL = '15m';
  process.env.REFRESH_TOKEN_TTL = '7d';
  process.env.CORS_ORIGIN = 'http://localhost:5173,http://127.0.0.1:5173';
  process.env.COOKIE_SECURE = 'false';
  process.env.COOKIE_SAME_SITE = 'lax';
  process.env.CLIENT_URL = 'http://localhost:5173';
  process.env.API_BASE_URL = 'http://localhost:5000/api/v1';
  process.env.LOG_LEVEL = 'silent';
  resetEnvCache();
});

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null as unknown,
    headers: {} as Record<string, string>,
    cookies: [] as Array<{ name: string; value?: string; options?: unknown }>,
    clearedCookies: [] as Array<{ name: string; options?: unknown }>,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
    setHeader(key: string, value: string) {
      this.headers[key] = value;
      return this;
    },
    cookie(name: string, value: string, options: unknown) {
      this.cookies.push({ name, value, options });
      return this;
    },
    clearCookie(name: string, options: unknown) {
      this.clearedCookies.push({ name, options });
      return this;
    },
  };
  return res;
}

describe('Environment and utility helpers', () => {
  it('resolves root .env, parses CORS allowlist, and validates production security constraints', () => {
    expect(path.basename(ROOT_ENV_PATH)).toBe('.env');
    expect(path.basename(path.dirname(ROOT_ENV_PATH))).not.toBe('server');
    expect(getCorsOrigins()).toEqual(['http://localhost:5173', 'http://127.0.0.1:5173']);
    expect(isCookieSecure()).toBe(false);
    expect(getEnv().PORT).toBeGreaterThan(0);

    // Atlas SRV URI se credentials scrub hone chahiye
    const atlasUri =
      'mongodb+srv://atlasUser:superSecret99@cluster0.sample.mongodb.net/?retryWrites=true&w=majority';
    expect(sanitizeMongoTarget(atlasUri, 'devflow_prod')).toEqual({
      scheme: 'mongodb+srv',
      host: 'cluster0.sample.mongodb.net',
      dbName: 'devflow_prod',
    });
    expect(scrubConnectionUri(`Connect failed for ${atlasUri} timeout`)).toBe(
      'Connect failed for [REDACTED_MONGODB_URI] timeout',
    );
  });

  it('rejects placeholder URIs, identical JWT secrets, and insecure production settings', () => {
    const snapshot = { ...process.env };
    try {
      process.env.MONGODB_URI = 'mongodb+srv://<username>:<password>@<cluster-host>/?retryWrites=true';
      resetEnvCache();
      expect(() => getEnv()).toThrow(/placeholder/i);

      Object.assign(process.env, snapshot);
      process.env.JWT_REFRESH_SECRET = process.env.JWT_ACCESS_SECRET;
      resetEnvCache();
      expect(() => getEnv()).toThrow(/distinct/i);

      Object.assign(process.env, snapshot);
      process.env.COOKIE_SAME_SITE = 'none';
      process.env.COOKIE_SECURE = 'false';
      resetEnvCache();
      expect(() => getEnv()).toThrow(/COOKIE_SECURE must be true/i);

      Object.assign(process.env, snapshot);
      process.env.NODE_ENV = 'production';
      process.env.COOKIE_SECURE = 'false';
      process.env.CORS_ORIGIN = 'http://localhost:5173';
      process.env.JWT_ACCESS_SECRET = 'replace-with-random-32-plus-char-access-token-secret';
      process.env.JWT_REFRESH_SECRET = 'replace-with-random-32-plus-char-refresh-token-secret';
      resetEnvCache();
      expect(() => getEnv()).toThrow(/COOKIE_SECURE must be true in production/i);

      process.env.NODE_ENV = 'production';
      process.env.APP_URL = 'https://api.devflow.app';
      process.env.CLIENT_URL = 'https://app.devflow.app';
      process.env.API_BASE_URL = 'https://api.devflow.app/api/v1';
      process.env.MONGODB_URI =
        'mongodb+srv://prodapp:Kx92pLmN7qWz@cluster0.example.mongodb.net/?retryWrites=true&w=majority';
      process.env.MONGODB_DB_NAME = 'devflow_prod';
      process.env.JWT_ACCESS_SECRET = 'f8a9c4e21b7d6034a9187f62c504d19e8b3a2c7f104e9d6b';
      process.env.JWT_REFRESH_SECRET = '41d0e8c92a5b7f631094e2c8a7b5d3f6901c8e4a2b7f5d13';
      process.env.COOKIE_SECURE = 'true';
      process.env.COOKIE_SAME_SITE = 'strict';
      process.env.CORS_ORIGIN = 'https://app.devflow.app';
      resetEnvCache();
      const prodEnv = getEnv();
      expect(prodEnv.NODE_ENV).toBe('production');
      expect(prodEnv.COOKIE_SECURE).toBe(true);
    } finally {
      Object.assign(process.env, snapshot);
      resetEnvCache();
    }
  });

  it('validates route params, ObjectIds, and escapes regex meta characters', () => {
    expect(getRouteParam('abc', 'id')).toBe('abc');
    expect(getRouteParam(['first', 'second'], 'id')).toBe('first');
    expect(() => getRouteParam(undefined, 'projectId')).toThrow(/Missing projectId/i);
    expect(() => parseObjectId('not-an-object-id', 'projectId')).toThrow(/Invalid projectId/i);
    expect(escapeRegex('a+b*(c)?')).toBe('a\\+b\\*\\(c\\)\\?');
  });

  it('redacts nested errors and deep objects safely in logger', () => {
    const deep = { a: { b: { c: { d: { e: { f: { g: 'hidden' } } } } } } };
    const result = redactValue({ err: new Error('Boom'), list: [{ secret: 'x' }], deep }) as Record<
      string,
      unknown
    >;
    expect(result.err).toEqual({ name: 'Error', message: 'Boom' });
    expect(result.list).toEqual([{ secret: '[REDACTED]' }]);

    const prevLevel = process.env.LOG_LEVEL;
    process.env.LOG_LEVEL = 'debug';
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    logger.debug('dbg', { token: '123' });
    logger.info('inf');
    logger.warn('wrn');
    logger.error('err');
    expect(logSpy).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(errSpy).toHaveBeenCalledTimes(1);
    logSpy.mockRestore();
    warnSpy.mockRestore();
    errSpy.mockRestore();
    process.env.LOG_LEVEL = prevLevel;
  });

  it('sets and clears HttpOnly auth cookies with scoped paths', () => {
    const res = createMockRes();
    setAuthCookies(res as unknown as Response, 'access-jwt', 'refresh-opaque');
    expect(res.cookies).toHaveLength(2);
    expect(res.cookies[0].name).toBe('devflow_access');
    expect(res.cookies[1].name).toBe('devflow_refresh');

    clearAuthCookies(res as unknown as Response);
    expect(res.clearedCookies).toHaveLength(2);
  });
});

describe('Security middleware and centralized error handler', () => {
  it('propagates valid X-Request-Id and replaces unsafe values with UUID', () => {
    const res1 = createMockRes();
    const req1 = { header: () => 'valid-req-id-1234' } as unknown as Request;
    const next1 = vi.fn();
    requestIdMiddleware(req1, res1 as unknown as Response, next1);
    expect(req1.requestId).toBe('valid-req-id-1234');
    expect(res1.headers['X-Request-Id']).toBe('valid-req-id-1234');

    const res2 = createMockRes();
    const req2 = { header: () => '<script>bad</script>' } as unknown as Request;
    const next2 = vi.fn();
    requestIdMiddleware(req2, res2 as unknown as Response, next2);
    expect(req2.requestId).not.toBe('<script>bad</script>');
    expect(next2).toHaveBeenCalledOnce();
  });

  it('enforces Origin allowlist on mutating methods while allowing safe reads', () => {
    const nextGet = vi.fn();
    originCheckMiddleware(
      { method: 'GET', header: () => 'https://other.example' } as unknown as Request,
      {} as Response,
      nextGet,
    );
    expect(nextGet).toHaveBeenCalledWith();

    const nextNoOrigin = vi.fn();
    originCheckMiddleware(
      { method: 'POST', header: () => undefined } as unknown as Request,
      {} as Response,
      nextNoOrigin,
    );
    expect(nextNoOrigin).toHaveBeenCalledWith();

    const nextAllowed = vi.fn();
    originCheckMiddleware(
      { method: 'PATCH', header: () => 'http://localhost:5173' } as unknown as Request,
      {} as Response,
      nextAllowed,
    );
    expect(nextAllowed).toHaveBeenCalledWith();

    const nextBlocked = vi.fn();
    originCheckMiddleware(
      { method: 'DELETE', header: () => 'https://evil.example' } as unknown as Request,
      {} as Response,
      nextBlocked,
    );
    expect(nextBlocked.mock.calls[0][0]).toBeInstanceOf(AppError);
    expect((nextBlocked.mock.calls[0][0] as AppError).statusCode).toBe(403);
  });

  it('formats AppError, duplicate key, invalid JSON, unknown error, and 404 responses', () => {
    const req = {
      method: 'POST',
      originalUrl: '/api/v1/unknown?secret=1',
      requestId: 'req-1',
    } as unknown as Request;
    const next = vi.fn() as NextFunction;

    const res404 = createMockRes();
    notFoundHandler(req, res404 as unknown as Response);
    expect(res404.statusCode).toBe(404);
    expect((res404.body as { error: { message: string } }).error.message).not.toContain('secret=1');

    const resApp = createMockRes();
    errorHandler(badRequest('Bad input', { name: ['Required'] }), req, resApp as unknown as Response, next);
    expect(resApp.statusCode).toBe(400);

    expect(unauthorized().statusCode).toBe(401);
    expect(forbidden().statusCode).toBe(403);
    expect(notFound().statusCode).toBe(404);
    expect(conflict('Dup').statusCode).toBe(409);

    const resDup = createMockRes();
    errorHandler({ code: 11000, keyPattern: { email: 1 } }, req, resDup as unknown as Response, next);
    expect(resDup.statusCode).toBe(409);

    const syntaxErr = Object.assign(new SyntaxError('Unexpected token'), { body: '{bad' });
    const resJson = createMockRes();
    errorHandler(syntaxErr, req, resJson as unknown as Response, next);
    expect(resJson.statusCode).toBe(400);

    const res500 = createMockRes();
    errorHandler(new Error('Internal DB detail'), req, res500 as unknown as Response, next);
    expect(res500.statusCode).toBe(500);
    expect(JSON.stringify(res500.body)).not.toContain('Internal DB detail');
  });
});
