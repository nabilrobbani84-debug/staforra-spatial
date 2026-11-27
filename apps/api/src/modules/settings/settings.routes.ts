import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { recordActivityLog } from '../../lib/audit.js';
import { Errors } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import {
  requireAuth,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { recomputeEmployeeCapacityAndConflicts } from '../capacity/capacity.engine.js';

export const settingsRouter = Router();

settingsRouter.use(requireAuth);

settingsRouter.get(
  '/organization',
  requirePermission('settings:read'),
  asyncHandler(async (req, res) => {
    const settings = await prisma.organizationSettings.findUnique({ where: { id: 1 } });
    return res.json({
      data: settings
        ? { ...settings, defaultWeeklyHours: Number(settings.defaultWeeklyHours) }
        : null,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

const orgSettingsSchema = z.object({
  orgName: z.string().trim().min(2).max(160).optional(),
  availableMaxPct: z.coerce.number().int().min(10).max(60).optional(),
  sufficientMaxPct: z.coerce.number().int().min(40).max(85).optional(),
  allocatedMaxPct: z.coerce.number().int().min(60).max(95).optional(),
  nearingCapacityMaxPct: z.coerce.number().int().min(80).max(110).optional(),
  hardCeilingPct: z.coerce.number().int().min(100).max(160).optional(),
  allowOverAllocationWithPolicy: z.boolean().optional(),
  defaultWeeklyHours: z.coerce.number().min(20).max(60).optional(),
  approvalSlaHours: z.coerce.number().int().min(4).max(168).optional(),
});

settingsRouter.patch(
  '/organization',
  requirePermission('settings:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const body = orgSettingsSchema.parse(req.body);
    const current = await prisma.organizationSettings.findUnique({ where: { id: 1 } });
    const nextAvail = body.availableMaxPct ?? current?.availableMaxPct ?? 40;
    const nextSuff = body.sufficientMaxPct ?? current?.sufficientMaxPct ?? 75;
    const nextAlloc = body.allocatedMaxPct ?? current?.allocatedMaxPct ?? 90;
    const nextNear = body.nearingCapacityMaxPct ?? current?.nearingCapacityMaxPct ?? 100;
    const nextHard = body.hardCeilingPct ?? current?.hardCeilingPct ?? 120;

    if (!(nextAvail < nextSuff && nextSuff < nextAlloc && nextAlloc <= nextNear && nextNear <= nextHard)) {
      throw Errors.badRequest(
        'Threshold ordering must satisfy: available < sufficient < allocated <= nearingCapacity <= hardCeiling.',
      );
    }

    const updated = await prisma.organizationSettings.update({
      where: { id: 1 },
      data: {
        ...body,
        updatedByUserId: req.principal.userId,
      },
    });

    const employees = await prisma.employee.findMany({ where: { deletedAt: null }, select: { id: true } });
    for (const e of employees) {
      await recomputeEmployeeCapacityAndConflicts(prisma, e.id);
    }

    await recordActivityLog(prisma, {
      principal: req.principal,
      action: 'ORG_SETTINGS_UPDATED',
      entityType: 'ORGANIZATION_SETTINGS',
      entityId: '1',
      summary: `Updated organization settings (${updated.orgName})`,
      afterState: body,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return res.json({
      data: { ...updated, defaultWeeklyHours: Number(updated.defaultWeeklyHours) },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

settingsRouter.get(
  '/roles',
  requirePermission('settings:read'),
  asyncHandler(async (req, res) => {
    const roles = await prisma.role.findMany({
      include: {
        rolePermissions: { include: { permission: true } },
        _count: { select: { userRoles: true } },
      },
      orderBy: { name: 'asc' },
    });

    return res.json({
      data: roles.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        description: r.description,
        isSystem: r.isSystem,
        userCount: r._count.userRoles,
        permissions: r.rolePermissions.map((rp) => rp.permission.code).sort(),
      })),
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

settingsRouter.get(
  '/users',
  requirePermission('users:manage'),
  asyncHandler(async (req, res) => {
    const users = await prisma.user.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'asc' },
      include: {
        userRoles: { include: { role: true, scopeDepartment: true } },
        employee: { select: { id: true, employeeCode: true, position: true } },
      },
    });

    return res.json({
      data: users.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        status: u.status,
        lastLoginAt: u.lastLoginAt,
        roles: u.userRoles.map((ur) => ({
          roleId: ur.roleId,
          code: ur.role.code,
          name: ur.role.name,
          scopeDepartment: ur.scopeDepartment?.name ?? null,
        })),
        employee: u.employee,
      })),
      meta: { total: users.length, requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

const createUserSchema = z.object({
  email: z.string().email().transform((v) => v.trim().toLowerCase()),
  fullName: z.string().trim().min(2).max(160),
  password: z.string().min(8),
  roleCode: z.enum([
    'SUPER_ADMIN',
    'HR_ADMIN',
    'RESOURCE_MANAGER',
    'PROJECT_MANAGER',
    'DEPARTMENT_MANAGER',
    'EMPLOYEE',
  ]),
});

settingsRouter.post(
  '/users',
  requirePermission('users:manage'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const body = createUserSchema.parse(req.body);
    const role = await prisma.role.findUnique({ where: { code: body.roleCode } });
    if (!role) throw Errors.badRequest(`Role ${body.roleCode} not found`);

    const passwordHash = await bcrypt.hash(body.password, 10);
    const created = await prisma.user.create({
      data: {
        email: body.email,
        fullName: body.fullName,
        passwordHash,
        status: 'ACTIVE',
        userRoles: { create: { roleId: role.id } },
      },
      include: { userRoles: { include: { role: true } } },
    });

    await recordActivityLog(prisma, {
      principal: req.principal,
      action: 'USER_CREATED',
      entityType: 'USER',
      entityId: created.id,
      summary: `Created user ${created.email} with role ${body.roleCode}`,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return res.status(201).json({
      data: {
        id: created.id,
        email: created.email,
        fullName: created.fullName,
        status: created.status,
        roles: created.userRoles.map((ur) => ur.role.code),
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

settingsRouter.patch(
  '/users/:id/role',
  requirePermission('users:manage'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const userId = String(req.params.id);
    const { roleCode, status } = z
      .object({
        roleCode: z
          .enum([
            'SUPER_ADMIN',
            'HR_ADMIN',
            'RESOURCE_MANAGER',
            'PROJECT_MANAGER',
            'DEPARTMENT_MANAGER',
            'EMPLOYEE',
          ])
          .optional(),
        status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']).optional(),
      })
      .parse(req.body);

    await prisma.$transaction(async (tx) => {
      if (status) {
        await tx.user.update({ where: { id: userId }, data: { status } });
      }
      if (roleCode) {
        const role = await tx.role.findUnique({ where: { code: roleCode } });
        if (!role) throw Errors.badRequest('Invalid role code');
        await tx.userRole.deleteMany({ where: { userId } });
        await tx.userRole.create({ data: { userId, roleId: role.id } });
      }
      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'USER_ACCESS_UPDATED',
        entityType: 'USER',
        entityId: userId,
        summary: `Updated user access (${roleCode ?? 'unchanged role'}, ${status ?? 'unchanged status'})`,
        ipAddress: req.ip,
        requestId: req.requestId,
      });
    });

    return res.json({
      data: { updated: true, userId },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

settingsRouter.get(
  '/activity-logs',
  requirePermission('audit:read'),
  asyncHandler(async (req, res) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50)));
    const action = req.query.action ? String(req.query.action) : undefined;
    const logs = await prisma.activityLog.findMany({
      where: action ? { action: { contains: action, mode: 'insensitive' } } : undefined,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return res.json({
      data: logs,
      meta: { total: logs.length, requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

settingsRouter.patch(
  '/preferences',
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const prefs = z.record(z.unknown()).parse(req.body);
    const current = await prisma.user.findUnique({
      where: { id: req.principal.userId },
      select: { preferencesJson: true },
    });
    const merged = { ...((current?.preferencesJson as Record<string, unknown>) ?? {}), ...prefs };
    await prisma.user.update({
      where: { id: req.principal.userId },
      data: { preferencesJson: merged as never },
    });
    return res.json({
      data: merged,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
