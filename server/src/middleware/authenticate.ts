import type { NextFunction, Request, Response } from 'express';
import { UserModel } from '../models/User.js';
import { ACCESS_COOKIE_NAME } from '../utils/cookies.js';
import { forbidden, unauthorized } from '../utils/appError.js';
import { verifyAccessToken } from '../utils/tokens.js';

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw unauthorized('Authentication required');
    }

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw unauthorized('Invalid or expired access token');
    }

    const user = await UserModel.findById(payload.sub);
    if (!user) {
      throw unauthorized('User account no longer exists');
    }

    if (user.status !== 'active') {
      throw forbidden('Account is suspended');
    }

    if (payload.tv !== user.tokenVersion) {
      throw unauthorized('Session has been revoked');
    }

    req.auth = {
      userId: user._id.toString(),
      globalRole: user.globalRole,
      user,
    };

    next();
  } catch (err) {
    next(err);
  }
}
