import { Router } from 'express';
import { z } from 'zod';
import { recordActivityLog } from '../../lib/audit.js';
import { Errors } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { startOfIsoWeekUtc } from '../capacity/capacity.engine.js';

export const departmentsRouter = Router();

departmentsRouter.use(requireAuth);

const createDeptSchema = z.object({
  code: z.string().trim().min(2).max(32).transform((s) => s.toUpperCase()),
  name: z.string().trim().min(2).max(120),
  description: z.string().max(500).optional(),
  leadDisplayName: z.string().trim().max(120).optional().default('Unassigned'),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#43D9FF'),
});

const updateDeptSchema = createDeptSchema.partial();

const createTeamSchema = z.object({
  code: z.string().trim().min(2).max(32).transform((s) => s.toUpperCase()),
  name: z.string().trim().min(2).max(120),
  focusArea: z.string().trim().min(2).max(160),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#8B7CFF'),
});

departmentsRouter.get(
  '/',
  requirePermission('departments:read'),
  asyncHandler(async (req, res) => {
    const currentWeek = startOfIsoWeekUtc(new Date());
    const departments = await prisma.department.findMany({
      where: { deletedAt: null },
      orderBy: [{ sectorIndex: 'asc' }, { name: 'asc' }],
      include: {
        teams: { where: { deletedAt: null }, orderBy: { name: 'asc' } },
        employees: {
          where: { deletedAt: null },
          include: {
            capacityRecords: {
              where: { weekStartDate: currentWeek },
              take: 1,
            },
            conflicts: { where: { status: 'OPEN' } },
          },
        },
        projects: { where: { deletedAt: null, status: { in: ['ACTIVE', 'PLANNING'] } } },
      },
    });

    const data = departments.map((dept) => {
      const headcount = dept.employees.length;
      let totalNet = 0;
      let totalAllocated = 0;
      let overallocatedCount = 0;
      let openConflicts = 0;

      for (const e of dept.employees) {
        const cap = e.capacityRecords[0];
        if (cap) {
          totalNet += Number(cap.netAvailableHours);
          totalAllocated += Number(cap.allocatedHours);
          if (cap.statusBand === 'OVERALLOCATED') overallocatedCount++;
        } else {
          totalNet += Number(e.defaultWeeklyHours);
        }
        openConflicts += e.conflicts.length;
      }

      const avgUtilizationPct =
        totalNet > 0 ? Number(((totalAllocated / totalNet) * 100).toFixed(1)) : 0;

      return {
        id: dept.id,
        code: dept.code,
        name: dept.name,
        description: dept.description,
        leadDisplayName: dept.leadDisplayName,
        accentColor: dept.accentColor,
        sectorIndex: dept.sectorIndex,
        status: dept.status,
        teams: dept.teams,
        metrics: {
          headcount,
          activeProjects: dept.projects.length,
          totalNetCapacityHours: Number(totalNet.toFixed(1)),
          totalAllocatedHours: Number(totalAllocated.toFixed(1)),
          remainingCapacityHours: Number(Math.max(0, totalNet - totalAllocated).toFixed(1)),
          avgUtilizationPct,
          overallocatedCount,
          openConflicts,
        },
      };
    });

    return res.json({
      data,
      meta: { total: data.length, requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

departmentsRouter.post(
  '/',
  requirePermission('departments:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const body = createDeptSchema.parse(req.body);
    const count = await prisma.department.count({ where: { deletedAt: null } });
    const dept = await prisma.department.create({
      data: {
        ...body,
        sectorIndex: count,
        teams: {
          create: {
            code: `${body.code}-CORE`,
            name: `${body.name} Core Team`,
            focusArea: body.description ?? 'Core Delivery',
            accentColor: body.accentColor,
          },
        },
      },
      include: { teams: true },
    });

    await recordActivityLog(prisma, {
      principal: req.principal,
      action: 'DEPARTMENT_CREATED',
      entityType: 'DEPARTMENT',
      entityId: dept.id,
      summary: `Created department ${dept.name} (${dept.code})`,
      afterState: dept,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return res.status(201).json({
      data: dept,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

departmentsRouter.patch(
  '/:id',
  requirePermission('departments:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const body = updateDeptSchema.parse(req.body);
    const before = await prisma.department.findUnique({ where: { id } });
    if (!before || before.deletedAt) throw Errors.notFound('Department', id);

    const updated = await prisma.department.update({
      where: { id },
      data: body,
      include: { teams: { where: { deletedAt: null } } },
    });

    await recordActivityLog(prisma, {
      principal: req.principal,
      action: 'DEPARTMENT_UPDATED',
      entityType: 'DEPARTMENT',
      entityId: id,
      summary: `Updated department ${updated.name}`,
      beforeState: before,
      afterState: updated,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return res.json({
      data: updated,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

departmentsRouter.delete(
  '/:id',
  requirePermission('departments:delete'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const dept = await prisma.department.findUnique({
      where: { id },
      include: {
        employees: { where: { deletedAt: null } },
        projects: { where: { deletedAt: null, status: { in: ['ACTIVE', 'PLANNING'] } } },
      },
    });
    if (!dept || dept.deletedAt) throw Errors.notFound('Department', id);
    if (dept.employees.length > 0 || dept.projects.length > 0) {
      throw Errors.conflict('Cannot archive a department with active employees or active projects.');
    }

    await prisma.department.update({
      where: { id },
      data: { status: 'ARCHIVED', deletedAt: new Date() },
    });

    await recordActivityLog(prisma, {
      principal: req.principal,
      action: 'DEPARTMENT_ARCHIVED',
      entityType: 'DEPARTMENT',
      entityId: id,
      summary: `Archived department ${dept.name}`,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return res.json({
      data: { archived: true, id },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

departmentsRouter.post(
  '/:id/teams',
  requirePermission('departments:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const departmentId = String(req.params.id);
    const body = createTeamSchema.parse(req.body);
    const dept = await prisma.department.findUnique({ where: { id: departmentId } });
    if (!dept || dept.deletedAt) throw Errors.notFound('Department', departmentId);

    const team = await prisma.team.create({
      data: { ...body, departmentId },
    });

    return res.status(201).json({
      data: team,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
