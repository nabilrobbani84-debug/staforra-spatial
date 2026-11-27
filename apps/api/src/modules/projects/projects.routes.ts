import { Router } from 'express';
import { z } from 'zod';
import { recordActivityLog } from '../../lib/audit.js';
import { Errors } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { parseDateUtc, startOfIsoWeekUtc, toIsoDate } from '../capacity/capacity.engine.js';

export const projectsRouter = Router();

projectsRouter.use(requireAuth);

const createProjectSchema = z.object({
  code: z.string().trim().min(2).max(32).transform((s) => s.toUpperCase()),
  name: z.string().trim().min(2).max(160),
  description: z.string().max(1000).optional(),
  clientName: z.string().trim().max(120).optional(),
  departmentId: z.string().uuid(),
  projectManagerId: z.string().uuid().nullable().optional(),
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED', 'CANCELLED']).default('PLANNING'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).default('MEDIUM'),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#8B7CFF'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  budgetHours: z.coerce.number().min(0).optional(),
  requirements: z
    .array(
      z.object({
        skillId: z.string().uuid(),
        roleLabel: z.string().trim().min(2).max(120),
        minProficiency: z.coerce.number().int().min(1).max(5),
        requiredHeadcount: z.coerce.number().int().min(1).max(20).default(1),
        requestedAllocationPct: z.coerce.number().int().min(5).max(100),
        startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        isMandatory: z.boolean().default(true),
      }),
    )
    .optional(),
});

const updateProjectSchema = createProjectSchema.omit({ requirements: true }).partial();

const createRequirementSchema = z.object({
  skillId: z.string().uuid(),
  roleLabel: z.string().trim().min(2).max(120),
  minProficiency: z.coerce.number().int().min(1).max(5),
  requiredHeadcount: z.coerce.number().int().min(1).max(20).default(1),
  requestedAllocationPct: z.coerce.number().int().min(5).max(100),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isMandatory: z.boolean().default(true),
});

projectsRouter.get(
  '/',
  requirePermission('projects:read'),
  asyncHandler(async (req, res) => {
    const status = req.query.status ? String(req.query.status) : undefined;
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
    const search = req.query.search ? String(req.query.search).trim() : undefined;

    const projects = await prisma.project.findMany({
      where: {
        deletedAt: null,
        ...(status ? { status: status as never } : {}),
        ...(departmentId ? { departmentId } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { code: { contains: search, mode: 'insensitive' } },
                { clientName: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: [{ priority: 'desc' }, { startDate: 'asc' }],
      include: {
        department: { select: { id: true, code: true, name: true, accentColor: true } },
        projectManager: { select: { id: true, fullName: true, employeeCode: true } },
        requirements: { include: { skill: true, assignments: { where: { status: 'ACTIVE' } } } },
        assignments: {
          where: { status: 'ACTIVE' },
          include: { employee: { select: { id: true, fullName: true, employeeCode: true, position: true } } },
        },
        conflicts: { where: { status: 'OPEN' } },
        staffingRequests: { where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } } },
      },
    });

    const data = projects.map((p) => {
      const requiredSlots = p.requirements.reduce((acc, r) => acc + r.requiredHeadcount, 0);
      const assignedCount = p.assignments.length;
      const readinessPct =
        requiredSlots > 0 ? Math.min(100, Math.round((assignedCount / requiredSlots) * 100)) : 100;
      const allocatedHoursPerWeek = Number(
        p.assignments.reduce((acc, a) => acc + Number(a.allocatedHoursPerWeek), 0).toFixed(1),
      );

      return {
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description,
        clientName: p.clientName,
        department: p.department,
        projectManager: p.projectManager,
        status: p.status,
        priority: p.priority,
        accentColor: p.accentColor,
        startDate: toIsoDate(p.startDate),
        endDate: toIsoDate(p.endDate),
        budgetHours: p.budgetHours ? Number(p.budgetHours) : null,
        requiredSlots,
        assignedCount,
        readinessPct,
        allocatedHoursPerWeek,
        openConflictsCount: p.conflicts.length,
        pendingRequestsCount: p.staffingRequests.length,
        requirements: p.requirements.map((r) => ({
          id: r.id,
          skillId: r.skillId,
          skillName: r.skill.name,
          skillCategory: r.skill.category,
          roleLabel: r.roleLabel,
          minProficiency: r.minProficiency,
          requiredHeadcount: r.requiredHeadcount,
          fulfilledCount: r.assignments.length,
          requestedAllocationPct: r.requestedAllocationPct,
          startDate: toIsoDate(r.startDate),
          endDate: toIsoDate(r.endDate),
          isMandatory: r.isMandatory,
        })),
        assignments: p.assignments.map((a) => ({
          id: a.id,
          employeeId: a.employeeId,
          employeeName: a.employee.fullName,
          employeeCode: a.employee.employeeCode,
          employeePosition: a.employee.position,
          roleOnProject: a.roleOnProject,
          allocationPct: a.allocationPct,
          allocatedHoursPerWeek: Number(a.allocatedHoursPerWeek),
          startDate: toIsoDate(a.startDate),
          endDate: toIsoDate(a.endDate),
          status: a.status,
        })),
      };
    });

    return res.json({
      data,
      meta: { total: data.length, requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

projectsRouter.get(
  '/:id',
  requirePermission('projects:read'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    const p = await prisma.project.findUnique({
      where: { id },
      include: {
        department: true,
        projectManager: true,
        requirements: {
          include: { skill: true, assignments: { where: { status: 'ACTIVE' } } },
          orderBy: { createdAt: 'asc' },
        },
        assignments: {
          include: {
            employee: { include: { department: true, skills: { include: { skill: true } } } },
            requirement: { include: { skill: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
        conflicts: {
          include: { employee: { select: { id: true, fullName: true, employeeCode: true } } },
          orderBy: { detectedAt: 'desc' },
        },
        staffingRequests: {
          include: {
            proposedEmployee: { select: { id: true, fullName: true, employeeCode: true } },
            requestedBy: { select: { id: true, fullName: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!p || p.deletedAt) throw Errors.notFound('Project', id);

    return res.json({
      data: {
        ...p,
        startDate: toIsoDate(p.startDate),
        endDate: toIsoDate(p.endDate),
        budgetHours: p.budgetHours ? Number(p.budgetHours) : null,
        requirements: p.requirements.map((r) => ({
          id: r.id,
          skillId: r.skillId,
          skillName: r.skill.name,
          skillColor: r.skill.colorHex,
          roleLabel: r.roleLabel,
          minProficiency: r.minProficiency,
          requiredHeadcount: r.requiredHeadcount,
          fulfilledCount: r.assignments.length,
          requestedAllocationPct: r.requestedAllocationPct,
          startDate: toIsoDate(r.startDate),
          endDate: toIsoDate(r.endDate),
          isMandatory: r.isMandatory,
        })),
        assignments: p.assignments.map((a) => ({
          id: a.id,
          employeeId: a.employeeId,
          employeeName: a.employee.fullName,
          employeeCode: a.employee.employeeCode,
          departmentName: a.employee.department.name,
          requirementId: a.requirementId,
          roleOnProject: a.roleOnProject,
          allocationPct: a.allocationPct,
          allocatedHoursPerWeek: Number(a.allocatedHoursPerWeek),
          startDate: toIsoDate(a.startDate),
          endDate: toIsoDate(a.endDate),
          status: a.status,
          overrideAuthorized: a.overrideAuthorized,
          overrideReason: a.overrideReason,
          version: a.version,
        })),
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

projectsRouter.post(
  '/',
  requirePermission('projects:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const body = createProjectSchema.parse(req.body);
    const startDate = parseDateUtc(body.startDate);
    const endDate = parseDateUtc(body.endDate);
    if (endDate < startDate) {
      throw Errors.badRequest('Project end date must be on or after start date.');
    }

    const created = await prisma.project.create({
      data: {
        code: body.code,
        name: body.name,
        description: body.description,
        clientName: body.clientName,
        departmentId: body.departmentId,
        projectManagerId: body.projectManagerId ?? null,
        status: body.status,
        priority: body.priority,
        accentColor: body.accentColor,
        startDate,
        endDate,
        budgetHours: body.budgetHours ?? null,
        ...(body.requirements && body.requirements.length > 0
          ? {
              requirements: {
                create: body.requirements.map((r) => ({
                  skillId: r.skillId,
                  roleLabel: r.roleLabel,
                  minProficiency: r.minProficiency,
                  requiredHeadcount: r.requiredHeadcount,
                  requestedAllocationPct: r.requestedAllocationPct,
                  startDate: parseDateUtc(r.startDate ?? body.startDate),
                  endDate: parseDateUtc(r.endDate ?? body.endDate),
                  isMandatory: r.isMandatory,
                })),
              },
            }
          : {}),
      },
      include: { department: true, requirements: { include: { skill: true } } },
    });

    await recordActivityLog(prisma, {
      principal: req.principal,
      action: 'PROJECT_CREATED',
      entityType: 'PROJECT',
      entityId: created.id,
      summary: `Created project ${created.name} (${created.code})`,
      afterState: { id: created.id, code: created.code, name: created.name, status: created.status },
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return res.status(201).json({
      data: created,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

projectsRouter.patch(
  '/:id',
  requirePermission('projects:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const body = updateProjectSchema.parse(req.body);
    const before = await prisma.project.findUnique({ where: { id } });
    if (!before || before.deletedAt) throw Errors.notFound('Project', id);

    const updated = await prisma.project.update({
      where: { id },
      data: {
        ...(body.code !== undefined ? { code: body.code } : {}),
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.clientName !== undefined ? { clientName: body.clientName } : {}),
        ...(body.departmentId !== undefined ? { departmentId: body.departmentId } : {}),
        ...(body.projectManagerId !== undefined ? { projectManagerId: body.projectManagerId } : {}),
        ...(body.status !== undefined ? { status: body.status } : {}),
        ...(body.priority !== undefined ? { priority: body.priority } : {}),
        ...(body.accentColor !== undefined ? { accentColor: body.accentColor } : {}),
        ...(body.startDate !== undefined ? { startDate: parseDateUtc(body.startDate) } : {}),
        ...(body.endDate !== undefined ? { endDate: parseDateUtc(body.endDate) } : {}),
        ...(body.budgetHours !== undefined ? { budgetHours: body.budgetHours } : {}),
        version: { increment: 1 },
      },
      include: { department: true },
    });

    await recordActivityLog(prisma, {
      principal: req.principal,
      action: 'PROJECT_UPDATED',
      entityType: 'PROJECT',
      entityId: id,
      summary: `Updated project ${updated.name} (${updated.code})`,
      beforeState: { status: before.status, priority: before.priority },
      afterState: { status: updated.status, priority: updated.priority },
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return res.json({
      data: updated,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

projectsRouter.post(
  '/:id/requirements',
  requirePermission('projects:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const projectId = String(req.params.id);
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project || project.deletedAt) throw Errors.notFound('Project', projectId);

    const body = createRequirementSchema.parse(req.body);
    const startDate = parseDateUtc(body.startDate);
    const endDate = parseDateUtc(body.endDate);
    if (endDate < startDate) {
      throw Errors.badRequest('Requirement end date must be on or after start date.');
    }

    const reqRecord = await prisma.projectRequirement.create({
      data: {
        projectId,
        skillId: body.skillId,
        roleLabel: body.roleLabel,
        minProficiency: body.minProficiency,
        requiredHeadcount: body.requiredHeadcount,
        requestedAllocationPct: body.requestedAllocationPct,
        startDate,
        endDate,
        isMandatory: body.isMandatory,
      },
      include: { skill: true },
    });

    return res.status(201).json({
      data: reqRecord,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

projectsRouter.delete(
  '/:id/requirements/:reqId',
  requirePermission('projects:write'),
  asyncHandler(async (req, res) => {
    const reqId = String(req.params.reqId);
    await prisma.projectRequirement.delete({ where: { id: reqId } });
    return res.json({
      data: { deleted: true },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

/**
 * Deterministic ranked candidate matching for a project's staffing requirements
 */
projectsRouter.get(
  '/:id/candidate-matches',
  requirePermission('allocations:read'),
  asyncHandler(async (req, res) => {
    const projectId = String(req.params.id);
    const requirementId = req.query.requirementId ? String(req.query.requirementId) : undefined;
    const currentWeek = startOfIsoWeekUtc(new Date());

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { requirements: { include: { skill: true } } },
    });
    if (!project) throw Errors.notFound('Project', projectId);

    const targetReq = requirementId
      ? project.requirements.find((r) => r.id === requirementId)
      : project.requirements[0];

    const employees = await prisma.employee.findMany({
      where: { deletedAt: null, employmentStatus: { in: ['ACTIVE', 'PROBATION'] } },
      include: {
        department: { select: { id: true, name: true, code: true } },
        skills: { include: { skill: true } },
        capacityRecords: { where: { weekStartDate: currentWeek }, take: 1 },
        assignments: { where: { status: 'ACTIVE', projectId } },
      },
    });

    const ranked = employees
      .map((emp) => {
        const cap = emp.capacityRecords[0];
        const utilPct = Number(cap?.utilizationPct ?? 0);
        const remainingPct = Math.max(0, Math.round(100 - utilPct));
        const requestedPct = targetReq?.requestedAllocationPct ?? 40;
        const matchedSkill = targetReq
          ? emp.skills.find((s) => s.skillId === targetReq.skillId)
          : emp.skills[0];

        const skillScore = targetReq
          ? matchedSkill
            ? matchedSkill.proficiencyLevel >= targetReq.minProficiency
              ? 100
              : Math.round((matchedSkill.proficiencyLevel / targetReq.minProficiency) * 65)
            : 0
          : 75;

        const capacityScore =
          remainingPct >= requestedPct
            ? 100
            : Math.max(0, Math.round((remainingPct / requestedPct) * 80));

        const alreadyOnProject = emp.assignments.length > 0;
        const overallFitScore = alreadyOnProject
          ? Math.max(0, Math.round(skillScore * 0.5 + capacityScore * 0.5 - 30))
          : Math.round(skillScore * 0.55 + capacityScore * 0.45);

        return {
          employeeId: emp.id,
          employeeCode: emp.employeeCode,
          fullName: emp.fullName,
          position: emp.position,
          departmentName: emp.department.name,
          currentUtilizationPct: utilPct,
          remainingCapacityPct: remainingPct,
          matchedSkillName: matchedSkill?.skill.name ?? null,
          matchedProficiency: matchedSkill?.proficiencyLevel ?? 0,
          verified: matchedSkill?.verificationStatus === 'VERIFIED',
          alreadyOnProject,
          skillScore,
          capacityScore,
          overallFitScore,
        };
      })
      .sort((a, b) => b.overallFitScore - a.overallFitScore)
      .slice(0, 12);

    return res.json({
      data: {
        requirement: targetReq
          ? {
              id: targetReq.id,
              roleLabel: targetReq.roleLabel,
              skillName: targetReq.skill.name,
              minProficiency: targetReq.minProficiency,
              requestedAllocationPct: targetReq.requestedAllocationPct,
            }
          : null,
        candidates: ranked,
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
