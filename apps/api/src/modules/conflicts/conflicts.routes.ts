import { Router } from 'express';
import { z } from 'zod';
import { recordActivityLog } from '../../lib/audit.js';
import { Errors } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import {
  parseDateUtc,
  recomputeEmployeeCapacityAndConflicts,
  startOfIsoWeekUtc,
  toIsoDate,
  validateProposedAllocation,
} from '../capacity/capacity.engine.js';
import { emitRealtimeEvent } from '../realtime/socket.js';

export const conflictsRouter = Router();

conflictsRouter.use(requireAuth);

conflictsRouter.get(
  '/',
  requirePermission('conflicts:read'),
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const severity = req.query.severity ? String(req.query.severity) : undefined;
    const conflictType = req.query.type ? String(req.query.type) : undefined;

    const conflicts = await prisma.resourceConflict.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(severity ? { severity: severity as never } : {}),
        ...(conflictType ? { conflictType: conflictType as never } : {}),
      },
      orderBy: [{ status: 'asc' }, { severity: 'desc' }, { detectedAt: 'desc' }],
      include: {
        employee: {
          include: { department: { select: { id: true, name: true, code: true } } },
        },
        project: { select: { id: true, code: true, name: true } },
        acknowledgedBy: { select: { id: true, fullName: true } },
      },
    });

    const assignmentIds = Array.from(new Set(conflicts.flatMap((c) => c.involvedAssignmentIds)));
    const assignments = assignmentIds.length
      ? await prisma.projectAssignment.findMany({
          where: { id: { in: assignmentIds } },
          include: { project: { select: { id: true, code: true, name: true } } },
        })
      : [];
    const assignMap = new Map(assignments.map((a) => [a.id, a]));

    const data = conflicts.map((c) => ({
      id: c.id,
      conflictType: c.conflictType,
      severity: c.severity,
      status: c.status,
      startDate: toIsoDate(c.startDate),
      endDate: toIsoDate(c.endDate),
      peakUtilizationPct: c.peakUtilizationPct ? Number(c.peakUtilizationPct) : null,
      explanation: c.explanation,
      recommendedAction: c.recommendedAction,
      resolutionNote: c.resolutionNote,
      detectedAt: c.detectedAt,
      resolvedAt: c.resolvedAt,
      acknowledgedBy: c.acknowledgedBy,
      employee: {
        id: c.employee.id,
        employeeCode: c.employee.employeeCode,
        fullName: c.employee.fullName,
        position: c.employee.position,
        departmentName: c.employee.department.name,
      },
      project: c.project,
      involvedAssignments: c.involvedAssignmentIds
        .map((aid) => assignMap.get(aid))
        .filter((a): a is NonNullable<typeof a> => Boolean(a))
        .map((a) => ({
          id: a.id,
          projectId: a.projectId,
          projectCode: a.project.code,
          projectName: a.project.name,
          roleOnProject: a.roleOnProject,
          allocationPct: a.allocationPct,
          startDate: toIsoDate(a.startDate),
          endDate: toIsoDate(a.endDate),
        })),
    }));

    const summary = {
      open: conflicts.filter((c) => c.status === 'OPEN').length,
      acknowledged: conflicts.filter((c) => c.status === 'ACKNOWLEDGED').length,
      resolved: conflicts.filter((c) => c.status === 'RESOLVED').length,
      critical: conflicts.filter((c) => c.status === 'OPEN' && c.severity === 'CRITICAL').length,
      high: conflicts.filter((c) => c.status === 'OPEN' && c.severity === 'HIGH').length,
    };

    return res.json({
      data,
      summary,
      meta: { total: data.length, requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

conflictsRouter.get(
  '/:id',
  requirePermission('conflicts:read'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const conflict = await prisma.resourceConflict.findUnique({
      where: { id },
      include: {
        employee: { include: { department: true, skills: { include: { skill: true } } } },
        project: true,
      },
    });
    if (!conflict) throw Errors.notFound('Conflict', id);

    const involvedAssignments = conflict.involvedAssignmentIds.length
      ? await prisma.projectAssignment.findMany({
          where: { id: { in: conflict.involvedAssignmentIds } },
          include: { project: true },
        })
      : [];

    // Find top available replacement candidates in same department or with matching skills
    const currentWeek = startOfIsoWeekUtc(new Date());
    const candidates = await prisma.employee.findMany({
      where: {
        id: { not: conflict.employeeId },
        deletedAt: null,
        employmentStatus: 'ACTIVE',
      },
      include: {
        department: { select: { name: true } },
        capacityRecords: { where: { weekStartDate: currentWeek }, take: 1 },
        skills: { include: { skill: true } },
      },
    });

    const empSkillIds = new Set(conflict.employee.skills.map((s) => s.skillId));
    const replacementCandidates = candidates
      .map((cand) => {
        const utilPct = Number(cand.capacityRecords[0]?.utilizationPct ?? 0);
        const sharedSkills = cand.skills
          .filter((s) => empSkillIds.has(s.skillId))
          .map((s) => `${s.skill.name} (L${s.proficiencyLevel})`);
        return {
          employeeId: cand.id,
          employeeCode: cand.employeeCode,
          fullName: cand.fullName,
          position: cand.position,
          departmentName: cand.department.name,
          currentUtilizationPct: utilPct,
          remainingCapacityPct: Math.max(0, Math.round(100 - utilPct)),
          sharedSkills,
        };
      })
      .filter((c) => c.remainingCapacityPct >= 30)
      .sort((a, b) => b.sharedSkills.length - a.sharedSkills.length || b.remainingCapacityPct - a.remainingCapacityPct)
      .slice(0, 6);

    return res.json({
      data: {
        ...conflict,
        startDate: toIsoDate(conflict.startDate),
        endDate: toIsoDate(conflict.endDate),
        peakUtilizationPct: conflict.peakUtilizationPct ? Number(conflict.peakUtilizationPct) : null,
        involvedAssignments: involvedAssignments.map((a) => ({
          id: a.id,
          projectCode: a.project.code,
          projectName: a.project.name,
          roleOnProject: a.roleOnProject,
          allocationPct: a.allocationPct,
          startDate: toIsoDate(a.startDate),
          endDate: toIsoDate(a.endDate),
        })),
        replacementCandidates,
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

conflictsRouter.post(
  '/validate',
  requirePermission('conflicts:read'),
  asyncHandler(async (req, res) => {
    const schema = z.object({
      employeeId: z.string().uuid(),
      projectId: z.string().uuid(),
      requirementId: z.string().uuid().nullable().optional(),
      allocationPct: z.coerce.number().int().min(5).max(100),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    });
    const body = schema.parse(req.body);
    const result = await validateProposedAllocation(prisma, {
      ...body,
      startDate: parseDateUtc(body.startDate),
      endDate: parseDateUtc(body.endDate),
    });
    return res.json({
      data: result,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

conflictsRouter.post(
  '/:id/acknowledge',
  requirePermission('conflicts:resolve'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const { note } = z.object({ note: z.string().trim().min(4).max(500) }).parse(req.body);

    const updated = await prisma.resourceConflict.update({
      where: { id },
      data: {
        status: 'ACKNOWLEDGED',
        acknowledgedByUserId: req.principal.userId,
        resolutionNote: note,
      },
    });

    await recordActivityLog(prisma, {
      principal: req.principal,
      action: 'CONFLICT_ACKNOWLEDGED',
      entityType: 'RESOURCE_CONFLICT',
      entityId: id,
      summary: `Acknowledged conflict ${updated.conflictType}: ${note}`,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return res.json({
      data: updated,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

const resolveConflictSchema = z.object({
  strategy: z.enum(['ADJUST_ALLOCATION', 'SWAP_EMPLOYEE', 'REMOVE_ASSIGNMENT', 'MARK_RESOLVED']),
  assignmentId: z.string().uuid().optional(),
  newAllocationPct: z.coerce.number().int().min(5).max(100).optional(),
  replacementEmployeeId: z.string().uuid().optional(),
  resolutionNote: z.string().trim().min(3).max(500),
});

conflictsRouter.post(
  '/:id/resolve',
  requirePermission('conflicts:resolve'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const body = resolveConflictSchema.parse(req.body);

    const conflict = await prisma.resourceConflict.findUnique({ where: { id } });
    if (!conflict) throw Errors.notFound('Conflict', id);

    const affectedEmployeeIds = new Set<string>([conflict.employeeId]);

    const result = await prisma.$transaction(async (tx) => {
      if (body.strategy === 'ADJUST_ALLOCATION') {
        const targetId = body.assignmentId ?? conflict.involvedAssignmentIds[0];
        if (!targetId || !body.newAllocationPct) {
          throw Errors.badRequest('assignmentId and newAllocationPct are required for ADJUST_ALLOCATION.');
        }
        const assign = await tx.projectAssignment.findUnique({
          where: { id: targetId },
          include: { employee: true },
        });
        if (!assign) throw Errors.notFound('Assignment', targetId);
        await tx.projectAssignment.update({
          where: { id: targetId },
          data: {
            allocationPct: body.newAllocationPct,
            allocatedHoursPerWeek: Number(
              ((Number(assign.employee.defaultWeeklyHours) * body.newAllocationPct) / 100).toFixed(2),
            ),
            version: { increment: 1 },
          },
        });
      } else if (body.strategy === 'SWAP_EMPLOYEE') {
        const targetId = body.assignmentId ?? conflict.involvedAssignmentIds[0];
        if (!targetId || !body.replacementEmployeeId) {
          throw Errors.badRequest('assignmentId and replacementEmployeeId are required for SWAP_EMPLOYEE.');
        }
        const replacement = await tx.employee.findUnique({ where: { id: body.replacementEmployeeId } });
        if (!replacement) throw Errors.notFound('Replacement Employee', body.replacementEmployeeId);
        const assign = await tx.projectAssignment.findUnique({ where: { id: targetId } });
        if (!assign) throw Errors.notFound('Assignment', targetId);

        await tx.projectAssignment.update({
          where: { id: targetId },
          data: {
            employeeId: replacement.id,
            allocatedHoursPerWeek: Number(
              ((Number(replacement.defaultWeeklyHours) * assign.allocationPct) / 100).toFixed(2),
            ),
            version: { increment: 1 },
          },
        });
        affectedEmployeeIds.add(replacement.id);
      } else if (body.strategy === 'REMOVE_ASSIGNMENT') {
        const targetId = body.assignmentId ?? conflict.involvedAssignmentIds[0];
        if (!targetId) throw Errors.badRequest('assignmentId is required for REMOVE_ASSIGNMENT.');
        await tx.projectAssignment.delete({ where: { id: targetId } });
      }

      const resolved = await tx.resourceConflict.update({
        where: { id },
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
          resolutionNote: body.resolutionNote,
          acknowledgedByUserId: req.principal.userId,
        },
      });

      for (const empId of affectedEmployeeIds) {
        await recomputeEmployeeCapacityAndConflicts(tx, empId);
      }

      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'CONFLICT_RESOLVED',
        entityType: 'RESOURCE_CONFLICT',
        entityId: id,
        summary: `Resolved ${conflict.conflictType} using ${body.strategy}: ${body.resolutionNote}`,
        ipAddress: req.ip,
        requestId: req.requestId,
      });

      return resolved;
    });

    for (const empId of affectedEmployeeIds) {
      emitRealtimeEvent('capacity.updated', { employeeId: empId });
    }
    emitRealtimeEvent('allocation.updated', { conflictId: id });

    return res.json({
      data: result,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
