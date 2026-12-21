import type { NextFunction, Request, Response } from 'express';
import { isAllowedOrigin } from '../config/env.js';
import { forbidden } from '../utils/appError.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function originCheckMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (!MUTATING_METHODS.has(req.method)) {
    next();
    return;
  }

  const origin = req.header('origin');
  if (!origin) {
    next();
    return;
  }

  const host = req.get('host');
  const sameOrigin = host ? origin === `${req.protocol}://${host}` : false;

  if (!sameOrigin && !isAllowedOrigin(origin)) {
    next(forbidden('Cross-origin state-changing request rejected'));
    return;
  }

  next();
}
