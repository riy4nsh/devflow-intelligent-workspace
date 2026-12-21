import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import type { GlobalRole } from '@devflow/shared';
import { getEnv } from '../config/env.js';

export interface AccessTokenPayload {
  sub: string;
  globalRole: GlobalRole;
  tv: number;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const env = getEnv();
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions['expiresIn'],
    issuer: 'devflow',
    audience: 'devflow-api',
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const env = getEnv();
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'devflow',
    audience: 'devflow-api',
  }) as jwt.JwtPayload;

  if (
    !decoded.sub ||
    (decoded.globalRole !== 'admin' && decoded.globalRole !== 'user') ||
    typeof decoded.tv !== 'number'
  ) {
    throw new Error('Invalid access token payload');
  }

  return {
    sub: String(decoded.sub),
    globalRole: decoded.globalRole,
    tv: decoded.tv,
  };
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export function generateTokenFamily(): string {
  return crypto.randomUUID();
}

export function hashOpaqueToken(token: string): string {
  const env = getEnv();
  return crypto.createHmac('sha256', env.JWT_REFRESH_SECRET).update(token).digest('hex');
}

export function parseDurationToMs(ttl: string): number {
  const match = /^(\d+)([smhd])$/.exec(ttl.trim());
  if (!match) {
    return 15 * 60 * 1000;
  }
  const amount = Number(match[1]);
  const unit = match[2];
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
}
