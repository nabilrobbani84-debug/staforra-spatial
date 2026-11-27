import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  const requestId = req.requestId ?? 'unknown';

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      type: `https://staffora.spatial/errors/${err.code.toLowerCase()}`,
      title: err.code,
      status: err.statusCode,
      code: err.code,
      detail: err.message,
      instance: req.originalUrl,
      requestId,
      ...(err.errors ? { errors: err.errors } : {}),
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof ZodError) {
    const fieldErrors = err.errors.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    return res.status(400).json({
      type: 'https://staffora.spatial/errors/validation_error',
      title: 'Validation Error',
      status: 400,
      code: 'VALIDATION_ERROR',
      detail: 'One or more request parameters failed validation.',
      instance: req.originalUrl,
      requestId,
      errors: fieldErrors,
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = Array.isArray(err.meta?.target) ? (err.meta.target as string[]).join(', ') : 'unique field';
      return res.status(409).json({
        type: 'https://staffora.spatial/errors/unique_constraint',
        title: 'Duplicate Record',
        status: 409,
        code: 'DUPLICATE_RECORD',
        detail: `A record with the same ${target} already exists.`,
        instance: req.originalUrl,
        requestId,
      });
    }
    if (err.code === 'P2003') {
      return res.status(409).json({
        type: 'https://staffora.spatial/errors/foreign_key',
        title: 'Referential Constraint Violation',
        status: 409,
        code: 'REFERENTIAL_CONSTRAINT',
        detail: 'Operation blocked because dependent records reference this entity.',
        instance: req.originalUrl,
        requestId,
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        type: 'https://staffora.spatial/errors/not_found',
        title: 'Not Found',
        status: 404,
        code: 'NOT_FOUND',
        detail: 'The requested record does not exist.',
        instance: req.originalUrl,
        requestId,
      });
    }
  }

  logger.error({ err, requestId, url: req.originalUrl }, 'Unhandled server error');
  return res.status(500).json({
    type: 'https://staffora.spatial/errors/internal_error',
    title: 'Internal Server Error',
    status: 500,
    code: 'INTERNAL_ERROR',
    detail: 'An unexpected error occurred while processing your request.',
    instance: req.originalUrl,
    requestId,
  });
}

export function asyncHandler<T extends Request = Request>(
  fn: (req: T, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req as T, res, next)).catch(next);
  };
}
