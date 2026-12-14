import {
  DEFAULT_WORKFORCE_THRESHOLDS,
  ROLE_META,
  ROLE_PERMISSIONS,
  type AuthUserDTO,
  type RoleCode,
  type WorkforceAllocationRecord,
  type WorkforceEmployeeRecord,
  type WorkforceProjectRecord,
  type WorkforceThresholds,
} from '@staffora/shared';
import { hydrateEmployees } from '@/services/workforce/workforceClassifier';
import { workforceRepository } from '@/services/workforce/workforceService';
import { ApiError } from './api';

const SESSION_KEY = 'staforra_preview_user_email';

interface PreviewUser {
  id: string;
  email: string;
  fullName: string;
  role: RoleCode;
}

const PREVIEW_USERS: PreviewUser[] = [
  { id: 'usr-admin', email: 'admin@staffora.io', fullName: 'Aria Chen', role: 'SUPER_ADMIN' },
  { id: 'usr-hr', email: 'hr@staffora.io', fullName: 'Siti Rahmawati', role: 'HR_ADMIN' },
  { id: 'usr-res', email: 'resource@staffora.io', fullName: 'Marcus Vance', role: 'RESOURCE_MANAGER' },
  { id: 'usr-pm', email: 'pm@staffora.io', fullName: 'Lucas Meyer', role: 'PROJECT_MANAGER' },
  { id: 'usr-dept', email: 'dept@staffora.io', fullName: 'Elena Rostova', role: 'DEPARTMENT_MANAGER' },
  { id: 'usr-emp', email: 'employee@staffora.io', fullName: 'Budi Santoso', role: 'EMPLOYEE' },
];

interface PreviewState {
  orgSettings: {
    orgName: string;
    availableMaxPct: number;
    sufficientMaxPct: number;
    allocatedMaxPct: number;
    nearingCapacityMaxPct: number;
    hardCeilingPct: number;
    defaultWeeklyHours: number;
    approvalSlaHours: number;
  };
  employees: WorkforceEmployeeRecord[];
  allocations: WorkforceAllocationRecord[];
  projects: WorkforceProjectRecord[];
  holidays: Array<{ id: string; name: string; date: string; region: string; hoursDeducted: number }>;
  leaves: Array<{
    id: string;
    employeeId: string;
    leaveType: string;
    startDate: string;
    endDate: string;
    hoursPerDay: number;
    status: string;
    reason: string | null;
  }>;
  resolvedConflictIds: Set<string>;
  acknowledgedConflictIds: Set<string>;
  staffingRequests: Array<{
    id: string;
    requestCode: string;
    status: string;
    roleOnProject: string;
    requestedAllocationPct: number;
    startDate: string;
    endDate: string;
    justification: string;
    projectId: string;
    proposedEmployeeId: string;
    requestedByEmail: string;
    requestedByName: string;
    approvals: Array<{
      id: string;
      stepOrder: number;
      reviewerRoleCode: string;
      action: string;
      comment: string | null;
      createdAt: string;
      reviewer: { fullName: string } | null;
    }>;
    createdAt: string;
  }>;
  notifications: Array<{
    id: string;
    type: string;
    severity: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';
    title: string;
    message: string;
    actionUrl: string | null;
    read: boolean;
    createdAt: string;
  }>;
  notifPrefs: Record<string, boolean>;
  activityLogs: Array<{
    id: string;
    actorEmail: string | null;
    actorRole: string | null;
    action: string;
    entityType: string;
    summary: string;
    createdAt: string;
  }>;
}

const baseSnap = workforceRepository.fetchSnapshot('STANDARD');
const baseDepts = baseSnap.departments;
const baseTeams = baseSnap.teams;
let seq = 500;

function nextIsoWeekDates(count: number): string[] {
  const now = new Date();
  const day = now.getUTCDay() || 7;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (day - 1)));
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(monday.getTime() + i * 7 * 86400000);
    return d.toISOString().slice(0, 10);
  });
}

function createInitialState(): PreviewState {
  const today = new Date().toISOString().slice(0, 10);
  const in45d = new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10);
  const emps = [...baseSnap.employees.slice(0, 28)];
  const projs = [...baseSnap.projects];
  const allocs = [...baseSnap.allocations.filter((a) => emps.some((e) => e.id === a.employeeId))];

  return {
    orgSettings: {
      orgName: 'STAFORRA SPATIAL Enterprise (Firebase Preview)',
      ...DEFAULT_WORKFORCE_THRESHOLDS,
      hardCeilingPct: 120,
      defaultWeeklyHours: 40,
      approvalSlaHours: 48,
    },
    employees: emps,
    allocations: allocs,
    projects: projs,
    holidays: [
      { id: 'hol-1', name: 'Global Engineering Recharge Day', date: new Date(Date.now() + 18 * 86400000).toISOString().slice(0, 10), region: 'GLOBAL', hoursDeducted: 8 },
      { id: 'hol-2', name: 'Regional Public Holiday', date: new Date(Date.now() + 34 * 86400000).toISOString().slice(0, 10), region: 'APAC', hoursDeducted: 8 },
    ],
    leaves: emps
      .filter((e) => e.onLeave)
      .slice(0, 3)
      .map((e, idx) => ({
        id: `lv-${idx + 1}`,
        employeeId: e.id,
        leaveType: 'ANNUAL',
        startDate: today,
        endDate: new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10),
        hoursPerDay: 8,
        status: 'APPROVED',
        reason: 'Scheduled annual leave',
      })),
    resolvedConflictIds: new Set(),
    acknowledgedConflictIds: new Set(),
    staffingRequests: [
      {
        id: 'sr-1',
        requestCode: 'REQ-2026-0001',
        status: 'PENDING',
        roleOnProject: 'Senior Spatial Engineer',
        requestedAllocationPct: 40,
        startDate: today,
        endDate: in45d,
        justification: 'Accelerate 3-floor digital twin shader optimization milestone.',
        projectId: projs[0]!.id,
        proposedEmployeeId: emps[2]!.id,
        requestedByEmail: 'pm@staffora.io',
        requestedByName: 'Lucas Meyer',
        approvals: [],
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        id: 'sr-2',
        requestCode: 'REQ-2026-0002',
        status: 'UNDER_REVIEW',
        roleOnProject: 'Cloud Security Architect',
        requestedAllocationPct: 30,
        startDate: today,
        endDate: in45d,
        justification: 'Zero-trust RBAC audit readiness for enterprise rollout.',
        projectId: projs[2]?.id ?? projs[0]!.id,
        proposedEmployeeId: emps[5]!.id,
        requestedByEmail: 'pm@staffora.io',
        requestedByName: 'Lucas Meyer',
        approvals: [
          {
            id: 'ap-1',
            stepOrder: 1,
            reviewerRoleCode: 'RESOURCE_MANAGER',
            action: 'REVIEWED',
            comment: 'Capacity headroom confirmed in Q4 timeline.',
            createdAt: new Date(Date.now() - 36000000).toISOString(),
            reviewer: { fullName: 'Marcus Vance' },
          },
        ],
        createdAt: new Date(Date.now() - 172800000).toISOString(),
      },
    ],
    notifications: [
      {
        id: 'ntf-1',
        type: 'ALLOCATION_CONFLICT',
        severity: 'CRITICAL',
        title: 'Overallocation Alert Detected',
        message: 'Multiple active project assignments exceed 100% weekly capacity.',
        actionUrl: '/conflicts',
        read: false,
        createdAt: new Date(Date.now() - 1800000).toISOString(),
      },
      {
        id: 'ntf-2',
        type: 'STAFFING_REQUEST',
        severity: 'INFO',
        title: 'New Staffing Request REQ-2026-0001',
        message: 'Lucas Meyer requested 40% allocation on PRJ-ORION.',
        actionUrl: '/staffing',
        read: false,
        createdAt: new Date(Date.now() - 7200000).toISOString(),
      },
    ],
    notifPrefs: {
      staffingRequest: true,
      approvalStatus: true,
      capacityWarning: true,
      allocationConflict: true,
      projectChange: true,
      employeeChange: true,
      upcomingEndDate: true,
    },
    activityLogs: [
      {
        id: 'act-1',
        actorEmail: 'pm@staffora.io',
        actorRole: 'PROJECT_MANAGER',
        action: 'STAFFING_REQUEST_CREATED',
        entityType: 'STAFFING_REQUEST',
        summary: 'Submitted REQ-2026-0001 for Orion Digital Twin v3 (40%).',
        createdAt: new Date(Date.now() - 3600000).toISOString(),
      },
      {
        id: 'act-2',
        actorEmail: 'admin@staffora.io',
        actorRole: 'SUPER_ADMIN',
        action: 'SPATIAL_PREVIEW_INIT',
        entityType: 'SYSTEM',
        summary: 'Initialized Firebase Hosting interactive client preview dataset (28 employees).',
        createdAt: new Date(Date.now() - 7200000).toISOString(),
      },
    ],
  };
}

const state = createInitialState();

function getThresholds(): WorkforceThresholds {
  return {
    availableMaxPct: state.orgSettings.availableMaxPct,
    sufficientMaxPct: state.orgSettings.sufficientMaxPct,
    allocatedMaxPct: state.orgSettings.allocatedMaxPct,
    nearingCapacityMaxPct: state.orgSettings.nearingCapacityMaxPct,
  };
}

function getHydrated() {
  return hydrateEmployees(state.employees, state.allocations, state.projects, getThresholds());
}

function buildAuthUser(u: PreviewUser): AuthUserDTO {
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    status: 'ACTIVE',
    roles: [u.role],
    permissions: [...ROLE_PERMISSIONS[u.role]],
    employeeId: state.employees[0]?.id ?? null,
    departmentId: baseDepts[0]?.id ?? null,
    preferences: {},
  };
}

function getCurrentUser(): PreviewUser | null {
  const email = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_KEY) : null;
  if (!email) return null;
  return PREVIEW_USERS.find((u) => u.email === email) ?? PREVIEW_USERS[0]!;
}

function buildConflicts() {
  const hydrated = getHydrated();
  const deptById = new Map(baseDepts.map((d) => [d.id, d]));
  const today = new Date().toISOString().slice(0, 10);
  const in30 = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  return hydrated
    .filter((e) => e.visualState === 'OVERALLOCATED' || e.visualState === 'NEARING_CAPACITY')
    .map((e) => {
      const id = `cfl-${e.id}`;
      const status = state.resolvedConflictIds.has(id)
        ? 'RESOLVED'
        : state.acknowledgedConflictIds.has(id)
          ? 'ACKNOWLEDGED'
          : 'OPEN';
      const firstAlloc = e.allocations[0];
      return {
        id,
        conflictType: e.workloadPct > 100 ? 'OVERALLOCATION' : 'INSUFFICIENT_CAPACITY',
        severity: (e.workloadPct > 110 ? 'CRITICAL' : e.workloadPct > 100 ? 'HIGH' : 'MEDIUM') as
          | 'LOW'
          | 'MEDIUM'
          | 'HIGH'
          | 'CRITICAL',
        status,
        startDate: firstAlloc?.startDate ?? today,
        endDate: firstAlloc?.endDate ?? in30,
        peakUtilizationPct: e.workloadPct,
        explanation: `${e.displayName} is allocated at ${e.workloadPct}% (${e.allocatedHours}h / ${e.netAvailableHours}h weekly net capacity).`,
        recommendedAction: 'Scale down overlapping assignment percentage or swap with an available peer.',
        resolutionNote: status === 'RESOLVED' ? 'Rebalanced interactively in preview session.' : null,
        employee: {
          id: e.id,
          employeeCode: e.employeeCode,
          fullName: e.displayName,
          position: e.roleTitle,
          departmentName: deptById.get(e.departmentId)?.name ?? 'Enterprise',
        },
        project: firstAlloc
          ? { id: firstAlloc.projectId, code: firstAlloc.projectCode, name: firstAlloc.projectName }
          : null,
        involvedAssignments: e.allocations.map((a) => ({
          id: a.id,
          projectCode: a.projectCode,
          projectName: a.projectName,
          roleOnProject: a.roleOnProject,
          allocationPct: a.allocationPct,
        })),
      };
    });
}

function getAllSkillsCatalog() {
  const hydrated = getHydrated();
  const map = new Map<
    string,
    {
      id: string;
      name: string;
      category: string;
      colorHex: string;
      supplyCount: number;
      verifiedCount: number;
      totalProf: number;
    }
  >();
  for (const emp of hydrated) {
    for (const sk of emp.skills) {
      const cur = map.get(sk.skillId) ?? {
        id: sk.skillId,
        name: sk.name,
        category: sk.category,
        colorHex: sk.colorHex,
        supplyCount: 0,
        verifiedCount: 0,
        totalProf: 0,
      };
      cur.supplyCount += 1;
      if (sk.verified) cur.verifiedCount += 1;
      cur.totalProf += sk.proficiency;
      map.set(sk.skillId, cur);
    }
  }
  return Array.from(map.values()).map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category,
    colorHex: s.colorHex,
    supplyCount: s.supplyCount,
    verifiedCount: s.verifiedCount,
    avgProficiency: Number((s.totalProf / Math.max(1, s.supplyCount)).toFixed(1)),
    demandHeadcount: Math.max(1, Math.round(s.supplyCount * 0.7)),
    relatedProjects: state.projects.slice(0, 2).map((p) => ({ id: p.id, code: p.code, name: p.name })),
  }));
}

export async function handleStaticPreviewRequest<T>(
  rawPath: string,
  method: string,
  bodyRaw?: unknown,
): Promise<T> {
  const url = new URL(rawPath, 'https://preview.local');
  const path = url.pathname;
  const params = url.searchParams;
  const body = (typeof bodyRaw === 'string' && bodyRaw ? JSON.parse(bodyRaw) : bodyRaw ?? {}) as Record<
    string,
    unknown
  >;
  const meta = { requestId: `preview-${++seq}`, timestamp: new Date().toISOString() };

  // ========================= AUTH =========================
  if (path === '/api/auth/login' && method === 'POST') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const u = PREVIEW_USERS.find((p) => p.email === email) ?? PREVIEW_USERS[0]!;
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_KEY, u.email);
    return { data: { user: buildAuthUser(u), accessToken: `preview-jwt-${u.id}` }, meta } as T;
  }
  if (path === '/api/auth/register' && method === 'POST') {
    const email = String(body.email ?? 'member@staffora.io').trim().toLowerCase();
    const fullName = String(body.fullName ?? 'New Team Member');
    const custom: PreviewUser = { id: `usr-${++seq}`, email, fullName, role: 'EMPLOYEE' };
    PREVIEW_USERS.push(custom);
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_KEY, custom.email);
    return { data: { user: buildAuthUser(custom), accessToken: `preview-jwt-${custom.id}` }, meta } as T;
  }
  if (path === '/api/auth/refresh' && method === 'POST') {
    const u = getCurrentUser();
    if (!u) throw new ApiError(401, 'UNAUTHORIZED', 'Preview session not active.');
    return { data: { user: buildAuthUser(u), accessToken: `preview-jwt-${u.id}` }, meta } as T;
  }
  if (path === '/api/auth/logout' && method === 'POST') {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(SESSION_KEY);
    return { data: { loggedOut: true }, meta } as T;
  }
  if (path === '/api/auth/me' && method === 'GET') {
    const u = getCurrentUser() ?? PREVIEW_USERS[0]!;
    return { data: buildAuthUser(u), meta } as T;
  }

  // ========================= WORKFORCE & SPATIAL =========================
  if (path === '/api/workforce/spatial' && method === 'GET') {
    return {
      data: {
        sourceMode: 'MOCK_ADAPTER',
        scalePreset: 'STANDARD',
        generatedAt: new Date().toISOString(),
        orgName: state.orgSettings.orgName,
        thresholds: getThresholds(),
        departments: baseDepts,
        teams: baseTeams,
        projects: state.projects,
        employees: state.employees,
        allocations: state.allocations,
      },
      meta,
    } as T;
  }

  if (path === '/api/workforce/overview' && method === 'GET') {
    const deptFilter = params.get('departmentId');
    const projFilter = params.get('projectId');
    let hydrated = getHydrated();
    if (deptFilter) hydrated = hydrated.filter((e) => e.departmentId === deptFilter);
    if (projFilter) hydrated = hydrated.filter((e) => e.allocations.some((a) => a.projectId === projFilter));

    const totalNet = hydrated.reduce((a, e) => a + e.netAvailableHours, 0);
    const totalAlloc = hydrated.reduce((a, e) => a + e.allocatedHours, 0);
    const overallocated = hydrated.filter((e) => e.visualState === 'OVERALLOCATED').length;
    const availableCount = hydrated.filter((e) => e.visualState === 'AVAILABLE').length;
    const conflicts = buildConflicts().filter((c) => c.status !== 'RESOLVED');
    const weeks = nextIsoWeekDates(8);

    const departmentPerformance = baseDepts.map((d) => {
      const members = hydrated.filter((e) => e.departmentId === d.id);
      const net = members.reduce((s, m) => s + m.netAvailableHours, 0);
      const alloc = members.reduce((s, m) => s + m.allocatedHours, 0);
      return {
        id: d.id,
        code: d.code,
        name: d.name,
        accentColor: d.accentColor,
        headcount: members.length,
        allocatedHours: Number(alloc.toFixed(1)),
        availableHours: Number(Math.max(0, net - alloc).toFixed(1)),
        netCapacityHours: Number(net.toFixed(1)),
        utilizationPct: net > 0 ? Number(((alloc / net) * 100).toFixed(1)) : 0,
        overallocatedCount: members.filter((m) => m.visualState === 'OVERALLOCATED').length,
      };
    });

    const catMap = new Map<string, { category: string; count: number; totalProf: number }>();
    for (const e of hydrated) {
      for (const sk of e.skills) {
        const c = catMap.get(sk.category) ?? { category: sk.category, count: 0, totalProf: 0 };
        c.count += 1;
        c.totalProf += sk.proficiency;
        catMap.set(sk.category, c);
      }
    }

    const baseUtil = totalNet > 0 ? (totalAlloc / totalNet) * 100 : 0;
    return {
      data: {
        kpis: {
          totalEmployees: hydrated.length,
          activeProjects: state.projects.filter((p) => p.status === 'ACTIVE').length,
          planningProjects: state.projects.filter((p) => p.status === 'PLANNING').length,
          availableCapacityHours: Number(Math.max(0, totalNet - totalAlloc).toFixed(1)),
          allocatedCapacityHours: Number(totalAlloc.toFixed(1)),
          totalNetCapacityHours: Number(totalNet.toFixed(1)),
          overallUtilizationPct: Number(baseUtil.toFixed(1)),
          overallocatedEmployees: overallocated,
          availableEmployees: availableCount,
          pendingStaffingRequests: state.staffingRequests.filter((r) => r.status === 'PENDING' || r.status === 'UNDER_REVIEW').length,
          openConflictsCount: conflicts.length,
        },
        thresholds: getThresholds(),
        utilizationTrend: weeks.map((w, idx) => {
          const factor = 0.94 + Math.sin(idx * 0.7) * 0.08;
          const u = Number(Math.min(110, Math.max(25, baseUtil * factor)).toFixed(1));
          return {
            weekStart: w,
            utilizationPct: u,
            allocatedHours: Number((totalAlloc * factor).toFixed(1)),
            availableHours: Number(Math.max(0, totalNet - totalAlloc * factor).toFixed(1)),
          };
        }),
        departmentPerformance,
        projectAllocationOverview: state.projects.map((p) => {
          const pAllocs = state.allocations.filter((a) => a.projectId === p.id);
          const dept = baseDepts.find((d) => d.id === p.departmentId);
          return {
            id: p.id,
            code: p.code,
            name: p.name,
            status: p.status,
            priority: p.priority,
            accentColor: p.accentColor,
            departmentName: dept?.name ?? 'Enterprise',
            assignedCount: pAllocs.length,
            requiredSlots: Math.max(pAllocs.length + 1, 5),
            readinessPct: p.readinessPct,
            totalWeeklyHours: Number(pAllocs.reduce((s, a) => s + (a.allocationPct / 100) * 40, 0).toFixed(1)),
          };
        }),
        skillDistribution: Array.from(catMap.values()).map((c) => ({
          category: c.category,
          count: c.count,
          avgProficiency: Number((c.totalProf / Math.max(1, c.count)).toFixed(1)),
        })),
        alerts: conflicts.slice(0, 8).map((c) => ({
          id: c.id,
          type: c.conflictType,
          severity: c.severity,
          employeeName: c.employee.fullName,
          employeeCode: c.employee.employeeCode,
          projectCode: c.project?.code ?? null,
          explanation: c.explanation,
          recommendedAction: c.recommendedAction,
        })),
        recentActivities: state.activityLogs,
      },
      meta,
    } as T;
  }

  if (path === '/api/workforce/capacity' && method === 'GET') {
    const deptFilter = params.get('departmentId');
    const weeksCount = Number(params.get('weeks') ?? 8);
    const weeks = nextIsoWeekDates(weeksCount);
    const deptById = new Map(baseDepts.map((d) => [d.id, d]));
    let hydrated = getHydrated();
    if (deptFilter) hydrated = hydrated.filter((e) => e.departmentId === deptFilter);

    const rows = hydrated.map((e) => {
      const dept = deptById.get(e.departmentId)!;
      const band = e.onLeave
        ? 'UNAVAILABLE'
        : e.workloadPct > 100
          ? 'OVERALLOCATED'
          : e.workloadPct >= 90
            ? 'FULLY_ALLOCATED'
            : e.workloadPct > 40
              ? 'PARTIALLY_ALLOCATED'
              : 'AVAILABLE';
      return {
        employeeId: e.id,
        employeeCode: e.employeeCode,
        fullName: e.displayName,
        position: e.roleTitle,
        employmentStatus: e.onLeave ? 'ON_LEAVE' : 'ACTIVE',
        department: { id: dept.id, code: dept.code, name: dept.name, accentColor: dept.accentColor },
        weeklyCapacityHours: e.baseWeeklyHours,
        netAvailableHours: e.netAvailableHours,
        allocatedHours: e.allocatedHours,
        remainingHours: e.remainingHours,
        utilizationPct: e.workloadPct,
        remainingCapacityPct: e.remainingCapacityPct,
        statusBand: band,
        monthlyAvailableHours: Number((e.netAvailableHours * 4).toFixed(1)),
        monthlyAllocatedHours: Number((e.allocatedHours * 4).toFixed(1)),
        monthlyRemainingHours: Number(((e.netAvailableHours - e.allocatedHours) * 4).toFixed(1)),
        weeks: weeks.map((w) => ({
          weekStart: w,
          netAvailableHours: e.netAvailableHours,
          allocatedHours: e.allocatedHours,
          remainingHours: e.remainingHours,
          leaveHours: e.leaveHours,
          holidayHours: 0,
          utilizationPct: e.workloadPct,
          statusBand: band,
        })),
      };
    });

    return {
      data: {
        weeks,
        summary: {
          totalEmployees: rows.length,
          availableCount: rows.filter((r) => r.statusBand === 'AVAILABLE').length,
          partiallyAllocatedCount: rows.filter((r) => r.statusBand === 'PARTIALLY_ALLOCATED').length,
          fullyAllocatedCount: rows.filter((r) => r.statusBand === 'FULLY_ALLOCATED').length,
          overallocatedCount: rows.filter((r) => r.statusBand === 'OVERALLOCATED').length,
          unavailableCount: rows.filter((r) => r.statusBand === 'UNAVAILABLE').length,
          totalWeeklyNetHours: Number(rows.reduce((s, r) => s + r.netAvailableHours, 0).toFixed(1)),
          totalWeeklyAllocatedHours: Number(rows.reduce((s, r) => s + r.allocatedHours, 0).toFixed(1)),
          totalWeeklyRemainingHours: Number(rows.reduce((s, r) => s + Math.max(0, r.remainingHours), 0).toFixed(1)),
        },
        rows,
        holidays: state.holidays,
        upcomingLeaves: state.leaves.map((l) => {
          const emp = state.employees.find((e) => e.id === l.employeeId);
          return {
            ...l,
            employeeName: emp?.displayName ?? 'Team Member',
            employeeCode: emp?.employeeCode ?? 'EMP',
          };
        }),
      },
      meta,
    } as T;
  }

  if (path === '/api/workforce/holidays' && method === 'POST') {
    const hol = {
      id: `hol-${++seq}`,
      name: String(body.name ?? 'Company Holiday'),
      date: String(body.date ?? new Date().toISOString().slice(0, 10)),
      region: String(body.region ?? 'GLOBAL'),
      hoursDeducted: Number(body.hoursDeducted ?? 8),
    };
    state.holidays.push(hol);
    return { data: hol, meta } as T;
  }
  if (path.startsWith('/api/workforce/holidays/') && method === 'DELETE') {
    const id = path.split('/').pop()!;
    state.holidays = state.holidays.filter((h) => h.id !== id);
    return { data: { deleted: true }, meta } as T;
  }

  // ========================= DEPARTMENTS =========================
  if (path === '/api/departments' && method === 'GET') {
    return {
      data: baseDepts.map((d) => ({
        ...d,
        teams: baseTeams.filter((t) => t.departmentId === d.id).map((t) => ({ id: t.id, name: t.name })),
      })),
      meta,
    } as T;
  }

  // ========================= EMPLOYEES =========================
  if (path === '/api/employees' && method === 'GET') {
    const search = (params.get('search') ?? '').toLowerCase();
    const deptFilter = params.get('departmentId');
    const statusFilter = params.get('status');
    const page = Number(params.get('page') ?? 1);
    const limit = Number(params.get('limit') ?? 12);
    const deptById = new Map(baseDepts.map((d) => [d.id, d]));
    const teamById = new Map(baseTeams.map((t) => [t.id, t]));

    let rows = getHydrated().map((e) => ({
      id: e.id,
      employeeCode: e.employeeCode,
      fullName: e.displayName,
      email: `${e.displayName.toLowerCase().replace(/[^a-z]+/g, '.')}@staffora.io`,
      position: e.roleTitle,
      seniority: e.seniority,
      employmentStatus: e.onLeave ? 'ON_LEAVE' : 'ACTIVE',
      departmentId: e.departmentId,
      departmentName: deptById.get(e.departmentId)?.name ?? 'Enterprise',
      departmentColor: deptById.get(e.departmentId)?.accentColor ?? '#43D9FF',
      teamId: e.teamId,
      teamName: teamById.get(e.teamId)?.name ?? 'Core',
      location: e.location,
      joinDate: '2024-03-15',
      defaultWeeklyHours: e.baseWeeklyHours,
      currentWorkloadPct: e.workloadPct,
      availableCapacityPct: e.remainingCapacityPct,
      remainingHours: e.remainingHours,
      capacityStatus: e.visualState,
      openConflictCount: e.visualState === 'OVERALLOCATED' ? 1 : 0,
      skills: e.skills.map((s) => ({
        skillId: s.skillId,
        name: s.name,
        proficiencyLevel: s.proficiency,
        isPrimary: s.isPrimary,
      })),
    }));

    if (search) {
      rows = rows.filter(
        (r) =>
          r.fullName.toLowerCase().includes(search) ||
          r.employeeCode.toLowerCase().includes(search) ||
          r.position.toLowerCase().includes(search),
      );
    }
    if (deptFilter) rows = rows.filter((r) => r.departmentId === deptFilter);
    if (statusFilter) rows = rows.filter((r) => r.employmentStatus === statusFilter);

    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const slice = rows.slice((page - 1) * limit, page * limit);
    return { data: slice, meta: { ...meta, page, total, totalPages } } as T;
  }

  if (path === '/api/employees' && method === 'POST') {
    const newId = `emp-preview-${++seq}`;
    const deptId = String(body.departmentId || baseDepts[0]!.id);
    const teamId = String(body.teamId || baseTeams.find((t) => t.departmentId === deptId)?.id || baseTeams[0]!.id);
    const created: WorkforceEmployeeRecord = {
      id: newId,
      employeeCode: `EMP-${1100 + seq}`,
      displayName: String(body.fullName ?? 'New Specialist'),
      departmentId: deptId,
      teamId,
      roleTitle: String(body.position ?? 'Senior Engineer'),
      seniority: (String(body.seniority ?? 'Senior') as WorkforceEmployeeRecord['seniority']),
      location: String(body.location ?? 'Remote'),
      timezone: 'UTC+07:00',
      baseWeeklyHours: Number(body.defaultWeeklyHours ?? 40),
      leaveHours: 0,
      onLeave: body.employmentStatus === 'ON_LEAVE',
      skills: [
        {
          skillId: 'sk-ts',
          name: 'TypeScript',
          category: 'Engineering',
          colorHex: '#38BDF8',
          proficiency: 4,
          isPrimary: true,
          verified: true,
        },
      ],
    };
    state.employees.unshift(created);
    return { data: created, meta } as T;
  }

  const empMatch = path.match(/^\/api\/employees\/([^/]+)$/);
  if (empMatch) {
    const id = empMatch[1]!;
    if (method === 'GET') {
      const emp = getHydrated().find((e) => e.id === id);
      if (!emp) throw new ApiError(404, 'NOT_FOUND', 'Employee not found.');
      const dept = baseDepts.find((d) => d.id === emp.departmentId)!;
      const team = baseTeams.find((t) => t.id === emp.teamId)!;
      const weeks = nextIsoWeekDates(6);
      return {
        data: {
          id: emp.id,
          employeeCode: emp.employeeCode,
          fullName: emp.displayName,
          email: `${emp.displayName.toLowerCase().replace(/[^a-z]+/g, '.')}@staffora.io`,
          position: emp.roleTitle,
          seniority: emp.seniority,
          employmentStatus: emp.onLeave ? 'ON_LEAVE' : 'ACTIVE',
          location: emp.location,
          timezone: emp.timezone,
          joinDate: '2024-02-01',
          defaultWeeklyHours: emp.baseWeeklyHours,
          bio: `${emp.seniority} ${emp.roleTitle} inside ${dept.name} (${team.name}).`,
          department: { id: dept.id, code: dept.code, name: dept.name, accentColor: dept.accentColor },
          team: { id: team.id, code: team.code, name: team.name },
          currentCapacity: {
            baseCapacityHours: emp.baseWeeklyHours,
            leaveHours: emp.leaveHours,
            holidayHours: 0,
            netAvailableHours: emp.netAvailableHours,
            allocatedHours: emp.allocatedHours,
            remainingHours: emp.remainingHours,
            utilizationPct: emp.workloadPct,
            statusBand: emp.visualState,
          },
          skills: emp.skills.map((s) => ({
            id: `${emp.id}-${s.skillId}`,
            skillId: s.skillId,
            name: s.name,
            category: s.category,
            colorHex: s.colorHex,
            proficiencyLevel: s.proficiency,
            yearsExperience: s.proficiency + 1,
            isPrimary: s.isPrimary,
            verificationStatus: s.verified ? 'VERIFIED' : 'SELF_REPORTED',
          })),
          workingSchedules: [
            { id: 'ws-1', effectiveFrom: '2024-02-01', hoursPerWeek: emp.baseWeeklyHours, notes: 'Standard full-time' },
          ],
          leaves: state.leaves.filter((l) => l.employeeId === emp.id),
          assignments: emp.allocations.map((a) => ({
            id: a.id,
            projectId: a.projectId,
            projectCode: a.projectCode,
            projectName: a.projectName,
            roleOnProject: a.roleOnProject,
            allocationPct: a.allocationPct,
            allocatedHoursPerWeek: Number(((a.allocationPct / 100) * emp.baseWeeklyHours).toFixed(1)),
            startDate: a.startDate,
            endDate: a.endDate,
            status: 'ACTIVE',
          })),
          capacityTimeline: weeks.map((w) => ({
            weekStartDate: w,
            netAvailableHours: emp.netAvailableHours,
            allocatedHours: emp.allocatedHours,
            remainingHours: emp.remainingHours,
            utilizationPct: emp.workloadPct,
            statusBand: emp.visualState,
          })),
          history: state.activityLogs.slice(0, 5),
        },
        meta,
      } as T;
    }
    if (method === 'PATCH') {
      state.employees = state.employees.map((e) =>
        e.id === id
          ? {
              ...e,
              displayName: body.fullName ? String(body.fullName) : e.displayName,
              roleTitle: body.position ? String(body.position) : e.roleTitle,
              onLeave:
                body.employmentStatus !== undefined
                  ? body.employmentStatus === 'ON_LEAVE'
                  : e.onLeave,
            }
          : e,
      );
      return { data: { updated: true }, meta } as T;
    }
    if (method === 'DELETE') {
      state.employees = state.employees.filter((e) => e.id !== id);
      state.allocations = state.allocations.filter((a) => a.employeeId !== id);
      return { data: { deleted: true }, meta } as T;
    }
  }

  // Employee skills / leaves mutations
  if (path.match(/^\/api\/employees\/[^/]+\/skills/) && (method === 'POST' || method === 'DELETE')) {
    return { data: { ok: true }, meta } as T;
  }
  if (path.match(/^\/api\/employees\/[^/]+\/leaves$/) && method === 'POST') {
    const empId = path.split('/')[3]!;
    state.leaves.push({
      id: `lv-${++seq}`,
      employeeId: empId,
      leaveType: String(body.leaveType ?? 'ANNUAL'),
      startDate: String(body.startDate ?? new Date().toISOString().slice(0, 10)),
      endDate: String(body.endDate ?? new Date().toISOString().slice(0, 10)),
      hoursPerDay: Number(body.hoursPerDay ?? 8),
      status: 'APPROVED',
      reason: body.reason ? String(body.reason) : null,
    });
    return { data: { ok: true }, meta } as T;
  }

  // ========================= SKILLS =========================
  if (path === '/api/skills' && method === 'GET') {
    const cat = params.get('category');
    let list = getAllSkillsCatalog();
    if (cat) list = list.filter((s) => s.category === cat);
    return { data: list, meta } as T;
  }
  if (path === '/api/skills' && method === 'POST') {
    return { data: { id: `sk-${++seq}`, ...body }, meta } as T;
  }
  if (path === '/api/skills/matrix' && method === 'GET') {
    const deptFilter = params.get('departmentId');
    const cat = params.get('category');
    const deptById = new Map(baseDepts.map((d) => [d.id, d]));
    let skills = getAllSkillsCatalog();
    if (cat) skills = skills.filter((s) => s.category === cat);
    let emps = getHydrated();
    if (deptFilter) emps = emps.filter((e) => e.departmentId === deptFilter);
    return {
      data: {
        skills: skills.map((s) => ({ id: s.id, name: s.name, category: s.category, colorHex: s.colorHex })),
        rows: emps.map((e) => {
          const dept = deptById.get(e.departmentId)!;
          const cells: Record<string, { proficiency: number; verified: boolean; isPrimary: boolean }> = {};
          e.skills.forEach((sk) => {
            cells[sk.skillId] = { proficiency: sk.proficiency, verified: sk.verified, isPrimary: sk.isPrimary };
          });
          return {
            employeeId: e.id,
            employeeCode: e.employeeCode,
            fullName: e.displayName,
            position: e.roleTitle,
            department: { id: dept.id, code: dept.code, name: dept.name },
            cells,
          };
        }),
      },
      meta,
    } as T;
  }
  if (path === '/api/skills/gap-analysis' && method === 'GET') {
    const catalog = getAllSkillsCatalog().slice(0, 6);
    return {
      data: catalog.map((sk, idx) => {
        const proj = state.projects[idx % state.projects.length]!;
        return {
          requirementId: `req-gap-${idx}`,
          project: { id: proj.id, code: proj.code, name: proj.name, priority: proj.priority },
          skillName: sk.name,
          skillCategory: sk.category,
          roleLabel: `Senior ${sk.name} Specialist`,
          minProficiency: 4,
          requiredHeadcount: 3,
          assignedCount: idx % 2 === 0 ? 2 : 3,
          openSlots: idx % 2 === 0 ? 1 : 0,
          qualifiedEmployeesCount: sk.supplyCount,
          deficit: idx % 2 === 0 ? 1 : 0,
          riskLevel: idx % 2 === 0 ? 'MEDIUM' : 'LOW',
        };
      }),
      meta,
    } as T;
  }

  // ========================= PROJECTS & ALLOCATIONS =========================
  if (path === '/api/projects' && method === 'GET') {
    const search = (params.get('search') ?? '').toLowerCase();
    const statusFilter = params.get('status');
    const deptById = new Map(baseDepts.map((d) => [d.id, d]));
    let list = state.projects.map((p) => {
      const dept = deptById.get(p.departmentId) ?? baseDepts[0]!;
      const pAllocs = state.allocations.filter((a) => a.projectId === p.id);
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        description: `Strategic initiative managed by ${dept.name}.`,
        clientName: 'Internal Enterprise',
        status: p.status,
        priority: p.priority,
        accentColor: p.accentColor,
        startDate: '2026-01-15',
        endDate: '2026-12-30',
        requiredSlots: Math.max(pAllocs.length + 1, 5),
        assignedCount: pAllocs.length,
        readinessPct: p.readinessPct,
        allocatedHoursPerWeek: Number(pAllocs.reduce((s, a) => s + (a.allocationPct / 100) * 40, 0).toFixed(1)),
        openConflictsCount: 0,
        pendingRequestsCount: state.staffingRequests.filter((r) => r.projectId === p.id && r.status === 'PENDING').length,
        department: { id: dept.id, code: dept.code, name: dept.name },
      };
    });
    if (search) list = list.filter((p) => p.name.toLowerCase().includes(search) || p.code.toLowerCase().includes(search));
    if (statusFilter) list = list.filter((p) => p.status === statusFilter);
    return { data: list, meta } as T;
  }

  if (path === '/api/projects' && method === 'POST') {
    const proj: WorkforceProjectRecord = {
      id: `prj-${++seq}`,
      code: String(body.code ?? `PRJ-${seq}`).toUpperCase(),
      name: String(body.name ?? 'New Enterprise Initiative'),
      departmentId: String(body.departmentId ?? baseDepts[0]!.id),
      priority: (String(body.priority ?? 'HIGH') as WorkforceProjectRecord['priority']),
      status: (String(body.status ?? 'PLANNING') as WorkforceProjectRecord['status']),
      accentColor: String(body.accentColor ?? '#43D9FF'),
      readinessPct: 20,
    };
    state.projects.unshift(proj);
    return { data: proj, meta } as T;
  }

  const projDetailMatch = path.match(/^\/api\/projects\/([^/]+)$/);
  if (projDetailMatch && method === 'GET') {
    const id = projDetailMatch[1]!;
    const proj = state.projects.find((p) => p.id === id);
    if (!proj) throw new ApiError(404, 'NOT_FOUND', 'Project not found.');
    const dept = baseDepts.find((d) => d.id === proj.departmentId) ?? baseDepts[0]!;
    const deptById = new Map(baseDepts.map((d) => [d.id, d]));
    const pAllocs = state.allocations.filter((a) => a.projectId === proj.id);
    const catalog = getAllSkillsCatalog();
    return {
      data: {
        id: proj.id,
        code: proj.code,
        name: proj.name,
        description: `Enterprise spatial delivery program under ${dept.name}.`,
        clientName: 'Internal Enterprise',
        status: proj.status,
        priority: proj.priority,
        startDate: '2026-01-15',
        endDate: '2026-12-30',
        budgetHours: 1600,
        department: { id: dept.id, code: dept.code, name: dept.name },
        requirements: catalog.slice(0, 3).map((sk, idx) => ({
          id: `req-${proj.id}-${idx}`,
          skillId: sk.id,
          skillName: sk.name,
          roleLabel: `${sk.name} Lead`,
          minProficiency: 3,
          requiredHeadcount: 2,
          fulfilledCount: Math.min(2, pAllocs.length),
          requestedAllocationPct: 40,
          startDate: '2026-02-01',
          endDate: '2026-12-15',
          isMandatory: idx === 0,
        })),
        assignments: pAllocs.map((a) => {
          const emp = state.employees.find((e) => e.id === a.employeeId);
          return {
            id: a.id,
            employeeId: a.employeeId,
            employeeName: emp?.displayName ?? 'Team Member',
            employeeCode: emp?.employeeCode ?? 'EMP',
            departmentName: emp ? deptById.get(emp.departmentId)?.name ?? 'Enterprise' : 'Enterprise',
            roleOnProject: a.roleOnProject,
            allocationPct: a.allocationPct,
            allocatedHoursPerWeek: Number(((a.allocationPct / 100) * 40).toFixed(1)),
            startDate: a.startDate,
            endDate: a.endDate,
            status: 'ACTIVE',
            overrideAuthorized: false,
          };
        }),
      },
      meta,
    } as T;
  }

  if (path.match(/^\/api\/projects\/[^/]+\/candidates$/) && method === 'GET') {
    const deptById = new Map(baseDepts.map((d) => [d.id, d]));
    return {
      data: getHydrated()
        .filter((e) => !e.onLeave && e.remainingCapacityPct >= 20)
        .slice(0, 10)
        .map((e) => ({
          employeeId: e.id,
          employeeCode: e.employeeCode,
          fullName: e.displayName,
          position: e.roleTitle,
          departmentName: deptById.get(e.departmentId)?.name ?? 'Enterprise',
          remainingCapacityPct: e.remainingCapacityPct,
          currentWorkloadPct: e.workloadPct,
          fitScore: Math.min(99, 65 + Math.round(e.remainingCapacityPct * 0.35)),
          matchingSkills: e.skills.map((s) => `${s.name} L${s.proficiency}`),
        })),
      meta,
    } as T;
  }

  if (path === '/api/allocations/validate' && method === 'POST') {
    const emp = getHydrated().find((e) => e.id === String(body.employeeId));
    const reqPct = Number(body.allocationPct ?? 40);
    const projected = (emp?.workloadPct ?? 0) + reqPct;
    const ok = projected <= 100 && !emp?.onLeave;
    return {
      data: {
        valid: ok,
        canProceedWithOverride: projected <= 120 && !emp?.onLeave,
        requiresOverride: projected > 100 && projected <= 120,
        projectedPeakUtilizationPct: projected,
        checks: [
          { check: 'ACTIVE_EMPLOYEE', passed: !emp?.onLeave, severity: 'CRITICAL', message: emp?.onLeave ? 'Employee is currently on leave.' : 'Employee status is ACTIVE.' },
          { check: 'CAPACITY_CHECK', passed: projected <= 100, severity: projected > 100 ? 'HIGH' : 'INFO', message: `Projected peak workload: ${projected}%` },
        ],
        conflicts: ok
          ? []
          : [
              {
                conflictType: 'OVERALLOCATION',
                severity: 'HIGH',
                explanation: `Adding ${reqPct}% raises total workload to ${projected}%.`,
                recommendedAction: 'Reduce allocation % or enable authorized override.',
              },
            ],
      },
      meta,
    } as T;
  }

  if (path === '/api/allocations' && method === 'POST') {
    const alloc: WorkforceAllocationRecord = {
      id: `alloc-preview-${++seq}`,
      employeeId: String(body.employeeId),
      projectId: String(body.projectId),
      roleOnProject: String(body.roleOnProject ?? 'Engineer'),
      allocationPct: Number(body.allocationPct ?? 40),
      startDate: String(body.startDate ?? new Date().toISOString().slice(0, 10)),
      endDate: String(body.endDate ?? new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10)),
    };
    state.allocations.push(alloc);
    return { data: alloc, meta } as T;
  }

  if (path.startsWith('/api/allocations/') && method === 'PATCH') {
    const id = path.split('/').pop()!;
    state.allocations = state.allocations.map((a) =>
      a.id === id ? { ...a, allocationPct: Number(body.allocationPct ?? a.allocationPct) } : a,
    );
    return { data: { updated: true }, meta } as T;
  }

  if (path.startsWith('/api/allocations/') && method === 'DELETE') {
    const id = path.split('/').pop()!;
    state.allocations = state.allocations.filter((a) => a.id !== id);
    return { data: { deleted: true }, meta } as T;
  }

  // ========================= CONFLICTS =========================
  if (path === '/api/conflicts' && method === 'GET') {
    const statusFilter = params.get('status');
    const sevFilter = params.get('severity');
    const all = buildConflicts();
    let list = all;
    if (statusFilter) list = list.filter((c) => c.status === statusFilter);
    if (sevFilter) list = list.filter((c) => c.severity === sevFilter);
    return {
      data: list,
      summary: {
        open: all.filter((c) => c.status === 'OPEN').length,
        acknowledged: all.filter((c) => c.status === 'ACKNOWLEDGED').length,
        resolved: all.filter((c) => c.status === 'RESOLVED').length,
        critical: all.filter((c) => c.severity === 'CRITICAL').length,
        high: all.filter((c) => c.severity === 'HIGH').length,
      },
      meta,
    } as T;
  }
  const cflDetail = path.match(/^\/api\/conflicts\/([^/]+)$/);
  if (cflDetail && method === 'GET') {
    return {
      data: {
        replacementCandidates: getHydrated()
          .filter((e) => !e.onLeave && e.remainingCapacityPct >= 30)
          .slice(0, 6)
          .map((e) => ({
            employeeId: e.id,
            fullName: e.displayName,
            employeeCode: e.employeeCode,
            remainingCapacityPct: e.remainingCapacityPct,
            sharedSkills: e.skills.map((s) => s.name),
          })),
      },
      meta,
    } as T;
  }
  if (path.match(/^\/api\/conflicts\/[^/]+\/resolve$/) && method === 'POST') {
    const id = path.split('/')[3]!;
    state.resolvedConflictIds.add(id);
    if (body.assignmentId && body.newAllocationPct) {
      state.allocations = state.allocations.map((a) =>
        a.id === String(body.assignmentId) ? { ...a, allocationPct: Number(body.newAllocationPct) } : a,
      );
    }
    return { data: { resolved: true }, meta } as T;
  }
  if (path.match(/^\/api\/conflicts\/[^/]+\/acknowledge$/) && method === 'POST') {
    const id = path.split('/')[3]!;
    state.acknowledgedConflictIds.add(id);
    return { data: { acknowledged: true }, meta } as T;
  }

  // ========================= STAFFING REQUESTS =========================
  if (path === '/api/staffing-requests' && method === 'GET') {
    const statusFilter = params.get('status');
    const deptById = new Map(baseDepts.map((d) => [d.id, d]));
    let list = state.staffingRequests.map((r) => {
      const proj = state.projects.find((p) => p.id === r.projectId) ?? state.projects[0]!;
      const emp = getHydrated().find((e) => e.id === r.proposedEmployeeId) ?? getHydrated()[0]!;
      return {
        id: r.id,
        requestCode: r.requestCode,
        status: r.status,
        roleOnProject: r.roleOnProject,
        requestedAllocationPct: r.requestedAllocationPct,
        startDate: r.startDate,
        endDate: r.endDate,
        justification: r.justification,
        projectedUtilizationPct: emp.workloadPct + r.requestedAllocationPct,
        project: { id: proj.id, code: proj.code, name: proj.name },
        proposedEmployee: {
          id: emp.id,
          employeeCode: emp.employeeCode,
          fullName: emp.displayName,
          position: emp.roleTitle,
          departmentName: deptById.get(emp.departmentId)?.name ?? 'Enterprise',
        },
        requestedBy: { id: 'usr-pm', fullName: r.requestedByName, email: r.requestedByEmail },
        approvals: r.approvals,
        createdAt: r.createdAt,
      };
    });
    if (statusFilter) list = list.filter((r) => r.status === statusFilter);
    return { data: list, meta } as T;
  }
  if (path === '/api/staffing-requests' && method === 'POST') {
    const u = getCurrentUser() ?? PREVIEW_USERS[0]!;
    state.staffingRequests.unshift({
      id: `sr-${++seq}`,
      requestCode: `REQ-2026-00${seq}`,
      status: 'PENDING',
      roleOnProject: String(body.roleOnProject ?? 'Senior Engineer'),
      requestedAllocationPct: Number(body.requestedAllocationPct ?? 40),
      startDate: String(body.startDate ?? new Date().toISOString().slice(0, 10)),
      endDate: String(body.endDate ?? new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10)),
      justification: String(body.justification ?? 'Project delivery staffing requirement'),
      projectId: String(body.projectId ?? state.projects[0]!.id),
      proposedEmployeeId: String(body.proposedEmployeeId ?? state.employees[0]!.id),
      requestedByEmail: u.email,
      requestedByName: u.fullName,
      approvals: [],
      createdAt: new Date().toISOString(),
    });
    return { data: { created: true }, meta } as T;
  }
  const srAction = path.match(/^\/api\/staffing-requests\/([^/]+)\/(review|approve|reject)$/);
  if (srAction && method === 'POST') {
    const id = srAction[1]!;
    const act = srAction[2]!;
    const reqItem = state.staffingRequests.find((r) => r.id === id);
    if (reqItem) {
      reqItem.status = act === 'review' ? 'UNDER_REVIEW' : act === 'approve' ? 'APPROVED' : 'REJECTED';
      reqItem.approvals.push({
        id: `ap-${++seq}`,
        stepOrder: reqItem.approvals.length + 1,
        reviewerRoleCode: getCurrentUser()?.role ?? 'RESOURCE_MANAGER',
        action: act.toUpperCase(),
        comment: body.comment ? String(body.comment) : null,
        createdAt: new Date().toISOString(),
        reviewer: { fullName: getCurrentUser()?.fullName ?? 'Manager' },
      });
      if (act === 'approve') {
        state.allocations.push({
          id: `alloc-sr-${++seq}`,
          employeeId: reqItem.proposedEmployeeId,
          projectId: reqItem.projectId,
          roleOnProject: reqItem.roleOnProject,
          allocationPct: reqItem.requestedAllocationPct,
          startDate: reqItem.startDate,
          endDate: reqItem.endDate,
        });
      }
    }
    return { data: { updated: true }, meta } as T;
  }

  // ========================= AI ASSISTANT =========================
  if (path === '/api/ai/status' && method === 'GET') {
    return {
      data: {
        llmConfigured: false,
        provider: null,
        mode: 'LIVE_DATA_ANALYTICS_ENGINE',
        note: 'Firebase Hosting Static Preview: Queries execute deterministically over the client sandbox dataset (no external LLM API key configured).',
      },
      meta,
    } as T;
  }
  if (path === '/api/ai/query' && method === 'POST') {
    const prompt = String(body.prompt ?? '');
    const hydrated = getHydrated();
    const available = hydrated.filter((e) => !e.onLeave && e.remainingCapacityPct >= 30);
    const overloaded = hydrated.filter((e) => e.visualState === 'OVERALLOCATED');
    const answer = prompt.toLowerCase().includes('overload') || prompt.toLowerCase().includes('conflict')
      ? `Detected ${overloaded.length} overallocated staff exceeding 100% weekly capacity in the preview workforce dataset.`
      : `Found ${available.length} employees with >= 30% remaining weekly capacity across ${baseDepts.length} departments (average org workload: ${Math.round(hydrated.reduce((s, e) => s + e.workloadPct, 0) / Math.max(1, hydrated.length))}%).`;
    return {
      data: {
        prompt,
        intent: 'WORKFORCE_ANALYTICS_QUERY',
        mode: 'LIVE_DATA_ANALYTICS_ENGINE',
        llmConfigured: false,
        provider: null,
        answer,
        reasoning: 'Computed directly from the active STAFORRA SPATIAL client preview dataset.',
        recommendations: [
          'Review available engineers in the 3-Floor Digital Twin Verified Ready Desk zone.',
          'Rebalance overallocated staff via the Conflict Detection Center.',
        ],
        supportingRecords: available.slice(0, 6).map((e) => ({
          employeeCode: e.employeeCode,
          name: e.displayName,
          role: e.roleTitle,
          workloadPct: `${e.workloadPct}%`,
          remainingHours: `${e.remainingHours}h`,
        })),
        safetyNotice: 'Read-only preview analysis. No allocations or approvals were modified.',
      },
      meta,
    } as T;
  }

  // ========================= ANALYTICS =========================
  if (path.startsWith('/api/analytics/reports/') && method === 'GET') {
    const reportType = path.replace('/api/analytics/reports/', '');
    const hydrated = getHydrated();
    const deptById = new Map(baseDepts.map((d) => [d.id, d]));
    const rows =
      reportType === 'department-capacity'
        ? baseDepts.map((d) => {
            const members = hydrated.filter((e) => e.departmentId === d.id);
            const allocated = members.reduce((s, m) => s + m.allocatedHours, 0);
            const available = members.reduce((s, m) => s + Math.max(0, m.remainingHours), 0);
            return {
              department: d.name,
              code: d.code,
              headcount: members.length,
              allocatedHours: Number(allocated.toFixed(1)),
              availableHours: Number(available.toFixed(1)),
            };
          })
        : hydrated.map((e) => ({
            employee: e.displayName,
            code: e.employeeCode,
            department: deptById.get(e.departmentId)?.name ?? 'Enterprise',
            workloadPct: e.workloadPct,
            remainingHours: e.remainingHours,
            status: e.visualState,
          }));
    return { data: { reportType, count: rows.length, rows }, meta } as T;
  }

  // ========================= NOTIFICATIONS =========================
  if (path === '/api/notifications' && method === 'GET') {
    const unreadOnly = params.get('unreadOnly') === 'true';
    const items = unreadOnly ? state.notifications.filter((n) => !n.read) : state.notifications;
    return {
      data: items,
      meta: { ...meta, unreadCount: state.notifications.filter((n) => !n.read).length },
    } as T;
  }
  if (path === '/api/notifications/preferences') {
    if (method === 'PATCH') Object.assign(state.notifPrefs, body);
    return { data: { ...state.notifPrefs }, meta } as T;
  }
  if (path === '/api/notifications/read-all' && method === 'POST') {
    state.notifications.forEach((n) => {
      n.read = true;
    });
    return { data: { ok: true }, meta } as T;
  }
  if (path.match(/^\/api\/notifications\/[^/]+\/read$/) && method === 'PATCH') {
    const id = path.split('/')[3]!;
    state.notifications.forEach((n) => {
      if (n.id === id) n.read = true;
    });
    return { data: { ok: true }, meta } as T;
  }

  // ========================= SETTINGS =========================
  if (path === '/api/settings/organization') {
    if (method === 'PATCH') {
      Object.assign(state.orgSettings, body);
    }
    return { data: { ...state.orgSettings }, meta } as T;
  }
  if (path === '/api/settings/roles' && method === 'GET') {
    return {
      data: (Object.keys(ROLE_META) as RoleCode[]).map((code) => ({
        id: `role-${code}`,
        code,
        name: ROLE_META[code].name,
        description: ROLE_META[code].description,
        userCount: PREVIEW_USERS.filter((u) => u.role === code).length,
        permissions: [...ROLE_PERMISSIONS[code]],
      })),
      meta,
    } as T;
  }
  if (path === '/api/settings/users' && method === 'GET') {
    return {
      data: PREVIEW_USERS.map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.fullName,
        status: 'ACTIVE',
        roles: [{ code: u.role, name: ROLE_META[u.role].name }],
      })),
      meta,
    } as T;
  }
  if (path.match(/^\/api\/settings\/users\/[^/]+\/role$/) && method === 'PATCH') {
    const uid = path.split('/')[4]!;
    const target = PREVIEW_USERS.find((u) => u.id === uid);
    if (target && body.roleCode) target.role = String(body.roleCode) as RoleCode;
    return { data: { ok: true }, meta } as T;
  }
  if (path === '/api/settings/activity-logs' && method === 'GET') {
    return { data: state.activityLogs, meta } as T;
  }

  return { data: [], meta } as T;
}

export function buildStaticPreviewCsv(reportType: string): string {
  const hydrated = getHydrated();
  const header = 'EmployeeCode,Name,Role,WorkloadPct,RemainingHours,Status';
  const lines = hydrated.map(
    (e) =>
      `"${e.employeeCode}","${e.displayName}","${e.roleTitle}",${e.workloadPct},${e.remainingHours},"${e.visualState}"`,
  );
  return `# STAFORRA SPATIAL Firebase Preview Export (${reportType})\n${header}\n${lines.join('\n')}\n`;
}
