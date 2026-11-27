import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import {
  addDaysUtc,
  getOrgThresholds,
  parseDateUtc,
  recomputeEmployeeCapacityAndConflicts,
  startOfIsoWeekUtc,
  toIsoDate,
} from '../capacity/capacity.engine.js';

export const workforceRouter = Router();

workforceRouter.use(requireAuth);

workforceRouter.get(
  '/overview',
  requirePermission('dashboard:read'),
  asyncHandler(async (req, res) => {
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
    const projectId = req.query.projectId ? String(req.query.projectId) : undefined;
    const currentWeek = startOfIsoWeekUtc(new Date());

    const [
      employees,
      projects,
      departments,
      pendingRequestsCount,
      openConflicts,
      recentActivities,
      thresholds,
      allSkills,
    ] = await Promise.all([
      prisma.employee.findMany({
        where: {
          deletedAt: null,
          ...(departmentId ? { departmentId } : {}),
          ...(projectId
            ? { assignments: { some: { projectId, status: 'ACTIVE' } } }
            : {}),
        },
        include: {
          department: true,
          capacityRecords: { where: { weekStartDate: currentWeek }, take: 1 },
          skills: { include: { skill: true } },
        },
      }),
      prisma.project.findMany({
        where: {
          deletedAt: null,
          ...(departmentId ? { departmentId } : {}),
          ...(projectId ? { id: projectId } : {}),
        },
        include: {
          department: true,
          requirements: true,
          assignments: { where: { status: 'ACTIVE' } },
        },
      }),
      prisma.department.findMany({
        where: { deletedAt: null, ...(departmentId ? { id: departmentId } : {}) },
        orderBy: { sectorIndex: 'asc' },
      }),
      prisma.staffingRequest.count({
        where: {
          status: { in: ['PENDING', 'UNDER_REVIEW'] },
          ...(projectId ? { projectId } : {}),
        },
      }),
      prisma.resourceConflict.findMany({
        where: {
          status: { in: ['OPEN', 'ACKNOWLEDGED'] },
          ...(projectId ? { projectId } : {}),
          ...(departmentId ? { employee: { departmentId } } : {}),
        },
        include: {
          employee: { select: { id: true, fullName: true, employeeCode: true } },
          project: { select: { id: true, code: true, name: true } },
        },
        orderBy: [{ severity: 'desc' }, { detectedAt: 'desc' }],
        take: 10,
      }),
      prisma.activityLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 12,
      }),
      getOrgThresholds(prisma),
      prisma.employeeSkill.findMany({
        where: { employee: { deletedAt: null, ...(departmentId ? { departmentId } : {}) } },
        include: { skill: true },
      }),
    ]);

    let totalNetCapacityHours = 0;
    let totalAllocatedHours = 0;
    let overallocatedEmployees = 0;
    let availableEmployees = 0;

    const deptAgg = new Map<
      string,
      {
        id: string;
        code: string;
        name: string;
        accentColor: string;
        headcount: number;
        netHours: number;
        allocatedHours: number;
        overallocated: number;
      }
    >();

    for (const d of departments) {
      deptAgg.set(d.id, {
        id: d.id,
        code: d.code,
        name: d.name,
        accentColor: d.accentColor,
        headcount: 0,
        netHours: 0,
        allocatedHours: 0,
        overallocated: 0,
      });
    }

    for (const emp of employees) {
      const cap = emp.capacityRecords[0];
      const net = Number(cap?.netAvailableHours ?? emp.defaultWeeklyHours);
      const alloc = Number(cap?.allocatedHours ?? 0);
      const util = Number(cap?.utilizationPct ?? 0);
      totalNetCapacityHours += net;
      totalAllocatedHours += alloc;
      if (util > thresholds.nearingCapacityMaxPct) overallocatedEmployees++;
      if (util <= thresholds.availableMaxPct && emp.employmentStatus === 'ACTIVE') availableEmployees++;

      const da = deptAgg.get(emp.departmentId);
      if (da) {
        da.headcount += 1;
        da.netHours += net;
        da.allocatedHours += alloc;
        if (util > thresholds.nearingCapacityMaxPct) da.overallocated += 1;
      }
    }

    const overallUtilizationPct =
      totalNetCapacityHours > 0
        ? Number(((totalAllocatedHours / totalNetCapacityHours) * 100).toFixed(1))
        : 0;
    const availableCapacityHours = Number(Math.max(0, totalNetCapacityHours - totalAllocatedHours).toFixed(1));

    // Weekly utilization trend (8 weeks)
    const trendStart = addDaysUtc(currentWeek, -14);
    const trendEnd = addDaysUtc(currentWeek, 35);
    const trendRecords = await prisma.capacityRecord.findMany({
      where: {
        weekStartDate: { gte: trendStart, lte: trendEnd },
        employee: { deletedAt: null, ...(departmentId ? { departmentId } : {}) },
      },
      orderBy: { weekStartDate: 'asc' },
    });

    const weekMap = new Map<string, { net: number; alloc: number; count: number }>();
    for (const r of trendRecords) {
      const k = toIsoDate(r.weekStartDate);
      const cur = weekMap.get(k) ?? { net: 0, alloc: 0, count: 0 };
      cur.net += Number(r.netAvailableHours);
      cur.alloc += Number(r.allocatedHours);
      cur.count += 1;
      weekMap.set(k, cur);
    }

    const utilizationTrend = Array.from(weekMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([weekStart, v]) => ({
        weekStart,
        utilizationPct: v.net > 0 ? Number(((v.alloc / v.net) * 100).toFixed(1)) : 0,
        allocatedHours: Number(v.alloc.toFixed(1)),
        availableHours: Number(Math.max(0, v.net - v.alloc).toFixed(1)),
        netCapacityHours: Number(v.net.toFixed(1)),
      }));

    // Skill distribution by category
    const skillCatMap = new Map<string, { category: string; count: number; avgProficiency: number; totalProf: number }>();
    for (const es of allSkills) {
      const cur = skillCatMap.get(es.skill.category) ?? {
        category: es.skill.category,
        count: 0,
        avgProficiency: 0,
        totalProf: 0,
      };
      cur.count += 1;
      cur.totalProf += es.proficiencyLevel;
      cur.avgProficiency = Number((cur.totalProf / cur.count).toFixed(2));
      skillCatMap.set(es.skill.category, cur);
    }

    const projectAllocationOverview = projects.map((p) => {
      const requiredSlots = p.requirements.reduce((acc, r) => acc + r.requiredHeadcount, 0);
      const filledSlots = p.assignments.length;
      const readinessPct = requiredSlots > 0 ? Math.min(100, Math.round((filledSlots / requiredSlots) * 100)) : 100;
      const totalWeeklyHours = p.assignments.reduce((acc, a) => acc + Number(a.allocatedHoursPerWeek), 0);
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        status: p.status,
        priority: p.priority,
        accentColor: p.accentColor,
        departmentName: p.department.name,
        assignedCount: filledSlots,
        requiredSlots,
        readinessPct,
        totalWeeklyHours: Number(totalWeeklyHours.toFixed(1)),
      };
    });

    const departmentPerformance = Array.from(deptAgg.values()).map((d) => ({
      id: d.id,
      code: d.code,
      name: d.name,
      accentColor: d.accentColor,
      headcount: d.headcount,
      allocatedHours: Number(d.allocatedHours.toFixed(1)),
      availableHours: Number(Math.max(0, d.netHours - d.allocatedHours).toFixed(1)),
      netCapacityHours: Number(d.netHours.toFixed(1)),
      utilizationPct: d.netHours > 0 ? Number(((d.allocatedHours / d.netHours) * 100).toFixed(1)) : 0,
      overallocatedCount: d.overallocated,
    }));

    return res.json({
      data: {
        kpis: {
          totalEmployees: employees.length,
          activeProjects: projects.filter((p) => p.status === 'ACTIVE').length,
          planningProjects: projects.filter((p) => p.status === 'PLANNING').length,
          availableCapacityHours,
          allocatedCapacityHours: Number(totalAllocatedHours.toFixed(1)),
          totalNetCapacityHours: Number(totalNetCapacityHours.toFixed(1)),
          overallUtilizationPct,
          overallocatedEmployees,
          availableEmployees,
          pendingStaffingRequests: pendingRequestsCount,
          openConflictsCount: openConflicts.length,
        },
        thresholds,
        utilizationTrend,
        departmentPerformance,
        projectAllocationOverview,
        skillDistribution: Array.from(skillCatMap.values()).sort((a, b) => b.count - a.count),
        alerts: openConflicts.map((c) => ({
          id: c.id,
          type: c.conflictType,
          severity: c.severity,
          employeeName: c.employee.fullName,
          employeeCode: c.employee.employeeCode,
          projectCode: c.project?.code ?? null,
          explanation: c.explanation,
          recommendedAction: c.recommendedAction,
          detectedAt: c.detectedAt,
        })),
        recentActivities: recentActivities.map((a) => ({
          id: a.id,
          actorEmail: a.actorEmail,
          actorRole: a.actorRole,
          action: a.action,
          entityType: a.entityType,
          summary: a.summary,
          createdAt: a.createdAt,
        })),
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

/**
 * Unified 3D Spatial Universe Snapshot matching `@staffora/shared` WorkforceSnapshotPayload
 */
workforceRouter.get(
  '/spatial',
  requirePermission('spatial:read'),
  asyncHandler(async (req, res) => {
    const currentWeek = startOfIsoWeekUtc(new Date());
    const [settings, departments, teams, projects, employees, assignments] = await Promise.all([
      prisma.organizationSettings.findUnique({ where: { id: 1 } }),
      prisma.department.findMany({ where: { deletedAt: null }, orderBy: { sectorIndex: 'asc' } }),
      prisma.team.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' } }),
      prisma.project.findMany({
        where: { deletedAt: null, status: { in: ['PLANNING', 'ACTIVE', 'ON_HOLD'] } },
        include: { requirements: true, assignments: { where: { status: 'ACTIVE' } } },
      }),
      prisma.employee.findMany({
        where: { deletedAt: null },
        include: {
          skills: { include: { skill: true }, orderBy: [{ isPrimary: 'desc' }, { proficiencyLevel: 'desc' }] },
          capacityRecords: { where: { weekStartDate: currentWeek }, take: 1 },
        },
      }),
      prisma.projectAssignment.findMany({
        where: { status: 'ACTIVE' },
      }),
    ]);

    return res.json({
      data: {
        sourceMode: 'LIVE_API',
        scalePreset: 'STANDARD',
        generatedAt: new Date().toISOString(),
        orgName: settings?.orgName ?? 'Staffora Spatial Enterprise',
        thresholds: {
          availableMaxPct: settings?.availableMaxPct ?? 40,
          sufficientMaxPct: settings?.sufficientMaxPct ?? 75,
          allocatedMaxPct: settings?.allocatedMaxPct ?? 90,
          nearingCapacityMaxPct: settings?.nearingCapacityMaxPct ?? 100,
        },
        departments: departments.map((d, idx) => ({
          id: d.id,
          code: d.code,
          name: d.name,
          leadDisplayName: d.leadDisplayName,
          description: d.description ?? '',
          accentColor: d.accentColor,
          sectorIndex: d.sectorIndex ?? idx,
        })),
        teams: teams.map((t) => ({
          id: t.id,
          code: t.code,
          name: t.name,
          departmentId: t.departmentId,
          focusArea: t.focusArea,
          accentColor: t.accentColor,
        })),
        projects: projects.map((p) => {
          const reqSlots = p.requirements.reduce((acc, r) => acc + r.requiredHeadcount, 0);
          const readinessPct =
            reqSlots > 0 ? Math.min(100, Math.round((p.assignments.length / reqSlots) * 100)) : 100;
          return {
            id: p.id,
            code: p.code,
            name: p.name,
            departmentId: p.departmentId,
            priority: p.priority,
            status: p.status as 'PLANNING' | 'ACTIVE' | 'ON_HOLD',
            accentColor: p.accentColor,
            readinessPct,
          };
        }),
        employees: employees.map((e) => {
          const cap = e.capacityRecords[0];
          const leaveHours = Number(cap?.leaveHours ?? 0) + Number(cap?.holidayHours ?? 0);
          const onLeave =
            e.employmentStatus === 'ON_LEAVE' ||
            e.employmentStatus === 'INACTIVE' ||
            (cap ? Number(cap.netAvailableHours) === 0 : false);
          return {
            id: e.id,
            employeeCode: e.employeeCode,
            displayName: e.fullName,
            departmentId: e.departmentId,
            teamId: e.teamId,
            roleTitle: e.position,
            seniority: e.seniority,
            location: e.location,
            timezone: e.timezone,
            baseWeeklyHours: Number(cap?.baseCapacityHours ?? e.defaultWeeklyHours),
            leaveHours,
            onLeave,
            skills: e.skills.map((s) => ({
              skillId: s.skillId,
              name: s.skill.name,
              category: s.skill.category,
              colorHex: s.skill.colorHex,
              proficiency: s.proficiencyLevel as 1 | 2 | 3 | 4 | 5,
              isPrimary: s.isPrimary,
              verified: s.verificationStatus === 'VERIFIED',
            })),
          };
        }),
        allocations: assignments.map((a) => ({
          id: a.id,
          employeeId: a.employeeId,
          projectId: a.projectId,
          roleOnProject: a.roleOnProject,
          allocationPct: a.allocationPct,
          startDate: toIsoDate(a.startDate),
          endDate: toIsoDate(a.endDate),
        })),
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

/**
 * Workload & Capacity Monitoring (Weekly & Monthly Capacity Timeline)
 */
workforceRouter.get(
  '/capacity',
  requirePermission('capacity:read'),
  asyncHandler(async (req, res) => {
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
    const weeksCount = Math.min(16, Math.max(4, Number(req.query.weeks ?? 8)));
    const startWeek = req.query.from
      ? startOfIsoWeekUtc(parseDateUtc(String(req.query.from)))
      : startOfIsoWeekUtc(new Date());
    const endWeek = addDaysUtc(startWeek, (weeksCount - 1) * 7);

    const [employees, holidays, leaves] = await Promise.all([
      prisma.employee.findMany({
        where: { deletedAt: null, ...(departmentId ? { departmentId } : {}) },
        orderBy: { fullName: 'asc' },
        include: {
          department: { select: { id: true, code: true, name: true, accentColor: true } },
          capacityRecords: {
            where: { weekStartDate: { gte: startWeek, lte: endWeek } },
            orderBy: { weekStartDate: 'asc' },
          },
          assignments: {
            where: { status: 'ACTIVE' },
            include: { project: { select: { id: true, code: true, name: true } } },
          },
        },
      }),
      prisma.holiday.findMany({
        where: { date: { gte: startWeek, lte: addDaysUtc(endWeek, 6) } },
        orderBy: { date: 'asc' },
      }),
      prisma.employeeLeave.findMany({
        where: {
          status: 'APPROVED',
          endDate: { gte: startWeek },
          startDate: { lte: addDaysUtc(endWeek, 6) },
          ...(departmentId ? { employee: { departmentId } } : {}),
        },
        include: { employee: { select: { id: true, fullName: true, employeeCode: true } } },
        orderBy: { startDate: 'asc' },
      }),
    ]);

    const weeks: string[] = [];
    for (let i = 0; i < weeksCount; i++) {
      weeks.push(toIsoDate(addDaysUtc(startWeek, i * 7)));
    }

    const rows = employees.map((emp) => {
      const capByWeek = new Map(emp.capacityRecords.map((c) => [toIsoDate(c.weekStartDate), c]));
      const weeklyBuckets = weeks.map((w) => {
        const rec = capByWeek.get(w);
        const base = Number(rec?.baseCapacityHours ?? emp.defaultWeeklyHours);
        const leave = Number(rec?.leaveHours ?? 0);
        const holiday = Number(rec?.holidayHours ?? 0);
        const net = Number(rec?.netAvailableHours ?? base);
        const allocated = Number(rec?.allocatedHours ?? 0);
        const remaining = Number(rec?.remainingHours ?? net - allocated);
        const utilizationPct = Number(rec?.utilizationPct ?? 0);
        return {
          weekStart: w,
          baseCapacityHours: base,
          leaveHours: leave,
          holidayHours: holiday,
          netAvailableHours: net,
          allocatedHours: allocated,
          remainingHours: remaining,
          utilizationPct,
          statusBand: rec?.statusBand ?? 'AVAILABLE',
        };
      });

      const current = weeklyBuckets[0]!;
      const monthlyAvailableHours = Number(
        weeklyBuckets.slice(0, 4).reduce((acc, b) => acc + b.netAvailableHours, 0).toFixed(1),
      );
      const monthlyAllocatedHours = Number(
        weeklyBuckets.slice(0, 4).reduce((acc, b) => acc + b.allocatedHours, 0).toFixed(1),
      );

      return {
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        position: emp.position,
        employmentStatus: emp.employmentStatus,
        department: emp.department,
        weeklyCapacityHours: current.baseCapacityHours,
        netAvailableHours: current.netAvailableHours,
        allocatedHours: current.allocatedHours,
        remainingHours: current.remainingHours,
        utilizationPct: current.utilizationPct,
        remainingCapacityPct: Math.max(0, Math.round(100 - current.utilizationPct)),
        statusBand: current.statusBand,
        monthlyAvailableHours,
        monthlyAllocatedHours,
        monthlyRemainingHours: Number((monthlyAvailableHours - monthlyAllocatedHours).toFixed(1)),
        activeProjects: emp.assignments.map((a) => ({
          assignmentId: a.id,
          projectCode: a.project.code,
          projectName: a.project.name,
          allocationPct: a.allocationPct,
        })),
        weeks: weeklyBuckets,
      };
    });

    const summary = {
      totalEmployees: rows.length,
      availableCount: rows.filter((r) => r.statusBand === 'AVAILABLE').length,
      partiallyAllocatedCount: rows.filter((r) => r.statusBand === 'PARTIALLY_ALLOCATED').length,
      fullyAllocatedCount: rows.filter((r) => r.statusBand === 'FULLY_ALLOCATED').length,
      overallocatedCount: rows.filter((r) => r.statusBand === 'OVERALLOCATED').length,
      unavailableCount: rows.filter((r) => r.statusBand === 'UNAVAILABLE').length,
      totalWeeklyNetHours: Number(rows.reduce((a, r) => a + r.netAvailableHours, 0).toFixed(1)),
      totalWeeklyAllocatedHours: Number(rows.reduce((a, r) => a + r.allocatedHours, 0).toFixed(1)),
      totalWeeklyRemainingHours: Number(
        rows.reduce((a, r) => a + Math.max(0, r.remainingHours), 0).toFixed(1),
      ),
    };

    return res.json({
      data: {
        weeks,
        summary,
        rows,
        holidays: holidays.map((h) => ({
          id: h.id,
          name: h.name,
          date: toIsoDate(h.date),
          region: h.region,
          hoursDeducted: Number(h.hoursDeducted),
        })),
        upcomingLeaves: leaves.map((l) => ({
          id: l.id,
          employeeId: l.employeeId,
          employeeName: l.employee.fullName,
          employeeCode: l.employee.employeeCode,
          leaveType: l.leaveType,
          startDate: toIsoDate(l.startDate),
          endDate: toIsoDate(l.endDate),
          hoursPerDay: Number(l.hoursPerDay),
          reason: l.reason,
        })),
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

workforceRouter.get(
  '/utilization',
  requirePermission('capacity:read'),
  asyncHandler(async (req, res) => {
    const currentWeek = startOfIsoWeekUtc(new Date());
    const from = addDaysUtc(currentWeek, -21);
    const to = addDaysUtc(currentWeek, 49);
    const records = await prisma.capacityRecord.findMany({
      where: { weekStartDate: { gte: from, lte: to }, employee: { deletedAt: null } },
      include: { employee: { select: { departmentId: true } } },
      orderBy: { weekStartDate: 'asc' },
    });

    const grouped = new Map<string, { net: number; alloc: number; overloaded: number }>();
    for (const r of records) {
      const k = toIsoDate(r.weekStartDate);
      const cur = grouped.get(k) ?? { net: 0, alloc: 0, overloaded: 0 };
      cur.net += Number(r.netAvailableHours);
      cur.alloc += Number(r.allocatedHours);
      if (r.statusBand === 'OVERALLOCATED') cur.overloaded += 1;
      grouped.set(k, cur);
    }

    const data = Array.from(grouped.entries()).map(([weekStart, v]) => ({
      weekStart,
      utilizationPct: v.net > 0 ? Number(((v.alloc / v.net) * 100).toFixed(1)) : 0,
      allocatedHours: Number(v.alloc.toFixed(1)),
      netCapacityHours: Number(v.net.toFixed(1)),
      overloadedCount: v.overloaded,
    }));

    return res.json({
      data,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

// Holidays CRUD (recomputes capacity!)
const holidaySchema = z.object({
  name: z.string().trim().min(2).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  region: z.string().trim().max(64).default('GLOBAL'),
  hoursDeducted: z.coerce.number().min(1).max(12).default(8),
});

workforceRouter.get(
  '/holidays',
  requirePermission('capacity:read'),
  asyncHandler(async (req, res) => {
    const holidays = await prisma.holiday.findMany({ orderBy: { date: 'asc' } });
    return res.json({
      data: holidays.map((h) => ({
        id: h.id,
        name: h.name,
        date: toIsoDate(h.date),
        region: h.region,
        hoursDeducted: Number(h.hoursDeducted),
      })),
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

workforceRouter.post(
  '/holidays',
  requirePermission('capacity:write'),
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const body = holidaySchema.parse(req.body);
    const holiday = await prisma.holiday.create({
      data: {
        name: body.name,
        date: parseDateUtc(body.date),
        region: body.region,
        hoursDeducted: body.hoursDeducted,
      },
    });

    const employees = await prisma.employee.findMany({
      where: { deletedAt: null },
      select: { id: true },
    });
    for (const emp of employees) {
      await recomputeEmployeeCapacityAndConflicts(prisma, emp.id);
    }

    return res.status(201).json({
      data: { ...holiday, date: toIsoDate(holiday.date), hoursDeducted: Number(holiday.hoursDeducted) },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

workforceRouter.delete(
  '/holidays/:id',
  requirePermission('capacity:write'),
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    await prisma.holiday.delete({ where: { id } });
    const employees = await prisma.employee.findMany({ where: { deletedAt: null }, select: { id: true } });
    for (const emp of employees) {
      await recomputeEmployeeCapacityAndConflicts(prisma, emp.id);
    }
    return res.json({
      data: { deleted: true },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
