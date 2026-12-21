import type { NextFunction, Request, Response } from 'express';
import { REFRESH_COOKIE_NAME, clearAuthCookies, setAuthCookies } from '../../utils/cookies.js';
import { serializeUser } from '../../utils/serializers.js';
import {
  loginUser,
  registerUser,
  revokeAllUserSessions,
  revokeSingleSession,
  rotateRefreshSession,
} from './authService.js';

function getClientMeta(req: Request) {
  return {
    userAgent: req.get('user-agent') || '',
    ipAddress: req.ip || '',
  };
}

export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await registerUser(req.body, getClientMeta(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(201).json({ user: result.user });
  } catch (err) {
    next(err);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await loginUser(req.body, getClientMeta(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(200).json({ user: result.user });
  } catch (err) {
    next(err);
  }
}

export async function refreshController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    const result = await rotateRefreshSession(rawRefreshToken, getClientMeta(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);
    res.status(200).json({ user: result.user });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
}

export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await revokeSingleSession(rawRefreshToken);
    clearAuthCookies(res);
    res.status(200).json({ message: 'Signed out successfully' });
  } catch (err) {
    next(err);
  }
}

export async function logoutAllController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (req.auth) {
      await revokeAllUserSessions(req.auth.userId);
    }
    clearAuthCookies(res);
    res.status(200).json({ message: 'Signed out from all sessions' });
  } catch (err) {
    next(err);
  }
}

export function meController(req: Request, res: Response): void {
  res.status(200).json({ user: serializeUser(req.auth!.user) });
}
