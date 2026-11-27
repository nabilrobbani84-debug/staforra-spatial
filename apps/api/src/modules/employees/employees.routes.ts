import { Router } from 'express';
import { Prisma, SeniorityLevel, type EmploymentStatus } from '@prisma/client';
import { z } from 'zod';
import { dispatchNotification, getManagerUserIds, recordActivityLog } from '../../lib/audit.js';
import { Errors } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import {
  requireAnyPermission,
  requireAuth,
  requirePermission,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import {
  parseDateUtc,
  recomputeEmployeeCapacityAndConflicts,
  startOfIsoWeekUtc,
} from '../capacity/capacity.engine.js';
import { emitRealtimeEvent } from '../realtime/socket.js';

export const employeesRouter = Router();

employeesRouter.use(requireAuth);

const createEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(3).max(32).optional(),
  fullName: z.string().trim().min(2).max(160),
  email: z.string().email().transform((v) => v.trim().toLowerCase()),
  position: z.string().trim().min(2).max(120),
  seniority: z.nativeEnum(SeniorityLevel).default('Mid'),
  employmentStatus: z
    .enum(['ACTIVE', 'ON_LEAVE', 'PROBATION', 'OFFBOARDING', 'INACTIVE'])
    .default('ACTIVE'),
  departmentId: z.string().uuid(),
  teamId: z.string().uuid().optional(),
  location: z.string().trim().max(120).default('Remote'),
  timezone: z.string().trim().max(64).default('UTC'),
  joinDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  defaultWeeklyHours: z.coerce.number().min(8).max(60).default(40),
  bio: z.string().max(1000).optional(),
  skills: z
    .array(
      z.object({
        skillId: z.string().uuid(),
        proficiencyLevel: z.coerce.number().int().min(1).max(5),
        yearsExperience: z.coerce.number().min(0).max(50).default(1),
        isPrimary: z.boolean().optional().default(false),
      }),
    )
    .optional(),
});

const updateEmployeeSchema = createEmployeeSchema.partial();

const upsertSkillSchema = z.object({
  skillId: z.string().uuid(),
  proficiencyLevel: z.coerce.number().int().min(1).max(5),
  yearsExperience: z.coerce.number().min(0).max(50).default(1),
  isPrimary: z.boolean().optional().default(false),
});

const createLeaveSchema = z.object({
  leaveType: z.enum(['ANNUAL', 'SICK', 'PERSONAL', 'TRAINING', 'SABBATICAL']),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hoursPerDay: z.coerce.number().min(1).max(12).default(8),
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).default('APPROVED'),
  reason: z.string().max(400).optional(),
});

const createScheduleSchema = z.object({
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  effectiveTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  hoursPerWeek: z.coerce.number().min(8).max(60),
  workDays: z.array(z.string()).min(1).max(7).default(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']),
  notes: z.string().max(300).optional(),
});

employeesRouter.get(
  '/',
  requirePermission('employees:read'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
    const search = String(req.query.search ?? '').trim();
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
    const status = req.query.status ? (String(req.query.status) as EmploymentStatus) : undefined;
    const skillId = req.query.skillId ? String(req.query.skillId) : undefined;
    const minProficiency = req.query.minProficiency ? Number(req.query.minProficiency) : undefined;
    const workloadBand = req.query.workloadBand ? String(req.query.workloadBand) : undefined;
    const sortBy = String(req.query.sortBy ?? 'fullName');
    const sortOrder = String(req.query.sortOrder ?? 'asc') === 'desc' ? 'desc' : 'asc';

    const where: Prisma.EmployeeWhereInput = {
      deletedAt: null,
      ...(departmentId ? { departmentId } : {}),
      ...(status ? { employmentStatus: status } : {}),
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { employeeCode: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { position: { contains: search, mode: 'insensitive' } },
              {
                skills: {
                  some: { skill: { name: { contains: search, mode: 'insensitive' } } },
                },
              },
            ],
          }
        : {}),
      ...(skillId
        ? {
            skills: {
              some: {
                skillId,
                ...(minProficiency ? { proficiencyLevel: { gte: minProficiency } } : {}),
              },
            },
          }
        : {}),
    };

    const currentWeek = startOfIsoWeekUtc(new Date());
    const orderByMap: Record<string, Prisma.EmployeeOrderByWithRelationInput> = {
      fullName: { fullName: sortOrder },
      employeeCode: { employeeCode: sortOrder },
      joinDate: { joinDate: sortOrder },
      position: { position: sortOrder },
      employmentStatus: { employmentStatus: sortOrder },
    };

    const [total, rawItems] = await Promise.all([
      prisma.employee.count({ where }),
      prisma.employee.findMany({
        where,
        orderBy: orderByMap[sortBy] ?? { fullName: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          department: true,
          team: true,
          skills: { include: { skill: true }, orderBy: [{ isPrimary: 'desc' }, { proficiencyLevel: 'desc' }] },
          assignments: {
            where: { status: 'ACTIVE' },
            include: { project: true },
          },
          capacityRecords: {
            where: { weekStartDate: currentWeek },
            take: 1,
          },
          conflicts: { where: { status: 'OPEN' } },
        },
      }),
    ]);

    let items = rawItems.map((emp) => {
      const cap = emp.capacityRecords[0];
      const baseHours = Number(cap?.baseCapacityHours ?? emp.defaultWeeklyHours);
      const netHours = Number(cap?.netAvailableHours ?? emp.defaultWeeklyHours);
      const allocatedHours = Number(cap?.allocatedHours ?? 0);
      const remainingHours = Number(cap?.remainingHours ?? netHours);
      const currentWorkloadPct = Number(cap?.utilizationPct ?? 0);
      const availableCapacityPct = Math.max(0, Math.round(100 - currentWorkloadPct));

      return {
        id: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        email: emp.email,
        position: emp.position,
        seniority: emp.seniority,
        employmentStatus: emp.employmentStatus,
        departmentId: emp.departmentId,
        departmentName: emp.department.name,
        departmentCode: emp.department.code,
        departmentColor: emp.department.accentColor,
        teamId: emp.teamId,
        teamName: emp.team.name,
        location: emp.location,
        timezone: emp.timezone,
        joinDate: emp.joinDate.toISOString().slice(0, 10),
        defaultWeeklyHours: Number(emp.defaultWeeklyHours),
        bio: emp.bio,
        currentWorkloadPct,
        availableCapacityPct,
        baseHours,
        netAvailableHours: netHours,
        allocatedHours,
        remainingHours,
        capacityStatus: cap?.statusBand ?? (emp.employmentStatus === 'ON_LEAVE' ? 'UNAVAILABLE' : 'AVAILABLE'),
        openConflictCount: emp.conflicts.length,
        skills: emp.skills.map((s) => ({
          id: s.id,
          skillId: s.skillId,
          name: s.skill.name,
          category: s.skill.category,
          colorHex: s.skill.colorHex,
          proficiencyLevel: s.proficiencyLevel,
          yearsExperience: Number(s.yearsExperience),
          isPrimary: s.isPrimary,
          verificationStatus: s.verificationStatus,
          lastUpdatedAt: s.lastUpdatedAt,
        })),
        activeAssignments: emp.assignments.map((a) => ({
          id: a.id,
          projectId: a.projectId,
          projectCode: a.project.code,
          projectName: a.project.name,
          roleOnProject: a.roleOnProject,
          allocationPct: a.allocationPct,
          startDate: a.startDate.toISOString().slice(0, 10),
          endDate: a.endDate.toISOString().slice(0, 10),
        })),
      };
    });

    if (workloadBand) {
      items = items.filter((i) => i.capacityStatus === workloadBand);
    }

    return res.json({
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        requestId: req.requestId,
        timestamp: new Date().toISOString(),
      },
    });
  }),
);

employeesRouter.get(
  '/:id',
  requirePermission('employees:read'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const currentWeek = startOfIsoWeekUtc(new Date());
    const emp = await prisma.employee.findUnique({
      where: { id },
      include: {
        department: true,
        team: true,
        skills: {
          include: { skill: true, verifiedBy: { select: { id: true, fullName: true } } },
          orderBy: [{ isPrimary: 'desc' }, { proficiencyLevel: 'desc' }],
        },
        workingSchedules: { orderBy: { effectiveFrom: 'desc' } },
        leaves: { orderBy: { startDate: 'desc' } },
        assignments: {
          include: { project: true, requirement: { include: { skill: true } } },
          orderBy: { startDate: 'desc' },
        },
        capacityRecords: {
          where: { weekStartDate: { gte: currentWeek } },
          orderBy: { weekStartDate: 'asc' },
          take: 10,
        },
        conflicts: {
          include: { project: true },
          orderBy: { detectedAt: 'desc' },
        },
      },
    });

    if (!emp || emp.deletedAt) throw Errors.notFound('Employee', id);

    const history = await prisma.activityLog.findMany({
      where: { entityId: id },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });

    const currentCap = emp.capacityRecords[0];
    return res.json({
      data: {
        id: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        email: emp.email,
        position: emp.position,
        seniority: emp.seniority,
        employmentStatus: emp.employmentStatus,
        department: emp.department,
        team: emp.team,
        location: emp.location,
        timezone: emp.timezone,
        joinDate: emp.joinDate.toISOString().slice(0, 10),
        defaultWeeklyHours: Number(emp.defaultWeeklyHours),
        bio: emp.bio,
        currentCapacity: currentCap
          ? {
              weekStartDate: currentCap.weekStartDate.toISOString().slice(0, 10),
              baseCapacityHours: Number(currentCap.baseCapacityHours),
              leaveHours: Number(currentCap.leaveHours),
              holidayHours: Number(currentCap.holidayHours),
              netAvailableHours: Number(currentCap.netAvailableHours),
              allocatedHours: Number(currentCap.allocatedHours),
              remainingHours: Number(currentCap.remainingHours),
              utilizationPct: Number(currentCap.utilizationPct),
              statusBand: currentCap.statusBand,
            }
          : null,
        skills: emp.skills.map((s) => ({
          id: s.id,
          skillId: s.skillId,
          name: s.skill.name,
          category: s.skill.category,
          colorHex: s.skill.colorHex,
          proficiencyLevel: s.proficiencyLevel,
          yearsExperience: Number(s.yearsExperience),
          isPrimary: s.isPrimary,
          verificationStatus: s.verificationStatus,
          verifiedBy: s.verifiedBy,
          verifiedAt: s.verifiedAt,
          lastUpdatedAt: s.lastUpdatedAt,
        })),
        workingSchedules: emp.workingSchedules.map((w) => ({
          id: w.id,
          effectiveFrom: w.effectiveFrom.toISOString().slice(0, 10),
          effectiveTo: w.effectiveTo ? w.effectiveTo.toISOString().slice(0, 10) : null,
          hoursPerWeek: Number(w.hoursPerWeek),
          workDays: w.workDaysJson,
          notes: w.notes,
        })),
        leaves: emp.leaves.map((l) => ({
          id: l.id,
          leaveType: l.leaveType,
          startDate: l.startDate.toISOString().slice(0, 10),
          endDate: l.endDate.toISOString().slice(0, 10),
          hoursPerDay: Number(l.hoursPerDay),
          status: l.status,
          reason: l.reason,
        })),
        assignments: emp.assignments.map((a) => ({
          id: a.id,
          projectId: a.projectId,
          projectCode: a.project.code,
          projectName: a.project.name,
          projectStatus: a.project.status,
          roleOnProject: a.roleOnProject,
          allocationPct: a.allocationPct,
          allocatedHoursPerWeek: Number(a.allocatedHoursPerWeek),
          startDate: a.startDate.toISOString().slice(0, 10),
          endDate: a.endDate.toISOString().slice(0, 10),
          status: a.status,
          overrideAuthorized: a.overrideAuthorized,
          overrideReason: a.overrideReason,
        })),
        capacityTimeline: emp.capacityRecords.map((c) => ({
          weekStartDate: c.weekStartDate.toISOString().slice(0, 10),
          baseCapacityHours: Number(c.baseCapacityHours),
          leaveHours: Number(c.leaveHours),
          holidayHours: Number(c.holidayHours),
          netAvailableHours: Number(c.netAvailableHours),
          allocatedHours: Number(c.allocatedHours),
          remainingHours: Number(c.remainingHours),
          utilizationPct: Number(c.utilizationPct),
          statusBand: c.statusBand,
        })),
        conflicts: emp.conflicts,
        history,
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

employeesRouter.post(
  '/',
  requirePermission('employees:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const body = createEmployeeSchema.parse(req.body);
    let teamId = body.teamId;
    if (!teamId) {
      const firstTeam = await prisma.team.findFirst({
        where: { departmentId: body.departmentId, deletedAt: null },
      });
      if (!firstTeam) throw Errors.badRequest('Selected department has no active team.');
      teamId = firstTeam.id;
    }

    const totalCount = await prisma.employee.count();
    const employeeCode =
      body.employeeCode ?? `EMP-${String(1001 + totalCount + Math.floor(Math.random() * 80)).padStart(4, '0')}`;

    const created = await prisma.$transaction(async (tx) => {
      const emp = await tx.employee.create({
        data: {
          employeeCode,
          fullName: body.fullName,
          email: body.email,
          position: body.position,
          seniority: body.seniority,
          employmentStatus: body.employmentStatus,
          departmentId: body.departmentId,
          teamId,
          location: body.location,
          timezone: body.timezone,
          joinDate: parseDateUtc(body.joinDate),
          defaultWeeklyHours: body.defaultWeeklyHours,
          bio: body.bio,
          workingSchedules: {
            create: {
              effectiveFrom: parseDateUtc(body.joinDate),
              hoursPerWeek: body.defaultWeeklyHours,
              notes: 'Initial working schedule',
            },
          },
          ...(body.skills && body.skills.length > 0
            ? {
                skills: {
                  create: body.skills.map((sk, idx) => ({
                    skillId: sk.skillId,
                    proficiencyLevel: sk.proficiencyLevel,
                    yearsExperience: sk.yearsExperience,
                    isPrimary: sk.isPrimary || idx === 0,
                  })),
                },
              }
            : {}),
        },
        include: { department: true, team: true, skills: { include: { skill: true } } },
      });

      await recomputeEmployeeCapacityAndConflicts(tx, emp.id);

      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'EMPLOYEE_CREATED',
        entityType: 'EMPLOYEE',
        entityId: emp.id,
        summary: `Created employee ${emp.fullName} (${emp.employeeCode}) in ${emp.department.name}`,
        afterState: { id: emp.id, employeeCode: emp.employeeCode, fullName: emp.fullName, position: emp.position },
        ipAddress: req.ip,
        requestId: req.requestId,
      });

      return emp;
    });

    emitRealtimeEvent('employee.updated', { action: 'CREATED', employeeId: created.id, departmentId: created.departmentId });
    return res.status(201).json({
      data: created,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

employeesRouter.patch(
  '/:id',
  requirePermission('employees:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const body = updateEmployeeSchema.parse(req.body);
    const before = await prisma.employee.findUnique({ where: { id } });
    if (!before || before.deletedAt) throw Errors.notFound('Employee', id);

    let teamId = body.teamId;
    if (body.departmentId && !teamId && body.departmentId !== before.departmentId) {
      const firstTeam = await prisma.team.findFirst({
        where: { departmentId: body.departmentId, deletedAt: null },
      });
      if (firstTeam) teamId = firstTeam.id;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const emp = await tx.employee.update({
        where: { id },
        data: {
          ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
          ...(body.email !== undefined ? { email: body.email } : {}),
          ...(body.position !== undefined ? { position: body.position } : {}),
          ...(body.seniority !== undefined ? { seniority: body.seniority } : {}),
          ...(body.employmentStatus !== undefined ? { employmentStatus: body.employmentStatus } : {}),
          ...(body.departmentId !== undefined ? { departmentId: body.departmentId } : {}),
          ...(teamId !== undefined ? { teamId } : {}),
          ...(body.location !== undefined ? { location: body.location } : {}),
          ...(body.timezone !== undefined ? { timezone: body.timezone } : {}),
          ...(body.joinDate !== undefined ? { joinDate: parseDateUtc(body.joinDate) } : {}),
          ...(body.defaultWeeklyHours !== undefined ? { defaultWeeklyHours: body.defaultWeeklyHours } : {}),
          ...(body.bio !== undefined ? { bio: body.bio } : {}),
        },
        include: { department: true, team: true },
      });

      await recomputeEmployeeCapacityAndConflicts(tx, emp.id);

      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'EMPLOYEE_UPDATED',
        entityType: 'EMPLOYEE',
        entityId: emp.id,
        summary: `Updated profile for ${emp.fullName} (${emp.employeeCode})`,
        beforeState: { fullName: before.fullName, position: before.position, employmentStatus: before.employmentStatus },
        afterState: { fullName: emp.fullName, position: emp.position, employmentStatus: emp.employmentStatus },
        ipAddress: req.ip,
        requestId: req.requestId,
      });

      return emp;
    });

    emitRealtimeEvent('employee.updated', { action: 'UPDATED', employeeId: updated.id, departmentId: updated.departmentId });
    emitRealtimeEvent('capacity.updated', { employeeId: updated.id });

    return res.json({
      data: updated,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

employeesRouter.delete(
  '/:id',
  requirePermission('employees:delete'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const emp = await prisma.employee.findUnique({
      where: { id },
      include: { assignments: { where: { status: 'ACTIVE' } } },
    });
    if (!emp || emp.deletedAt) throw Errors.notFound('Employee', id);

    if (emp.assignments.length > 0 && req.query.force !== 'true') {
      throw Errors.conflict(
        `Employee has ${emp.assignments.length} active project assignment(s). Reassign or release them first.`,
        { activeAssignments: emp.assignments.length },
      );
    }

    await prisma.$transaction(async (tx) => {
      if (emp.assignments.length > 0) {
        await tx.projectAssignment.updateMany({
          where: { employeeId: id, status: 'ACTIVE' },
          data: { status: 'CANCELLED' },
        });
      }
      await tx.employee.update({
        where: { id },
        data: { employmentStatus: 'INACTIVE', deletedAt: new Date() },
      });
      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'EMPLOYEE_DELETED',
        entityType: 'EMPLOYEE',
        entityId: id,
        summary: `Deactivated employee ${emp.fullName} (${emp.employeeCode})`,
        ipAddress: req.ip,
        requestId: req.requestId,
      });
    });

    emitRealtimeEvent('employee.updated', { action: 'DELETED', employeeId: id });
    return res.json({
      data: { deleted: true, id },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

// Employee Skills Sub-Routes
employeesRouter.get(
  '/:id/skills',
  requirePermission('skills:read'),
  asyncHandler(async (req, res) => {
    const employeeId = String(req.params.id);
    const skills = await prisma.employeeSkill.findMany({
      where: { employeeId },
      include: { skill: true, verifiedBy: { select: { id: true, fullName: true } } },
      orderBy: [{ isPrimary: 'desc' }, { proficiencyLevel: 'desc' }],
    });
    return res.json({
      data: skills,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

employeesRouter.post(
  '/:id/skills',
  requireAnyPermission('skills:write', 'skills:map_self'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const employeeId = String(req.params.id);
    const isSelfOnly =
      !req.principal.roles.includes('SUPER_ADMIN') &&
      !req.principal.permissions.includes('skills:write');
    if (isSelfOnly && req.principal.employeeId !== employeeId) {
      throw Errors.forbidden('Employees can only update their own skills.');
    }

    const body = upsertSkillSchema.parse(req.body);
    const result = await prisma.$transaction(async (tx) => {
      if (body.isPrimary) {
        await tx.employeeSkill.updateMany({
          where: { employeeId, isPrimary: true },
          data: { isPrimary: false },
        });
      }
      const record = await tx.employeeSkill.upsert({
        where: { employeeId_skillId: { employeeId, skillId: body.skillId } },
        create: {
          employeeId,
          skillId: body.skillId,
          proficiencyLevel: body.proficiencyLevel,
          yearsExperience: body.yearsExperience,
          isPrimary: body.isPrimary,
          verificationStatus: 'SELF_REPORTED',
          lastUpdatedAt: new Date(),
        },
        update: {
          proficiencyLevel: body.proficiencyLevel,
          yearsExperience: body.yearsExperience,
          isPrimary: body.isPrimary,
          lastUpdatedAt: new Date(),
        },
        include: { skill: true },
      });

      await recomputeEmployeeCapacityAndConflicts(tx, employeeId);
      return record;
    });

    emitRealtimeEvent('employee.updated', { action: 'SKILL_UPDATED', employeeId });
    return res.status(201).json({
      data: result,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

employeesRouter.post(
  '/:id/skills/:skillId/verify',
  requirePermission('skills:verify'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const employeeId = String(req.params.id);
    const skillId = String(req.params.skillId);

    const updated = await prisma.employeeSkill.update({
      where: { employeeId_skillId: { employeeId, skillId } },
      data: {
        verificationStatus: 'VERIFIED',
        verifiedByUserId: req.principal.userId,
        verifiedAt: new Date(),
        lastUpdatedAt: new Date(),
      },
      include: { skill: true, employee: true },
    });

    await recordActivityLog(prisma, {
      principal: req.principal,
      action: 'SKILL_VERIFIED',
      entityType: 'EMPLOYEE_SKILL',
      entityId: updated.id,
      summary: `Verified ${updated.skill.name} (L${updated.proficiencyLevel}) for ${updated.employee.fullName}`,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return res.json({
      data: updated,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

employeesRouter.delete(
  '/:id/skills/:skillId',
  requireAnyPermission('skills:write', 'skills:map_self'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const employeeId = String(req.params.id);
    const skillId = String(req.params.skillId);
    const isSelfOnly =
      !req.principal.roles.includes('SUPER_ADMIN') &&
      !req.principal.permissions.includes('skills:write');
    if (isSelfOnly && req.principal.employeeId !== employeeId) {
      throw Errors.forbidden('Employees can only modify their own skills.');
    }

    await prisma.$transaction(async (tx) => {
      await tx.employeeSkill.delete({
        where: { employeeId_skillId: { employeeId, skillId } },
      });
      await recomputeEmployeeCapacityAndConflicts(tx, employeeId);
    });

    emitRealtimeEvent('employee.updated', { action: 'SKILL_REMOVED', employeeId });
    return res.json({
      data: { deleted: true },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

// Employee Leaves & Schedules
employeesRouter.post(
  '/:id/leaves',
  requirePermission('capacity:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const employeeId = String(req.params.id);
    const body = createLeaveSchema.parse(req.body);
    const startDate = parseDateUtc(body.startDate);
    const endDate = parseDateUtc(body.endDate);
    if (endDate < startDate) {
      throw Errors.badRequest('End date must be on or after start date.');
    }

    const result = await prisma.$transaction(async (tx) => {
      const leave = await tx.employeeLeave.create({
        data: {
          employeeId,
          leaveType: body.leaveType,
          startDate,
          endDate,
          hoursPerDay: body.hoursPerDay,
          status: body.status,
          reason: body.reason,
        },
        include: { employee: true },
      });
      const stats = await recomputeEmployeeCapacityAndConflicts(tx, employeeId);
      await recordActivityLog(tx, {
        principal: req.principal,
        action: 'LEAVE_RECORDED',
        entityType: 'EMPLOYEE_LEAVE',
        entityId: leave.id,
        summary: `Recorded ${leave.leaveType} leave for ${leave.employee.fullName} (${body.startDate} to ${body.endDate})`,
        ipAddress: req.ip,
        requestId: req.requestId,
      });

      if (stats.openConflicts > 0) {
        const managers = await getManagerUserIds(tx);
        await dispatchNotification(tx, {
          recipientUserIds: managers,
          type: 'CAPACITY_WARNING',
          severity: 'WARNING',
          title: `Leave Clash Detected for ${leave.employee.fullName}`,
          message: `Recorded leave (${body.startDate} – ${body.endDate}) affects active allocation capacity.`,
          entityType: 'EMPLOYEE',
          entityId: employeeId,
          actionUrl: '/conflicts',
        });
      }

      return leave;
    });

    emitRealtimeEvent('capacity.updated', { employeeId });
    return res.status(201).json({
      data: result,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

employeesRouter.delete(
  '/:id/leaves/:leaveId',
  requirePermission('capacity:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const employeeId = String(req.params.id);
    const leaveId = String(req.params.leaveId);
    await prisma.$transaction(async (tx) => {
      await tx.employeeLeave.delete({ where: { id: leaveId } });
      await recomputeEmployeeCapacityAndConflicts(tx, employeeId);
    });
    emitRealtimeEvent('capacity.updated', { employeeId });
    return res.json({
      data: { deleted: true },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

employeesRouter.post(
  '/:id/schedules',
  requirePermission('capacity:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const employeeId = String(req.params.id);
    const body = createScheduleSchema.parse(req.body);

    const created = await prisma.$transaction(async (tx) => {
      const sched = await tx.employeeWorkingSchedule.create({
        data: {
          employeeId,
          effectiveFrom: parseDateUtc(body.effectiveFrom),
          effectiveTo: body.effectiveTo ? parseDateUtc(body.effectiveTo) : null,
          hoursPerWeek: body.hoursPerWeek,
          workDaysJson: body.workDays,
          notes: body.notes,
        },
      });
      await tx.employee.update({
        where: { id: employeeId },
        data: { defaultWeeklyHours: body.hoursPerWeek },
      });
      await recomputeEmployeeCapacityAndConflicts(tx, employeeId);
      return sched;
    });

    emitRealtimeEvent('capacity.updated', { employeeId });
    return res.status(201).json({
      data: created,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
