import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const incoming = req.header('x-request-id');
  const id = incoming && incoming.trim().length > 0 ? incoming.trim().slice(0, 64) : `req_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  req.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}
