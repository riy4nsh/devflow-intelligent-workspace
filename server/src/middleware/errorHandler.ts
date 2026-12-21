import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/appError.js';
import { logger } from '../utils/logger.js';

interface MongoDuplicateError {
  code?: number;
  keyPattern?: Record<string, unknown>;
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl.split('?')[0]} not found`,
      requestId: req.requestId,
    },
  });
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        requestId: req.requestId,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  const mongoErr = err as MongoDuplicateError;
  if (mongoErr && mongoErr.code === 11000) {
    const field = mongoErr.keyPattern ? Object.keys(mongoErr.keyPattern).join(', ') : 'field';
    res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: `A record with that ${field} already exists`,
        requestId: req.requestId,
      },
    });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON payload',
        requestId: req.requestId,
      },
    });
    return;
  }

  logger.error('Unhandled server error', {
    requestId: req.requestId,
    error: err instanceof Error ? err.message : 'Unknown error',
  });

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      requestId: req.requestId,
    },
  });
}
