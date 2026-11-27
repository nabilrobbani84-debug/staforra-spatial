import type { NotificationSeverity, NotificationType, Prisma, PrismaClient } from '@prisma/client';
import type { PrincipalContext } from '../middleware/auth.js';
import { emitRealtimeEvent } from '../modules/realtime/socket.js';

type DbClient = PrismaClient | Prisma.TransactionClient;

export async function recordActivityLog(
  db: DbClient,
  input: {
    principal?: PrincipalContext | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    summary: string;
    beforeState?: unknown;
    afterState?: unknown;
    metadata?: Record<string, unknown>;
    ipAddress?: string | null;
    requestId: string;
  },
) {
  return db.activityLog.create({
    data: {
      actorUserId: input.principal?.userId ?? null,
      actorEmail: input.principal?.email ?? null,
      actorRole: input.principal?.roles[0] ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      beforeState: input.beforeState !== undefined ? (input.beforeState as Prisma.InputJsonValue) : undefined,
      afterState: input.afterState !== undefined ? (input.afterState as Prisma.InputJsonValue) : undefined,
      metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      ipAddress: input.ipAddress ?? null,
      requestId: input.requestId,
    },
  });
}

export async function dispatchNotification(
  db: DbClient,
  input: {
    recipientUserIds: string[];
    type: NotificationType;
    severity?: NotificationSeverity;
    title: string;
    message: string;
    entityType?: string;
    entityId?: string;
    actionUrl?: string;
  },
) {
  const uniqueIds = Array.from(new Set(input.recipientUserIds)).filter(Boolean);
  if (uniqueIds.length === 0) return [];

  const created = await Promise.all(
    uniqueIds.map((recipientUserId) =>
      db.notification.create({
        data: {
          recipientUserId,
          type: input.type,
          severity: input.severity ?? 'INFO',
          title: input.title,
          message: input.message,
          entityType: input.entityType ?? null,
          entityId: input.entityId ?? null,
          actionUrl: input.actionUrl ?? null,
        },
      }),
    ),
  );

  for (const notif of created) {
    emitRealtimeEvent(
      'notification.created',
      { notification: notif },
      { userIds: [notif.recipientUserId] },
    );
  }

  return created;
}

export async function getManagerUserIds(db: DbClient): Promise<string[]> {
  const rows = await db.userRole.findMany({
    where: {
      role: {
        code: { in: ['SUPER_ADMIN', 'RESOURCE_MANAGER', 'DEPARTMENT_MANAGER'] },
      },
    },
    select: { userId: true },
  });
  return Array.from(new Set(rows.map((r) => r.userId)));
}
