import { Router } from 'express';
import { z } from 'zod';
import { recordActivityLog } from '../../lib/audit.js';
import { Errors } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';

export const skillsRouter = Router();

skillsRouter.use(requireAuth);

const createSkillSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(80),
  colorHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#43D9FF'),
  description: z.string().max(400).optional(),
});

const updateSkillSchema = createSkillSchema.partial().extend({
  isArchived: z.boolean().optional(),
});

skillsRouter.get(
  '/',
  requirePermission('skills:read'),
  asyncHandler(async (req, res) => {
    const category = req.query.category ? String(req.query.category) : undefined;
    const search = req.query.search ? String(req.query.search).trim() : undefined;

    const skills = await prisma.skill.findMany({
      where: {
        isArchived: false,
        ...(category ? { category } : {}),
        ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
      },
      orderBy: [{ category: 'asc' }, { name: 'asc' }],
      include: {
        employeeSkills: {
          where: { employee: { deletedAt: null } },
          select: { proficiencyLevel: true, verificationStatus: true, employeeId: true },
        },
        projectRequirements: {
          where: { project: { deletedAt: null, status: { in: ['ACTIVE', 'PLANNING'] } } },
          include: { project: { select: { id: true, code: true, name: true } } },
        },
      },
    });

    const data = skills.map((s) => {
      const supplyCount = s.employeeSkills.length;
      const verifiedCount = s.employeeSkills.filter((e) => e.verificationStatus === 'VERIFIED').length;
      const avgProficiency =
        supplyCount > 0
          ? Number(
              (s.employeeSkills.reduce((acc, e) => acc + e.proficiencyLevel, 0) / supplyCount).toFixed(2),
            )
          : 0;
      const demandHeadcount = s.projectRequirements.reduce((acc, r) => acc + r.requiredHeadcount, 0);
      const relatedProjects = Array.from(
        new Map(s.projectRequirements.map((r) => [r.project.id, r.project])).values(),
      );

      return {
        id: s.id,
        name: s.name,
        category: s.category,
        colorHex: s.colorHex,
        description: s.description,
        supplyCount,
        verifiedCount,
        avgProficiency,
        demandHeadcount,
        relatedProjects,
        updatedAt: s.updatedAt,
      };
    });

    return res.json({
      data,
      meta: { total: data.length, requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

skillsRouter.post(
  '/',
  requirePermission('skills:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const body = createSkillSchema.parse(req.body);
    const normalizedName = body.name.trim().toLowerCase();
    const existing = await prisma.skill.findUnique({ where: { normalizedName } });
    if (existing) {
      throw Errors.conflict(`Skill "${body.name}" already exists.`);
    }

    const created = await prisma.skill.create({
      data: {
        name: body.name,
        normalizedName,
        category: body.category,
        colorHex: body.colorHex,
        description: body.description,
      },
    });

    await recordActivityLog(prisma, {
      principal: req.principal,
      action: 'SKILL_CREATED',
      entityType: 'SKILL',
      entityId: created.id,
      summary: `Added skill ${created.name} (${created.category})`,
      afterState: created,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    return res.status(201).json({
      data: created,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

skillsRouter.patch(
  '/:id',
  requirePermission('skills:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const id = String(req.params.id);
    const body = updateSkillSchema.parse(req.body);
    const updated = await prisma.skill.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name, normalizedName: body.name.toLowerCase() } : {}),
        ...(body.category !== undefined ? { category: body.category } : {}),
        ...(body.colorHex !== undefined ? { colorHex: body.colorHex } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.isArchived !== undefined ? { isArchived: body.isArchived } : {}),
      },
    });

    return res.json({
      data: updated,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

skillsRouter.get(
  '/matrix',
  requirePermission('skills:read'),
  asyncHandler(async (req, res) => {
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
    const category = req.query.category ? String(req.query.category) : undefined;

    const [skills, employees] = await Promise.all([
      prisma.skill.findMany({
        where: { isArchived: false, ...(category ? { category } : {}) },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      }),
      prisma.employee.findMany({
        where: { deletedAt: null, ...(departmentId ? { departmentId } : {}) },
        orderBy: { fullName: 'asc' },
        include: {
          department: { select: { id: true, code: true, name: true, accentColor: true } },
          skills: true,
        },
      }),
    ]);

    const rows = employees.map((emp) => {
      const cells: Record<
        string,
        { proficiency: number; verified: boolean; isPrimary: boolean; yearsExperience: number }
      > = {};
      for (const es of emp.skills) {
        cells[es.skillId] = {
          proficiency: es.proficiencyLevel,
          verified: es.verificationStatus === 'VERIFIED',
          isPrimary: es.isPrimary,
          yearsExperience: Number(es.yearsExperience),
        };
      }
      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        position: emp.position,
        department: emp.department,
        cells,
      };
    });

    return res.json({
      data: { skills, rows },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

skillsRouter.get(
  '/gap-analysis',
  requirePermission('skills:read'),
  asyncHandler(async (req, res) => {
    const [requirements, employeeSkills] = await Promise.all([
      prisma.projectRequirement.findMany({
        where: { project: { deletedAt: null, status: { in: ['ACTIVE', 'PLANNING'] } } },
        include: {
          skill: true,
          project: { select: { id: true, code: true, name: true, priority: true } },
          assignments: { where: { status: 'ACTIVE' } },
        },
      }),
      prisma.employeeSkill.findMany({
        where: { employee: { deletedAt: null, employmentStatus: { in: ['ACTIVE', 'PROBATION'] } } },
        include: { employee: { select: { id: true, fullName: true, departmentId: true } } },
      }),
    ]);

    const gaps = requirements.map((reqItem) => {
      const qualifiedPool = employeeSkills.filter(
        (es) => es.skillId === reqItem.skillId && es.proficiencyLevel >= reqItem.minProficiency,
      );
      const assignedCount = reqItem.assignments.length;
      const openSlots = Math.max(0, reqItem.requiredHeadcount - assignedCount);
      const deficit = Math.max(0, reqItem.requiredHeadcount - qualifiedPool.length);
      const riskLevel =
        deficit > 0 ? 'CRITICAL' : openSlots > 0 && qualifiedPool.length <= reqItem.requiredHeadcount + 1 ? 'HIGH' : openSlots > 0 ? 'MEDIUM' : 'COVERED';

      return {
        requirementId: reqItem.id,
        project: reqItem.project,
        skillId: reqItem.skillId,
        skillName: reqItem.skill.name,
        skillCategory: reqItem.skill.category,
        roleLabel: reqItem.roleLabel,
        minProficiency: reqItem.minProficiency,
        requiredHeadcount: reqItem.requiredHeadcount,
        assignedCount,
        openSlots,
        qualifiedEmployeesCount: qualifiedPool.length,
        deficit,
        riskLevel,
      };
    });

    return res.json({
      data: gaps,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

skillsRouter.get(
  '/distribution',
  requirePermission('skills:read'),
  asyncHandler(async (req, res) => {
    const departments = await prisma.department.findMany({
      where: { deletedAt: null },
      include: {
        employees: {
          where: { deletedAt: null },
          include: { skills: { include: { skill: true } } },
        },
      },
    });

    const data = departments.map((d) => {
      const byCategory = new Map<string, { count: number; totalProf: number; verified: number }>();
      for (const e of d.employees) {
        for (const es of e.skills) {
          const cur = byCategory.get(es.skill.category) ?? { count: 0, totalProf: 0, verified: 0 };
          cur.count += 1;
          cur.totalProf += es.proficiencyLevel;
          if (es.verificationStatus === 'VERIFIED') cur.verified += 1;
          byCategory.set(es.skill.category, cur);
        }
      }
      return {
        departmentId: d.id,
        departmentCode: d.code,
        departmentName: d.name,
        accentColor: d.accentColor,
        categories: Array.from(byCategory.entries()).map(([category, v]) => ({
          category,
          skillCount: v.count,
          avgProficiency: Number((v.totalProf / v.count).toFixed(2)),
          verifiedCount: v.verified,
        })),
      };
    });

    return res.json({
      data,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
