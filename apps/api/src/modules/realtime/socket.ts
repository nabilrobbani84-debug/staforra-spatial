import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { loadPrincipalContext, verifyAccessToken } from '../../middleware/auth.js';

export type RealtimeEventName =
  | 'employee.updated'
  | 'allocation.created'
  | 'allocation.updated'
  | 'allocation.deleted'
  | 'capacity.updated'
  | 'conflict.detected'
  | 'staffing.requested'
  | 'staffing.approved'
  | 'notification.created';

let ioInstance: SocketIOServer | null = null;

export function initRealtimeServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: env.corsOriginList.includes('*') ? true : env.corsOriginList,
      credentials: true,
    },
  });

  const workforceNs = io.of('/ws/workforce');

  workforceNs.use(async (socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');
      if (!token) {
        return next(new Error('Authentication token required for realtime channel'));
      }
      const decoded = verifyAccessToken(token);
      const principal = await loadPrincipalContext(decoded.sub);
      if (!principal) {
        return next(new Error('Invalid or inactive user session'));
      }
      socket.data.principal = principal;
      return next();
    } catch {
      return next(new Error('Invalid or expired realtime authentication token'));
    }
  });

  workforceNs.on('connection', (socket) => {
    const principal = socket.data.principal as {
      userId: string;
      roles: string[];
      departmentId: string | null;
    };

    void socket.join(`user:${principal.userId}`);
    void socket.join('org:global');
    if (principal.departmentId) {
      void socket.join(`dept:${principal.departmentId}`);
    }

    socket.on('subscribe:project', (payload: { projectId?: string }) => {
      if (payload?.projectId) {
        void socket.join(`project:${payload.projectId}`);
      }
    });

    logger.debug({ userId: principal.userId, socketId: socket.id }, 'Socket connected to /ws/workforce');
  });

  ioInstance = io;
  return io;
}

export function emitRealtimeEvent(
  event: RealtimeEventName,
  payload: Record<string, unknown>,
  options?: { userIds?: string[]; departmentId?: string | null; projectId?: string | null },
) {
  if (!ioInstance) return;
  const ns = ioInstance.of('/ws/workforce');
  if (options?.userIds && options.userIds.length > 0) {
    for (const uid of options.userIds) {
      ns.to(`user:${uid}`).emit(event, { ...payload, timestamp: new Date().toISOString() });
    }
    return;
  }
  ns.to('org:global').emit(event, { ...payload, timestamp: new Date().toISOString() });
}
