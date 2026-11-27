import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, type AuthenticatedRequest } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get(
  '/',
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const unreadOnly = req.query.unreadOnly === 'true';
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 40)));

    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: {
          recipientUserId: req.principal.userId,
          ...(unreadOnly ? { readAt: null } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      prisma.notification.count({
        where: { recipientUserId: req.principal.userId, readAt: null },
      }),
    ]);

    return res.json({
      data: items.map((n) => ({
        id: n.id,
        type: n.type,
        severity: n.severity,
        title: n.title,
        message: n.message,
        entityType: n.entityType,
        entityId: n.entityId,
        actionUrl: n.actionUrl,
        read: Boolean(n.readAt),
        readAt: n.readAt,
        createdAt: n.createdAt,
      })),
      meta: { unreadCount, total: items.length, requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

notificationsRouter.patch(
  '/:id/read',
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    await prisma.notification.updateMany({
      where: { id, recipientUserId: req.principal.userId },
      data: { readAt: new Date() },
    });
    return res.json({
      data: { id, read: true },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

notificationsRouter.post(
  '/read-all',
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const result = await prisma.notification.updateMany({
      where: { recipientUserId: req.principal.userId, readAt: null },
      data: { readAt: new Date() },
    });
    return res.json({
      data: { markedRead: result.count },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

const notifPrefsSchema = z.object({
  staffingRequest: z.boolean().optional(),
  approvalStatus: z.boolean().optional(),
  capacityWarning: z.boolean().optional(),
  allocationConflict: z.boolean().optional(),
  projectChange: z.boolean().optional(),
  employeeChange: z.boolean().optional(),
  upcomingEndDate: z.boolean().optional(),
});

notificationsRouter.get(
  '/preferences',
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.principal.userId },
      select: { notificationPrefsJson: true },
    });
    return res.json({
      data: user?.notificationPrefsJson ?? {},
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

notificationsRouter.patch(
  '/preferences',
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const body = notifPrefsSchema.parse(req.body);
    const current = await prisma.user.findUnique({
      where: { id: req.principal.userId },
      select: { notificationPrefsJson: true },
    });
    const merged = { ...((current?.notificationPrefsJson as Record<string, unknown>) ?? {}), ...body };
    await prisma.user.update({
      where: { id: req.principal.userId },
      data: { notificationPrefsJson: merged },
    });
    return res.json({
      data: merged,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
