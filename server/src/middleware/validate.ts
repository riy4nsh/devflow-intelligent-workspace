import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { AppError } from '../utils/appError.js';

export function validateBody<T extends ZodType>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || '_root';
        details[key] = details[key] ? [...details[key], issue.message] : [issue.message];
      }
      next(new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details));
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function validateQuery<T extends ZodType>(schema: T) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      const details: Record<string, string[]> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.') || '_root';
        details[key] = details[key] ? [...details[key], issue.message] : [issue.message];
      }
      next(new AppError(400, 'VALIDATION_ERROR', 'Query validation failed', details));
      return;
    }
    req.validatedQuery = parsed.data;
    next();
  };
}
