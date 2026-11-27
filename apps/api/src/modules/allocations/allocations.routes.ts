import { Router } from 'express';
import { z } from 'zod';
import { dispatchNotification, getManagerUserIds, recordActivityLog } from '../../lib/audit.js';
import { Errors } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import {
  parseDateUtc,
  recomputeEmployeeCapacityAndConflicts,
  toIsoDate,
  validateProposedAllocation,
} from '../capacity/capacity.engine.js';
import { emitRealtimeEvent } from '../realtime/socket.js';

export const allocationsRouter = Router();

allocationsRouter.use(requireAuth);

const allocationInputSchema = z.object({
  employeeId: z.string().uuid(),
  projectId: z.string().uuid(),
  requirementId: z.string().uuid().nullable().optional(),
  roleOnProject: z.string().trim().min(2).max(120),
  allocationPct: z.coerce.number().int().min(5).max(100),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  overrideAuthorized: z.boolean().optional().default(false),
  overrideReason: z.string().max(400).nullable().optional(),
  notes: z.string().max(500).optional(),
});

const updateAllocationSchema = z.object({
  roleOnProject: z.string().trim().min(2).max(120).optional(),
  allocationPct: z.coerce.number().int().min(5).max(100).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  status: z.enum(['PROPOSED', 'ACTIVE', 'COMPLETED', 'CANCELLED']).optional(),
  overrideAuthorized: z.boolean().optional(),
  overrideReason: z.string().max(400).nullable().optional(),
  notes: z.string().max(500).optional(),
});

allocationsRouter.get(
  '/',
  requirePermission('allocations:read'),
  asyncHandler(async (req, res) => {
    const employeeId = req.query.employeeId ? String(req.query.employeeId) : undefined;
    const projectId = req.query.projectId ? String(req.query.projectId) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;

    const items = await prisma.projectAssignment.findMany({
      where: {
        ...(employeeId ? { employeeId } : {}),
        ...(projectId ? { projectId } : {}),
        ...(status ? { status: status as never } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        employee: { include: { department: { select: { id: true, name: true, code: true } } } },
        project: { select: { id: true, code: true, name: true, accentColor: true, status: true } },
        requirement: { include: { skill: true } },
      },
    });

    return res.json({
      data: items.map((a) => ({
        id: a.id,
        employeeId: a.employeeId,
        employeeName: a.employee.fullName,
        employeeCode: a.employee.employeeCode,
        departmentName: a.employee.department.name,
        projectId: a.projectId,
        projectCode: a.project.code,
        projectName: a.project.name,
        projectColor: a.project.accentColor,
        requirementId: a.requirementId,
        roleOnProject: a.roleOnProject,
        allocationPct: a.allocationPct,
        allocatedHoursPerWeek: Number(a.allocatedHoursPerWeek),
        startDate: toIsoDate(a.startDate),
        endDate: toIsoDate(a.endDate),
        status: a.status,
        overrideAuthorized: a.overrideAuthorized,
        overrideReason: a.overrideReason,
        notes: a.notes,
        version: a.version,
        createdAt: a.createdAt,
      })),
      meta: { total: items.length, requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

/**
 * 6-Point Pre-Assignment Dry-Run Validation & Simulation
 */
allocationsRouter.post(
  '/validate',
  requirePermission('allocations:read'),
  asyncHandler(async (req, res) => {
    const body = allocationInputSchema
      .extend({ excludeAssignmentId: z.string().uuid().optional() })
      .parse(req.body);
    const startDate = parseDateUtc(body.startDate);
    const endDate = parseDateUtc(body.endDate);
    if (endDate < startDate) {
      throw Errors.badRequest('End date must be on or after start date.');
    }

    const validation = await validateProposedAllocation(prisma, {
      employeeId: body.employeeId,
      projectId: body.projectId,
      requirementId: body.requirementId,
      allocationPct: body.allocationPct,
      startDate,
      endDate,
      excludeAssignmentId: body.excludeAssignmentId,
      overrideAuthorized: body.overrideAuthorized,
      overrideReason: body.overrideReason,
    });

    return res.json({
      data: validation,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

allocationsRouter.post(
  '/',
  requirePermission('allocations:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const body = allocationInputSchema.parse(req.body);
    const startDate = parseDateUtc(body.startDate);
    const endDate = parseDateUtc(body.endDate);
    if (endDate < startDate) {
      throw Errors.badRequest('End date must be on or after start date.');
    }

    // Explicit authorization required if overriding over-allocation!
    if (
      body.overrideAuthorized &&
      !req.principal.roles.includes('SUPER_ADMIN') &&
      !req.principal.permissions.includes('allocations:override')
    ) {
      throw Errors.forbidden('Your role is not authorized to approve over-allocation overrides.');
    }

    const created = await prisma.$transaction(async (tx) => {
      // Transactional re-validation to prevent race conditions!
      const validation = await validateProposedAllocation(tx, {
        employeeId: body.employeeId,
        projectId: body.projectId,
        requirementId: body.requirementId,
        allocationPct: body.allocationPct,
        startDate,
        endDate,
        overrideAuthorized: body.overrideAuthorized,
        overrideReason: body.overrideReason,
      });

      if (!validation.valid) {
        throw Errors.unprocessable(
          validation.requiresOverride && validation.canProceedWithOverride
            ? 'Assignment exceeds available capacity. Explicit over-allocation authorization & justification are required.'
            : 'Pre-assignment validation failed.',
          validation.checks
            .filter((c) => !c.passed)
            .map((c) => ({ field: c.check, message: c.message })),
          { validation },
        );
      }

      const emp = await tx.employee.findUnique({ where: { id: body.employeeId } });
      if (!emp) throw Errors.notFound('Employee', body.employeeId);
      const hoursPerWeek = Number(((Number(emp.defaultWeeklyHours) * body.allocationPct) / 100).toFixed(2));

      const assignment = await tx.projectAssignment.create({
        data: {
          employeeId: body.employeeId,
          projectId: body.projectId,
          requirementId: body.requirementId ?? null,
          roleOnProject: body.roleOnProject,
          allocationPct: body.allocationPct,
          allocatedHoursPerWeek: hoursPerWeek,
          startDate,
          endDate,
          status: 'ACTIVE',
          overrideAuthorized: body.overrideAuthorized,
          overrideReason: body.overrideReason ?? null,
          notes: body.notes ?? null,
          createdByUserId: req.principal.userId,
        },
        include: {
          employee: true,
          project: true,
        },
      });

      const capStats = await recomputeEmployeeCapacityAndConflicts(tx, body.employeeId);

      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'ALLOCATION_CREATED',
        entityType: 'PROJECT_ASSIGNMENT',
        entityId: assignment.id,
        summary: `Allocated ${assignment.employee.fullName} (${assignment.allocationPct}%) to ${assignment.project.code}`,
        afterState: {
          id: assignment.id,
          employeeId: assignment.employeeId,
          projectId: assignment.projectId,
          allocationPct: assignment.allocationPct,
          overrideAuthorized: assignment.overrideAuthorized,
        },
        ipAddress: req.ip,
        requestId: req.requestId,
      });

      if (capStats.openConflicts > 0) {
        const managers = await getManagerUserIds(tx);
        await dispatchNotification(tx, {
          recipientUserIds: managers,
          type: 'ALLOCATION_CONFLICT',
          severity: 'WARNING',
          title: `Allocation Conflict Detected: ${assignment.employee.fullName}`,
          message: `Assignment on ${assignment.project.code} (${assignment.allocationPct}%) triggered ${capStats.openConflicts} active conflict(s).`,
          entityType: 'PROJECT_ASSIGNMENT',
          entityId: assignment.id,
          actionUrl: '/conflicts',
        });
      }

      return { assignment, capStats };
    });

    emitRealtimeEvent('allocation.created', {
      allocationId: created.assignment.id,
      employeeId: created.assignment.employeeId,
      projectId: created.assignment.projectId,
    });
    emitRealtimeEvent('capacity.updated', { employeeId: created.assignment.employeeId });
    if (created.capStats.openConflicts > 0) {
      emitRealtimeEvent('conflict.detected', { employeeId: created.assignment.employeeId });
    }

    return res.status(201).json({
      data: created.assignment,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

allocationsRouter.patch(
  '/:id',
  requirePermission('allocations:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const body = updateAllocationSchema.parse(req.body);
    const existing = await prisma.projectAssignment.findUnique({
      where: { id },
      include: { employee: true, project: true },
    });
    if (!existing) throw Errors.notFound('Allocation', id);

    const nextPct = body.allocationPct ?? existing.allocationPct;
    const nextStart = body.startDate ? parseDateUtc(body.startDate) : existing.startDate;
    const nextEnd = body.endDate ? parseDateUtc(body.endDate) : existing.endDate;
    const nextStatus = body.status ?? existing.status;

    if (nextEnd < nextStart) {
      throw Errors.badRequest('End date must be on or after start date.');
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (nextStatus === 'ACTIVE') {
        const validation = await validateProposedAllocation(tx, {
          employeeId: existing.employeeId,
          projectId: existing.projectId,
          requirementId: existing.requirementId,
          allocationPct: nextPct,
          startDate: nextStart,
          endDate: nextEnd,
          excludeAssignmentId: existing.id,
          overrideAuthorized: body.overrideAuthorized ?? existing.overrideAuthorized,
          overrideReason: body.overrideReason ?? existing.overrideReason,
        });

        if (!validation.valid) {
          throw Errors.unprocessable(
            'Updated allocation violates capacity or conflict policy.',
            validation.checks
              .filter((c) => !c.passed)
              .map((c) => ({ field: c.check, message: c.message })),
            { validation },
          );
        }
      }

      const hoursPerWeek = Number(
        ((Number(existing.employee.defaultWeeklyHours) * nextPct) / 100).toFixed(2),
      );

      const record = await tx.projectAssignment.update({
        where: { id },
        data: {
          roleOnProject: body.roleOnProject ?? existing.roleOnProject,
          allocationPct: nextPct,
          allocatedHoursPerWeek: hoursPerWeek,
          startDate: nextStart,
          endDate: nextEnd,
          status: nextStatus,
          overrideAuthorized: body.overrideAuthorized ?? existing.overrideAuthorized,
          overrideReason: body.overrideReason !== undefined ? body.overrideReason : existing.overrideReason,
          notes: body.notes !== undefined ? body.notes : existing.notes,
          version: { increment: 1 },
        },
        include: { employee: true, project: true },
      });

      await recomputeEmployeeCapacityAndConflicts(tx, existing.employeeId);

      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'ALLOCATION_UPDATED',
        entityType: 'PROJECT_ASSIGNMENT',
        entityId: id,
        summary: `Updated ${existing.employee.fullName} allocation on ${existing.project.code} to ${nextPct}% (${nextStatus})`,
        beforeState: { allocationPct: existing.allocationPct, status: existing.status },
        afterState: { allocationPct: record.allocationPct, status: record.status },
        ipAddress: req.ip,
        requestId: req.requestId,
      });

      return record;
    });

    emitRealtimeEvent('allocation.updated', {
      allocationId: updated.id,
      employeeId: updated.employeeId,
      projectId: updated.projectId,
    });
    emitRealtimeEvent('capacity.updated', { employeeId: updated.employeeId });

    return res.json({
      data: updated,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

allocationsRouter.delete(
  '/:id',
  requirePermission('allocations:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const existing = await prisma.projectAssignment.findUnique({
      where: { id },
      include: { employee: true, project: true },
    });
    if (!existing) throw Errors.notFound('Allocation', id);

    await prisma.$transaction(async (tx) => {
      await tx.projectAssignment.delete({ where: { id } });
      await recomputeEmployeeCapacityAndConflicts(tx, existing.employeeId);
      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'ALLOCATION_DELETED',
        entityType: 'PROJECT_ASSIGNMENT',
        entityId: id,
        summary: `Removed ${existing.employee.fullName} (${existing.allocationPct}%) from ${existing.project.code}`,
        beforeState: { allocationPct: existing.allocationPct, projectCode: existing.project.code },
        ipAddress: req.ip,
        requestId: req.requestId,
      });
    });

    emitRealtimeEvent('allocation.deleted', {
      allocationId: id,
      employeeId: existing.employeeId,
      projectId: existing.projectId,
    });
    emitRealtimeEvent('capacity.updated', { employeeId: existing.employeeId });

    return res.json({
      data: { deleted: true, id },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
