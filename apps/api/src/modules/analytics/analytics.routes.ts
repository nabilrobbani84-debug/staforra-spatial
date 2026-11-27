import { Router } from 'express';
import { prisma } from '../../lib/prisma.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';
import { addDaysUtc, startOfIsoWeekUtc, toIsoDate } from '../capacity/capacity.engine.js';

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

function escapeCsv(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]!);
  const lines = [
    headers.map(escapeCsv).join(','),
    ...rows.map((r) => headers.map((h) => escapeCsv(r[h])).join(',')),
  ];
  return lines.join('\r\n');
}

async function buildReportDataset(
  reportType: string,
  filters: { departmentId?: string; projectId?: string },
) {
  const currentWeek = startOfIsoWeekUtc(new Date());

  switch (reportType) {
    case 'workforce-utilization': {
      const records = await prisma.capacityRecord.findMany({
        where: {
          weekStartDate: { gte: addDaysUtc(currentWeek, -14), lte: addDaysUtc(currentWeek, 42) },
          employee: { deletedAt: null, ...(filters.departmentId ? { departmentId: filters.departmentId } : {}) },
        },
        orderBy: { weekStartDate: 'asc' },
      });
      const byWeek = new Map<string, { net: number; alloc: number; overloaded: number; count: number }>();
      for (const r of records) {
        const w = toIsoDate(r.weekStartDate);
        const cur = byWeek.get(w) ?? { net: 0, alloc: 0, overloaded: 0, count: 0 };
        cur.net += Number(r.netAvailableHours);
        cur.alloc += Number(r.allocatedHours);
        if (r.statusBand === 'OVERALLOCATED') cur.overloaded++;
        cur.count++;
        byWeek.set(w, cur);
      }
      return Array.from(byWeek.entries()).map(([weekStart, v]) => ({
        weekStart,
        employeeCount: v.count,
        netCapacityHours: Number(v.net.toFixed(1)),
        allocatedHours: Number(v.alloc.toFixed(1)),
        remainingHours: Number(Math.max(0, v.net - v.alloc).toFixed(1)),
        utilizationPct: v.net > 0 ? Number(((v.alloc / v.net) * 100).toFixed(1)) : 0,
        overallocatedEmployees: v.overloaded,
      }));
    }

    case 'employee-allocation': {
      const assignments = await prisma.projectAssignment.findMany({
        where: {
          ...(filters.projectId ? { projectId: filters.projectId } : {}),
          ...(filters.departmentId ? { employee: { departmentId: filters.departmentId } } : {}),
        },
        include: { employee: { include: { department: true } }, project: true },
        orderBy: { startDate: 'desc' },
      });
      return assignments.map((a) => ({
        employeeCode: a.employee.employeeCode,
        employeeName: a.employee.fullName,
        department: a.employee.department.name,
        projectCode: a.project.code,
        projectName: a.project.name,
        roleOnProject: a.roleOnProject,
        allocationPct: a.allocationPct,
        weeklyHours: Number(a.allocatedHoursPerWeek),
        startDate: toIsoDate(a.startDate),
        endDate: toIsoDate(a.endDate),
        status: a.status,
      }));
    }

    case 'department-capacity': {
      const depts = await prisma.department.findMany({
        where: { deletedAt: null, ...(filters.departmentId ? { id: filters.departmentId } : {}) },
        include: {
          employees: {
            where: { deletedAt: null },
            include: { capacityRecords: { where: { weekStartDate: currentWeek }, take: 1 } },
          },
        },
      });
      return depts.map((d) => {
        const net = d.employees.reduce((a, e) => a + Number(e.capacityRecords[0]?.netAvailableHours ?? e.defaultWeeklyHours), 0);
        const alloc = d.employees.reduce((a, e) => a + Number(e.capacityRecords[0]?.allocatedHours ?? 0), 0);
        const over = d.employees.filter((e) => Number(e.capacityRecords[0]?.utilizationPct ?? 0) > 100).length;
        return {
          departmentCode: d.code,
          departmentName: d.name,
          lead: d.leadDisplayName,
          headcount: d.employees.length,
          netWeeklyHours: Number(net.toFixed(1)),
          allocatedWeeklyHours: Number(alloc.toFixed(1)),
          remainingWeeklyHours: Number(Math.max(0, net - alloc).toFixed(1)),
          utilizationPct: net > 0 ? Number(((alloc / net) * 100).toFixed(1)) : 0,
          overallocatedCount: over,
        };
      });
    }

    case 'skill-distribution': {
      const skills = await prisma.skill.findMany({
        where: { isArchived: false },
        include: {
          employeeSkills: {
            where: { employee: { deletedAt: null, ...(filters.departmentId ? { departmentId: filters.departmentId } : {}) } },
          },
          projectRequirements: {
            where: { project: { deletedAt: null, status: { in: ['ACTIVE', 'PLANNING'] } } },
          },
        },
      });
      return skills.map((s) => {
        const count = s.employeeSkills.length;
        const avg = count > 0 ? Number((s.employeeSkills.reduce((a, e) => a + e.proficiencyLevel, 0) / count).toFixed(2)) : 0;
        const verified = s.employeeSkills.filter((e) => e.verificationStatus === 'VERIFIED').length;
        const demand = s.projectRequirements.reduce((a, r) => a + r.requiredHeadcount, 0);
        return {
          skillName: s.name,
          category: s.category,
          supplyCount: count,
          verifiedCount: verified,
          avgProficiency: avg,
          projectDemandSlots: demand,
          surplusOrDeficit: count - demand,
        };
      });
    }

    case 'project-staffing': {
      const projects = await prisma.project.findMany({
        where: {
          deletedAt: null,
          ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
          ...(filters.projectId ? { id: filters.projectId } : {}),
        },
        include: {
          department: true,
          requirements: true,
          assignments: { where: { status: 'ACTIVE' } },
          conflicts: { where: { status: 'OPEN' } },
        },
      });
      return projects.map((p) => {
        const reqSlots = p.requirements.reduce((a, r) => a + r.requiredHeadcount, 0);
        const assigned = p.assignments.length;
        const readinessPct = reqSlots > 0 ? Math.min(100, Math.round((assigned / reqSlots) * 100)) : 100;
        return {
          projectCode: p.code,
          projectName: p.name,
          department: p.department.name,
          status: p.status,
          priority: p.priority,
          requiredSlots: reqSlots,
          assignedCount: assigned,
          readinessPct,
          openConflicts: p.conflicts.length,
          startDate: toIsoDate(p.startDate),
          endDate: toIsoDate(p.endDate),
        };
      });
    }

    case 'overallocation': {
      const records = await prisma.capacityRecord.findMany({
        where: {
          weekStartDate: currentWeek,
          utilizationPct: { gt: 100 },
          employee: { deletedAt: null, ...(filters.departmentId ? { departmentId: filters.departmentId } : {}) },
        },
        include: {
          employee: {
            include: {
              department: true,
              assignments: { where: { status: 'ACTIVE' }, include: { project: true } },
            },
          },
        },
        orderBy: { utilizationPct: 'desc' },
      });
      return records.map((r) => ({
        employeeCode: r.employee.employeeCode,
        employeeName: r.employee.fullName,
        department: r.employee.department.name,
        netAvailableHours: Number(r.netAvailableHours),
        allocatedHours: Number(r.allocatedHours),
        overloadHours: Number(Math.abs(Number(r.remainingHours)).toFixed(1)),
        utilizationPct: Number(r.utilizationPct),
        projects: r.employee.assignments.map((a) => `${a.project.code} (${a.allocationPct}%)`).join('; '),
      }));
    }

    case 'employee-availability': {
      const emps = await prisma.employee.findMany({
        where: { deletedAt: null, ...(filters.departmentId ? { departmentId: filters.departmentId } : {}) },
        include: {
          department: true,
          capacityRecords: { where: { weekStartDate: currentWeek }, take: 1 },
          skills: { include: { skill: true }, where: { isPrimary: true }, take: 1 },
        },
        orderBy: { fullName: 'asc' },
      });
      return emps.map((e) => {
        const c = e.capacityRecords[0];
        const util = Number(c?.utilizationPct ?? 0);
        return {
          employeeCode: e.employeeCode,
          employeeName: e.fullName,
          position: e.position,
          department: e.department.name,
          employmentStatus: e.employmentStatus,
          primarySkill: e.skills[0] ? `${e.skills[0].skill.name} L${e.skills[0].proficiencyLevel}` : 'N/A',
          netAvailableHours: Number(c?.netAvailableHours ?? e.defaultWeeklyHours),
          allocatedHours: Number(c?.allocatedHours ?? 0),
          remainingHours: Number(c?.remainingHours ?? e.defaultWeeklyHours),
          utilizationPct: util,
          availableCapacityPct: Math.max(0, Math.round(100 - util)),
          statusBand: c?.statusBand ?? 'AVAILABLE',
        };
      });
    }

    case 'staffing-requests': {
      const reqs = await prisma.staffingRequest.findMany({
        where: {
          ...(filters.projectId ? { projectId: filters.projectId } : {}),
          ...(filters.departmentId ? { proposedEmployee: { departmentId: filters.departmentId } } : {}),
        },
        include: {
          project: true,
          proposedEmployee: true,
          requestedBy: true,
        },
        orderBy: { createdAt: 'desc' },
      });
      return reqs.map((r) => ({
        requestCode: r.requestCode,
        projectCode: r.project.code,
        employeeCode: r.proposedEmployee.employeeCode,
        employeeName: r.proposedEmployee.fullName,
        roleOnProject: r.roleOnProject,
        requestedAllocationPct: r.requestedAllocationPct,
        projectedUtilizationPct: r.projectedUtilizationPct ? Number(r.projectedUtilizationPct) : null,
        status: r.status,
        requestedBy: r.requestedBy.fullName,
        startDate: toIsoDate(r.startDate),
        endDate: toIsoDate(r.endDate),
        createdAt: r.createdAt.toISOString().slice(0, 10),
      }));
    }

    default:
      return [];
  }
}

analyticsRouter.get(
  '/workforce',
  requirePermission('analytics:read'),
  asyncHandler(async (req, res) => {
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
    const projectId = req.query.projectId ? String(req.query.projectId) : undefined;
    const [utilization, departments, projects, overallocated] = await Promise.all([
      buildReportDataset('workforce-utilization', { departmentId }),
      buildReportDataset('department-capacity', { departmentId }),
      buildReportDataset('project-staffing', { departmentId, projectId }),
      buildReportDataset('overallocation', { departmentId }),
    ]);

    return res.json({
      data: { utilization, departments, projects, overallocated },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

analyticsRouter.get(
  '/capacity',
  requirePermission('analytics:read'),
  asyncHandler(async (req, res) => {
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
    const [availability, departments] = await Promise.all([
      buildReportDataset('employee-availability', { departmentId }),
      buildReportDataset('department-capacity', { departmentId }),
    ]);
    return res.json({
      data: { availability, departments },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

analyticsRouter.get(
  '/skills',
  requirePermission('analytics:read'),
  asyncHandler(async (req, res) => {
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
    const data = await buildReportDataset('skill-distribution', { departmentId });
    return res.json({
      data,
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

analyticsRouter.get(
  '/reports/:reportType',
  requirePermission('analytics:read'),
  asyncHandler(async (req, res) => {
    const reportType = String(req.params.reportType);
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
    const projectId = req.query.projectId ? String(req.query.projectId) : undefined;
    const rows = await buildReportDataset(reportType, { departmentId, projectId });
    return res.json({
      data: { reportType, count: rows.length, rows },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

analyticsRouter.get(
  '/export',
  requirePermission('analytics:export'),
  asyncHandler(async (req, res) => {
    const report = String(req.query.report ?? 'employee-availability');
    const departmentId = req.query.departmentId ? String(req.query.departmentId) : undefined;
    const projectId = req.query.projectId ? String(req.query.projectId) : undefined;
    const rows = await buildReportDataset(report, { departmentId, projectId });
    const csv = toCsv(rows as Array<Record<string, unknown>>);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="staffora-${report}-${new Date().toISOString().slice(0, 10)}.csv"`);
    return res.send(csv);
  }),
);
