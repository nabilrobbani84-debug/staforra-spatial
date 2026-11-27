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

export const staffingRouter = Router();

staffingRouter.use(requireAuth);

const createRequestSchema = z.object({
  projectId: z.string().uuid(),
  requirementId: z.string().uuid().nullable().optional(),
  proposedEmployeeId: z.string().uuid(),
  roleOnProject: z.string().trim().min(2).max(120),
  requiredSkillId: z.string().uuid().nullable().optional(),
  minProficiency: z.coerce.number().int().min(1).max(5).nullable().optional(),
  requestedAllocationPct: z.coerce.number().int().min(5).max(100),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  justification: z.string().trim().min(5).max(1000),
  asDraft: z.boolean().optional().default(false),
});

staffingRouter.get(
  '/',
  requirePermission('staffing:read'),
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const projectId = req.query.projectId ? String(req.query.projectId) : undefined;

    const requests = await prisma.staffingRequest.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(projectId ? { projectId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        project: { select: { id: true, code: true, name: true, accentColor: true } },
        proposedEmployee: {
          include: { department: { select: { id: true, name: true, code: true } } },
        },
        requestedBy: { select: { id: true, fullName: true, email: true } },
        requiredSkill: { select: { id: true, name: true } },
        approvals: {
          include: { reviewer: { select: { id: true, fullName: true, email: true } } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    const data = requests.map((r) => ({
      id: r.id,
      requestCode: r.requestCode,
      status: r.status,
      project: r.project,
      proposedEmployee: {
        id: r.proposedEmployee.id,
        employeeCode: r.proposedEmployee.employeeCode,
        fullName: r.proposedEmployee.fullName,
        position: r.proposedEmployee.position,
        departmentName: r.proposedEmployee.department.name,
      },
      requestedBy: r.requestedBy,
      roleOnProject: r.roleOnProject,
      requiredSkill: r.requiredSkill,
      minProficiency: r.minProficiency,
      requestedAllocationPct: r.requestedAllocationPct,
      startDate: toIsoDate(r.startDate),
      endDate: toIsoDate(r.endDate),
      justification: r.justification,
      projectedUtilizationPct: r.projectedUtilizationPct ? Number(r.projectedUtilizationPct) : null,
      validationSummary: r.validationSummaryJson,
      approvals: r.approvals,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));

    return res.json({
      data,
      meta: { total: data.length, requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

staffingRouter.post(
  '/',
  requirePermission('staffing:create'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const body = createRequestSchema.parse(req.body);
    const startDate = parseDateUtc(body.startDate);
    const endDate = parseDateUtc(body.endDate);
    if (endDate < startDate) {
      throw Errors.badRequest('End date must be on or after start date.');
    }

    // Run backend 6-point resource validation before persisting
    const validation = await validateProposedAllocation(prisma, {
      employeeId: body.proposedEmployeeId,
      projectId: body.projectId,
      requirementId: body.requirementId,
      allocationPct: body.requestedAllocationPct,
      startDate,
      endDate,
    });

    const count = await prisma.staffingRequest.count();
    const requestCode = `REQ-2026-${String(count + 1).padStart(4, '0')}`;

    const created = await prisma.$transaction(async (tx) => {
      const sr = await tx.staffingRequest.create({
        data: {
          requestCode,
          projectId: body.projectId,
          requirementId: body.requirementId ?? null,
          proposedEmployeeId: body.proposedEmployeeId,
          requestedByUserId: req.principal.userId,
          roleOnProject: body.roleOnProject,
          requiredSkillId: body.requiredSkillId ?? null,
          minProficiency: body.minProficiency ?? null,
          requestedAllocationPct: body.requestedAllocationPct,
          startDate,
          endDate,
          justification: body.justification,
          status: body.asDraft ? 'DRAFT' : 'PENDING',
          projectedUtilizationPct: validation.projectedPeakUtilizationPct,
          validationSummaryJson: {
            valid: validation.valid,
            requiresOverride: validation.requiresOverride,
            peakUtilizationPct: validation.projectedPeakUtilizationPct,
            checks: validation.checks,
            conflicts: validation.conflicts,
          } as never,
          approvals: {
            create: {
              stepOrder: 1,
              reviewerRoleCode: req.principal.roles[0] ?? 'PROJECT_MANAGER',
              reviewerUserId: req.principal.userId,
              action: 'SUBMITTED',
              comment: body.asDraft ? 'Saved as draft.' : 'Submitted for resource review.',
            },
          },
        },
        include: {
          project: true,
          proposedEmployee: true,
          approvals: true,
        },
      });

      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'STAFFING_REQUEST_CREATED',
        entityType: 'STAFFING_REQUEST',
        entityId: sr.id,
        summary: `Created staffing request ${sr.requestCode} for ${sr.proposedEmployee.fullName} (${sr.requestedAllocationPct}%) on ${sr.project.code}`,
        afterState: { requestCode: sr.requestCode, status: sr.status, projectedUtilizationPct: validation.projectedPeakUtilizationPct },
        ipAddress: req.ip,
        requestId: req.requestId,
      });

      if (!body.asDraft) {
        const managers = await getManagerUserIds(tx);
        await dispatchNotification(tx, {
          recipientUserIds: managers,
          type: 'STAFFING_REQUEST',
          severity: validation.valid ? 'INFO' : 'WARNING',
          title: `New Staffing Request ${sr.requestCode}`,
          message: `${req.principal.fullName} requested ${sr.proposedEmployee.fullName} (${sr.requestedAllocationPct}%) for ${sr.project.code}.`,
          entityType: 'STAFFING_REQUEST',
          entityId: sr.id,
          actionUrl: '/staffing',
        });
      }

      return sr;
    });

    emitRealtimeEvent('staffing.requested', { requestId: created.id, requestCode: created.requestCode });

    return res.status(201).json({
      data: created,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

staffingRouter.post(
  '/:id/review',
  requirePermission('staffing:review'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const { comment } = z.object({ comment: z.string().trim().max(500).optional() }).parse(req.body);
    const existing = await prisma.staffingRequest.findUnique({ where: { id } });
    if (!existing) throw Errors.notFound('StaffingRequest', id);
    if (!['DRAFT', 'PENDING'].includes(existing.status)) {
      throw Errors.conflict(`Cannot mark request as Under Review from status ${existing.status}.`);
    }

    const updated = await prisma.staffingRequest.update({
      where: { id },
      data: {
        status: 'UNDER_REVIEW',
        version: { increment: 1 },
        approvals: {
          create: {
            stepOrder: 2,
            reviewerRoleCode: req.principal.roles[0] ?? 'RESOURCE_MANAGER',
            reviewerUserId: req.principal.userId,
            action: 'REVIEWED',
            comment: comment ?? 'Resource Manager review initiated.',
          },
        },
      },
      include: { approvals: true },
    });

    return res.json({
      data: updated,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

staffingRouter.post(
  '/:id/approve',
  requirePermission('staffing:approve'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const body = z
      .object({
        comment: z.string().trim().max(500).optional(),
        overrideAuthorized: z.boolean().optional().default(false),
      })
      .parse(req.body ?? {});

    const existing = await prisma.staffingRequest.findUnique({
      where: { id },
      include: { proposedEmployee: true, project: true },
    });
    if (!existing) throw Errors.notFound('StaffingRequest', id);
    if (!['PENDING', 'UNDER_REVIEW'].includes(existing.status)) {
      throw Errors.conflict(`Cannot approve staffing request in status ${existing.status}.`);
    }

    const result = await prisma.$transaction(async (tx) => {
      // Re-validate capacity & conflicts inside transaction before creating assignment!
      const validation = await validateProposedAllocation(tx, {
        employeeId: existing.proposedEmployeeId,
        projectId: existing.projectId,
        requirementId: existing.requirementId,
        allocationPct: existing.requestedAllocationPct,
        startDate: existing.startDate,
        endDate: existing.endDate,
        overrideAuthorized: body.overrideAuthorized,
        overrideReason: body.overrideAuthorized ? body.comment ?? 'Approved via Staffing Request override' : null,
      });

      if (!validation.valid) {
        throw Errors.unprocessable(
          'Cannot approve staffing request: capacity or conflict policy check failed. Authorize override or reject.',
          validation.checks.filter((c) => !c.passed).map((c) => ({ field: c.check, message: c.message })),
          { validation },
        );
      }

      const hoursPerWeek = Number(
        ((Number(existing.proposedEmployee.defaultWeeklyHours) * existing.requestedAllocationPct) / 100).toFixed(2),
      );

      const assignment = await tx.projectAssignment.create({
        data: {
          employeeId: existing.proposedEmployeeId,
          projectId: existing.projectId,
          requirementId: existing.requirementId,
          staffingRequestId: existing.id,
          roleOnProject: existing.roleOnProject,
          allocationPct: existing.requestedAllocationPct,
          allocatedHoursPerWeek: hoursPerWeek,
          startDate: existing.startDate,
          endDate: existing.endDate,
          status: 'ACTIVE',
          overrideAuthorized: body.overrideAuthorized,
          overrideReason: body.overrideAuthorized ? body.comment ?? 'Staffing approval override' : null,
          createdByUserId: req.principal.userId,
        },
      });

      const updatedRequest = await tx.staffingRequest.update({
        where: { id },
        data: {
          status: 'APPROVED',
          version: { increment: 1 },
          approvals: {
            create: {
              stepOrder: 3,
              reviewerRoleCode: req.principal.roles[0] ?? 'RESOURCE_MANAGER',
              reviewerUserId: req.principal.userId,
              action: 'APPROVED',
              comment: body.comment ?? 'Approved and allocation created transactionally.',
            },
          },
        },
        include: { approvals: true },
      });

      await recomputeEmployeeCapacityAndConflicts(tx, existing.proposedEmployeeId);

      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'STAFFING_REQUEST_APPROVED',
        entityType: 'STAFFING_REQUEST',
        entityId: id,
        summary: `Approved ${existing.requestCode}: allocated ${existing.proposedEmployee.fullName} (${existing.requestedAllocationPct}%) to ${existing.project.code}`,
        afterState: { status: 'APPROVED', assignmentId: assignment.id },
        ipAddress: req.ip,
        requestId: req.requestId,
      });

      await dispatchNotification(tx, {
        recipientUserIds: [existing.requestedByUserId],
        type: 'APPROVAL_STATUS',
        severity: 'SUCCESS',
        title: `Staffing Request ${existing.requestCode} Approved`,
        message: `${existing.proposedEmployee.fullName} has been allocated (${existing.requestedAllocationPct}%) to ${existing.project.code}.`,
        entityType: 'STAFFING_REQUEST',
        entityId: id,
        actionUrl: '/staffing',
      });

      return { request: updatedRequest, assignment };
    });

    emitRealtimeEvent('staffing.approved', {
      requestId: id,
      assignmentId: result.assignment.id,
      employeeId: existing.proposedEmployeeId,
    });
    emitRealtimeEvent('allocation.created', {
      allocationId: result.assignment.id,
      employeeId: existing.proposedEmployeeId,
      projectId: existing.projectId,
    });
    emitRealtimeEvent('capacity.updated', { employeeId: existing.proposedEmployeeId });

    return res.json({
      data: result,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

staffingRouter.post(
  '/:id/reject',
  requirePermission('staffing:approve'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const { comment } = z
      .object({ comment: z.string().trim().min(4, 'Rejection reason is required').max(500) })
      .parse(req.body);

    const existing = await prisma.staffingRequest.findUnique({
      where: { id },
      include: { proposedEmployee: true, project: true },
    });
    if (!existing) throw Errors.notFound('StaffingRequest', id);
    if (!['PENDING', 'UNDER_REVIEW'].includes(existing.status)) {
      throw Errors.conflict(`Cannot reject staffing request in status ${existing.status}.`);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const sr = await tx.staffingRequest.update({
        where: { id },
        data: {
          status: 'REJECTED',
          version: { increment: 1 },
          approvals: {
            create: {
              stepOrder: 3,
              reviewerRoleCode: req.principal.roles[0] ?? 'RESOURCE_MANAGER',
              reviewerUserId: req.principal.userId,
              action: 'REJECTED',
              comment,
            },
          },
        },
        include: { approvals: true },
      });

      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'STAFFING_REQUEST_REJECTED',
        entityType: 'STAFFING_REQUEST',
        entityId: id,
        summary: `Rejected ${existing.requestCode}: ${comment}`,
        ipAddress: req.ip,
        requestId: req.requestId,
      });

      await dispatchNotification(tx, {
        recipientUserIds: [existing.requestedByUserId],
        type: 'APPROVAL_STATUS',
        severity: 'WARNING',
        title: `Staffing Request ${existing.requestCode} Rejected`,
        message: `Rejected for ${existing.proposedEmployee.fullName} on ${existing.project.code}: ${comment}`,
        entityType: 'STAFFING_REQUEST',
        entityId: id,
        actionUrl: '/staffing',
      });

      return sr;
    });

    return res.json({
      data: updated,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

staffingRouter.post(
  '/:id/cancel',
  requirePermission('staffing:create'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const existing = await prisma.staffingRequest.findUnique({ where: { id } });
    if (!existing) throw Errors.notFound('StaffingRequest', id);
    if (
      existing.requestedByUserId !== req.principal.userId &&
      !req.principal.roles.includes('SUPER_ADMIN')
    ) {
      throw Errors.forbidden('Only the requester or Super Admin can cancel this staffing request.');
    }
    if (!['DRAFT', 'PENDING', 'UNDER_REVIEW'].includes(existing.status)) {
      throw Errors.conflict(`Cannot cancel staffing request in status ${existing.status}.`);
    }

    const updated = await prisma.staffingRequest.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        approvals: {
          create: {
            stepOrder: 4,
            reviewerRoleCode: req.principal.roles[0] ?? 'PROJECT_MANAGER',
            reviewerUserId: req.principal.userId,
            action: 'CANCELLED',
            comment: 'Cancelled by requester.',
          },
        },
      },
    });

    return res.json({
      data: updated,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
