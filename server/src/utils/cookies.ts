import type { Response } from 'express';
import { getEnv, isCookieSecure } from '../config/env.js';
import { parseDurationToMs } from './tokens.js';

export const ACCESS_COOKIE_NAME = 'devflow_access';
export const REFRESH_COOKIE_NAME = 'devflow_refresh';

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const env = getEnv();
  const secure = isCookieSecure();
  const sameSite = env.COOKIE_SAME_SITE;

  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
    maxAge: parseDurationToMs(env.ACCESS_TOKEN_TTL),
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure,
    sameSite,
    path: '/api/v1/auth',
    maxAge: parseDurationToMs(env.REFRESH_TOKEN_TTL),
  });
}

export function clearAuthCookies(res: Response): void {
  const env = getEnv();
  const secure = isCookieSecure();
  const sameSite = env.COOKIE_SAME_SITE;

  res.clearCookie(ACCESS_COOKIE_NAME, {
    httpOnly: true,
    secure,
    sameSite,
    path: '/',
  });

  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure,
    sameSite,
    path: '/api/v1/auth',
  });
}
