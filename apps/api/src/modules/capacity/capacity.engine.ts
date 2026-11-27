import crypto from 'node:crypto';
import type {
  CapacityStatusBand,
  ConflictSeverity,
  ConflictType,
  Prisma,
  PrismaClient,
} from '@prisma/client';

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface AllocationValidationInput {
  employeeId: string;
  projectId: string;
  requirementId?: string | null;
  allocationPct: number;
  startDate: Date;
  endDate: Date;
  excludeAssignmentId?: string;
  overrideAuthorized?: boolean;
  overrideReason?: string | null;
}

export interface ValidationCheckItem {
  check:
    | 'EMPLOYEE_ACTIVE'
    | 'SKILL_REQUIRED'
    | 'PROFICIENCY_MEETS_MIN'
    | 'DATE_AVAILABILITY'
    | 'CAPACITY_SUFFICIENT'
    | 'NO_CONFLICTS';
  passed: boolean;
  severity: 'OK' | 'WARNING' | 'ERROR';
  message: string;
  details?: Record<string, unknown>;
}

export interface DetectedConflictPreview {
  conflictType: ConflictType;
  severity: ConflictSeverity;
  startDate: string;
  endDate: string;
  peakUtilizationPct: number | null;
  explanation: string;
  recommendedAction: string;
}

export interface AllocationValidationResult {
  valid: boolean;
  canProceedWithOverride: boolean;
  requiresOverride: boolean;
  projectedPeakUtilizationPct: number;
  projectedWeeklyCurve: Array<{
    weekStart: string;
    baseCapacityHours: number;
    leaveHours: number;
    holidayHours: number;
    netAvailableHours: number;
    existingAllocatedHours: number;
    proposedHours: number;
    totalAllocatedHours: number;
    remainingHours: number;
    utilizationPct: number;
    statusBand: CapacityStatusBand;
  }>;
  checks: ValidationCheckItem[];
  conflicts: DetectedConflictPreview[];
}

export function startOfIsoWeekUtc(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

export function addDaysUtc(date: Date, days: number): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseDateUtc(input: string | Date): Date {
  if (input instanceof Date) {
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }
  const [y, m, d] = input.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1));
}

export function enumerateWeeks(from: Date, to: Date): Date[] {
  const weeks: Date[] = [];
  let cursor = startOfIsoWeekUtc(from);
  const endWeek = startOfIsoWeekUtc(to);
  let guard = 0;
  while (cursor <= endWeek && guard < 104) {
    weeks.push(new Date(cursor));
    cursor = addDaysUtc(cursor, 7);
    guard++;
  }
  return weeks;
}

function countOverlapWeekdays(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): number {
  const start = aStart > bStart ? aStart : bStart;
  const end = aEnd < bEnd ? aEnd : bEnd;
  if (start > end) return 0;
  let weekdays = 0;
  let cur = new Date(start);
  while (cur <= end) {
    const dow = cur.getUTCDay();
    if (dow >= 1 && dow <= 5) weekdays++;
    cur = addDaysUtc(cur, 1);
  }
  return weekdays;
}

export function classifyCapacityStatusBand(
  employmentStatus: string,
  netAvailableHours: number,
  utilizationPct: number,
  thresholds: { availableMaxPct: number; nearingCapacityMaxPct: number },
): CapacityStatusBand {
  if (employmentStatus === 'ON_LEAVE' || employmentStatus === 'INACTIVE' || netAvailableHours <= 0) {
    return 'UNAVAILABLE';
  }
  if (utilizationPct > thresholds.nearingCapacityMaxPct) return 'OVERALLOCATED';
  if (utilizationPct >= 90) return 'FULLY_ALLOCATED';
  if (utilizationPct > thresholds.availableMaxPct) return 'PARTIALLY_ALLOCATED';
  return 'AVAILABLE';
}

export async function getOrgThresholds(db: DbClient) {
  const settings = await db.organizationSettings.findUnique({ where: { id: 1 } });
  return {
    availableMaxPct: settings?.availableMaxPct ?? 40,
    sufficientMaxPct: settings?.sufficientMaxPct ?? 75,
    allocatedMaxPct: settings?.allocatedMaxPct ?? 90,
    nearingCapacityMaxPct: settings?.nearingCapacityMaxPct ?? 100,
    hardCeilingPct: settings?.hardCeilingPct ?? 120,
    allowOverAllocationWithPolicy: settings?.allowOverAllocationWithPolicy ?? true,
    defaultWeeklyHours: Number(settings?.defaultWeeklyHours ?? 40),
  };
}

export async function computeEmployeeWeeklyCapacity(
  db: DbClient,
  employeeId: string,
  fromDate: Date,
  toDate: Date,
  options?: {
    excludeAssignmentId?: string;
    syntheticAllocation?: {
      projectId: string;
      allocationPct: number;
      startDate: Date;
      endDate: Date;
    };
  },
) {
  const employee = await db.employee.findUnique({
    where: { id: employeeId },
    include: {
      workingSchedules: true,
      leaves: { where: { status: 'APPROVED' } },
      assignments: {
        where: {
          status: 'ACTIVE',
          ...(options?.excludeAssignmentId ? { id: { not: options.excludeAssignmentId } } : {}),
        },
        include: { project: true },
      },
    },
  });

  if (!employee) return null;

  const thresholds = await getOrgThresholds(db);
  const weeks = enumerateWeeks(fromDate, toDate);
  const rangeStart = weeks[0] ?? startOfIsoWeekUtc(fromDate);
  const rangeEnd = addDaysUtc(weeks[weeks.length - 1] ?? rangeStart, 6);

  const holidays = await db.holiday.findMany({
    where: { date: { gte: rangeStart, lte: rangeEnd } },
  });

  const rows = weeks.map((weekStart) => {
    const weekEnd = addDaysUtc(weekStart, 6);
    const workWeekEnd = addDaysUtc(weekStart, 4); // Mon-Fri

    // Determine effective working schedule for this week
    const matchingSchedule = employee.workingSchedules
      .filter((s) => s.effectiveFrom <= weekEnd && (!s.effectiveTo || s.effectiveTo >= weekStart))
      .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime())[0];

    const baseCapacityHours = Number(
      matchingSchedule ? matchingSchedule.hoursPerWeek : employee.defaultWeeklyHours,
    );

    // Leave hours overlapping weekdays in this week
    let leaveHours = 0;
    for (const leave of employee.leaves) {
      const days = countOverlapWeekdays(weekStart, workWeekEnd, leave.startDate, leave.endDate);
      leaveHours += days * Number(leave.hoursPerDay);
    }
    leaveHours = Math.min(baseCapacityHours, Number(leaveHours.toFixed(2)));

    // Holiday hours overlapping weekdays in this week
    let holidayHours = 0;
    for (const h of holidays) {
      const matchesRegion =
        h.region === 'GLOBAL' ||
        employee.location.toLowerCase().includes(h.region.toLowerCase()) ||
        employee.timezone.toLowerCase().includes(h.region.toLowerCase());
      if (matchesRegion && h.date >= weekStart && h.date <= workWeekEnd) {
        holidayHours += Number(h.hoursDeducted);
      }
    }
    holidayHours = Math.min(Math.max(0, baseCapacityHours - leaveHours), Number(holidayHours.toFixed(2)));

    const netAvailableHours =
      employee.employmentStatus === 'ON_LEAVE' || employee.employmentStatus === 'INACTIVE'
        ? 0
        : Number(Math.max(0, baseCapacityHours - leaveHours - holidayHours).toFixed(2));

    let existingAllocatedHours = 0;
    const overlappingAssignments: typeof employee.assignments = [];

    for (const a of employee.assignments) {
      if (a.startDate <= weekEnd && a.endDate >= weekStart) {
        overlappingAssignments.push(a);
        const days = countOverlapWeekdays(weekStart, workWeekEnd, a.startDate, a.endDate);
        const weekFraction = days >= 5 ? 1 : days / 5;
        const hrs = (baseCapacityHours * a.allocationPct) / 100 * weekFraction;
        existingAllocatedHours += hrs;
      }
    }
    existingAllocatedHours = Number(existingAllocatedHours.toFixed(2));

    let proposedHours = 0;
    if (
      options?.syntheticAllocation &&
      options.syntheticAllocation.startDate <= weekEnd &&
      options.syntheticAllocation.endDate >= weekStart
    ) {
      const days = countOverlapWeekdays(
        weekStart,
        workWeekEnd,
        options.syntheticAllocation.startDate,
        options.syntheticAllocation.endDate,
      );
      const weekFraction = days >= 5 ? 1 : days / 5;
      proposedHours = Number(
        (((baseCapacityHours * options.syntheticAllocation.allocationPct) / 100) * weekFraction).toFixed(2),
      );
    }

    const totalAllocatedHours = Number((existingAllocatedHours + proposedHours).toFixed(2));
    const remainingHours = Number((netAvailableHours - totalAllocatedHours).toFixed(2));
    const utilizationPct =
      netAvailableHours > 0
        ? Number(((totalAllocatedHours / netAvailableHours) * 100).toFixed(2))
        : totalAllocatedHours > 0
          ? 150
          : 0;

    const statusBand = classifyCapacityStatusBand(
      employee.employmentStatus,
      netAvailableHours,
      utilizationPct,
      thresholds,
    );

    return {
      weekStart,
      weekStartIso: toIsoDate(weekStart),
      weekEndIso: toIsoDate(weekEnd),
      baseCapacityHours,
      leaveHours,
      holidayHours,
      netAvailableHours,
      existingAllocatedHours,
      proposedHours,
      totalAllocatedHours,
      remainingHours,
      utilizationPct,
      statusBand,
      overlappingAssignments,
    };
  });

  return { employee, thresholds, rows };
}

/**
 * Recomputes and persists capacity_records and resource_conflicts for a single employee
 * inside the active DB transaction.
 */
export async function recomputeEmployeeCapacityAndConflicts(
  db: DbClient,
  employeeId: string,
  windowFrom?: Date,
  windowTo?: Date,
) {
  const now = new Date();
  const baseFrom = windowFrom ?? addDaysUtc(startOfIsoWeekUtc(now), -14);
  const baseTo = windowTo ?? addDaysUtc(startOfIsoWeekUtc(now), 12 * 7);

  const computed = await computeEmployeeWeeklyCapacity(db, employeeId, baseFrom, baseTo);
  if (!computed) return { capacityCount: 0, openConflicts: 0 };

  const { employee, thresholds, rows } = computed;

  for (const row of rows) {
    await db.capacityRecord.upsert({
      where: {
        employeeId_weekStartDate: {
          employeeId,
          weekStartDate: row.weekStart,
        },
      },
      create: {
        employeeId,
        weekStartDate: row.weekStart,
        baseCapacityHours: row.baseCapacityHours,
        leaveHours: row.leaveHours,
        holidayHours: row.holidayHours,
        netAvailableHours: row.netAvailableHours,
        allocatedHours: row.totalAllocatedHours,
        remainingHours: row.remainingHours,
        utilizationPct: row.utilizationPct,
        statusBand: row.statusBand,
        computedAt: new Date(),
      },
      update: {
        baseCapacityHours: row.baseCapacityHours,
        leaveHours: row.leaveHours,
        holidayHours: row.holidayHours,
        netAvailableHours: row.netAvailableHours,
        allocatedHours: row.totalAllocatedHours,
        remainingHours: row.remainingHours,
        utilizationPct: row.utilizationPct,
        statusBand: row.statusBand,
        computedAt: new Date(),
      },
    });
  }

  // Detect active conflicts across all active assignments for this employee
  const activeAssignments = await db.projectAssignment.findMany({
    where: { employeeId, status: 'ACTIVE' },
    include: {
      project: true,
      requirement: { include: { skill: true } },
    },
    orderBy: { startDate: 'asc' },
  });

  const employeeSkills = await db.employeeSkill.findMany({
    where: { employeeId },
    include: { skill: true },
  });
  const skillMap = new Map(employeeSkills.map((es) => [es.skillId, es]));

  const detectedFingerprints = new Set<string>();
  const upserts: Array<{
    fingerprint: string;
    projectId: string | null;
    conflictType: ConflictType;
    severity: ConflictSeverity;
    startDate: Date;
    endDate: Date;
    peakUtilizationPct: number | null;
    involvedAssignmentIds: string[];
    explanation: string;
    recommendedAction: string;
  }> = [];

  const makeFingerprint = (parts: string[]) =>
    crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 48);

  // 1. Overallocated weeks / Insufficient capacity / Unavailable employee
  const overloadedRows = rows.filter((r) => r.utilizationPct > thresholds.nearingCapacityMaxPct);
  if (overloadedRows.length > 0) {
    const first = overloadedRows[0]!;
    const last = overloadedRows[overloadedRows.length - 1]!;
    const peak = Math.max(...overloadedRows.map((r) => r.utilizationPct));
    const involvedIds = Array.from(
      new Set(overloadedRows.flatMap((r) => r.overlappingAssignments.map((a) => a.id))),
    ).sort();
    const firstProjId = overloadedRows[0]?.overlappingAssignments[0]?.projectId ?? null;
    const isUnavailableClash = overloadedRows.some(
      (r) => r.leaveHours > 0 || employee.employmentStatus === 'ON_LEAVE' || r.netAvailableHours === 0,
    );
    const conflictType: ConflictType = isUnavailableClash
      ? 'UNAVAILABLE_EMPLOYEE'
      : peak > thresholds.hardCeilingPct
        ? 'OVERALLOCATED'
        : 'INSUFFICIENT_CAPACITY';
    const severity: ConflictSeverity =
      peak >= thresholds.hardCeilingPct || isUnavailableClash
        ? 'CRITICAL'
        : peak >= 110
          ? 'HIGH'
          : 'MEDIUM';

    const fp = makeFingerprint([employeeId, conflictType, ...involvedIds]);
    detectedFingerprints.add(fp);
    upserts.push({
      fingerprint: fp,
      projectId: firstProjId,
      conflictType,
      severity,
      startDate: first.weekStart,
      endDate: addDaysUtc(last.weekStart, 6),
      peakUtilizationPct: peak,
      involvedAssignmentIds: involvedIds,
      explanation: isUnavailableClash
        ? `${employee.fullName} has active allocation(s) overlapping approved leave or unavailable capacity (peak ${peak.toFixed(0)}%).`
        : `${employee.fullName} reaches ${peak.toFixed(0)}% utilization across ${overloadedRows.length} week(s), exceeding the ${thresholds.nearingCapacityMaxPct}% policy ceiling.`,
      recommendedAction: isUnavailableClash
        ? 'Reassign coverage during the leave window or shift assignment dates around approved PTO.'
        : 'Scale down allocation percentage, shift project timeline, or swap to an available employee with matching skills.',
    });
  }

  // 2. Double booking on same project or overlapping high-load assignments across multiple projects
  for (let i = 0; i < activeAssignments.length; i++) {
    for (let j = i + 1; j < activeAssignments.length; j++) {
      const a = activeAssignments[i]!;
      const b = activeAssignments[j]!;
      if (a.startDate <= b.endDate && b.startDate <= a.endDate) {
        const overlapStart = a.startDate > b.startDate ? a.startDate : b.startDate;
        const overlapEnd = a.endDate < b.endDate ? a.endDate : b.endDate;
        const combinedPct = a.allocationPct + b.allocationPct;

        if (a.projectId === b.projectId) {
          const ids = [a.id, b.id].sort();
          const fp = makeFingerprint([employeeId, 'DOUBLE_BOOKING', ...ids]);
          detectedFingerprints.add(fp);
          upserts.push({
            fingerprint: fp,
            projectId: a.projectId,
            conflictType: 'DOUBLE_BOOKING',
            severity: 'CRITICAL',
            startDate: overlapStart,
            endDate: overlapEnd,
            peakUtilizationPct: combinedPct,
            involvedAssignmentIds: ids,
            explanation: `${employee.fullName} is double-booked on ${a.project.code} (${a.allocationPct}% + ${b.allocationPct}%) from ${toIsoDate(overlapStart)} to ${toIsoDate(overlapEnd)}.`,
            recommendedAction: 'Consolidate into a single assignment or adjust date ranges so they do not overlap.',
          });
        } else if (combinedPct > thresholds.nearingCapacityMaxPct) {
          const ids = [a.id, b.id].sort();
          const fp = makeFingerprint([employeeId, 'OVERLAPPING_ASSIGNMENTS', ...ids]);
          detectedFingerprints.add(fp);
          upserts.push({
            fingerprint: fp,
            projectId: a.projectId,
            conflictType: 'OVERLAPPING_ASSIGNMENTS',
            severity: combinedPct > thresholds.hardCeilingPct ? 'CRITICAL' : 'HIGH',
            startDate: overlapStart,
            endDate: overlapEnd,
            peakUtilizationPct: combinedPct,
            involvedAssignmentIds: ids,
            explanation: `Concurrent commitments on ${a.project.code} (${a.allocationPct}%) and ${b.project.code} (${b.allocationPct}%) total ${combinedPct}% between ${toIsoDate(overlapStart)} and ${toIsoDate(overlapEnd)}.`,
            recommendedAction: `Reduce allocation on ${b.project.code} by at least ${combinedPct - thresholds.nearingCapacityMaxPct}% or stagger start/end dates.`,
          });
        }
      }
    }
  }

  // 3. Skill mismatch on assigned requirements
  for (const a of activeAssignments) {
    if (a.requirement) {
      const empSkill = skillMap.get(a.requirement.skillId);
      if (!empSkill || empSkill.proficiencyLevel < a.requirement.minProficiency) {
        const fp = makeFingerprint([employeeId, 'SKILL_MISMATCH', a.id, a.requirement.id]);
        detectedFingerprints.add(fp);
        upserts.push({
          fingerprint: fp,
          projectId: a.projectId,
          conflictType: 'SKILL_MISMATCH',
          severity: a.requirement.isMandatory ? 'HIGH' : 'MEDIUM',
          startDate: a.startDate,
          endDate: a.endDate,
          peakUtilizationPct: null,
          involvedAssignmentIds: [a.id],
          explanation: empSkill
            ? `${employee.fullName} holds ${a.requirement.skill.name} at L${empSkill.proficiencyLevel}, below required L${a.requirement.minProficiency} for ${a.project.code} (${a.requirement.roleLabel}).`
            : `${employee.fullName} lacks required skill ${a.requirement.skill.name} (min L${a.requirement.minProficiency}) for ${a.project.code}.`,
          recommendedAction: `Assign a verified specialist with ${a.requirement.skill.name} L${a.requirement.minProficiency}+ or pair with senior mentorship.`,
        });
      }
    }
  }

  // Upsert detected conflicts and auto-resolve stale conflicts no longer active
  for (const c of upserts) {
    await db.resourceConflict.upsert({
      where: { fingerprint: c.fingerprint },
      create: {
        employeeId,
        projectId: c.projectId,
        conflictType: c.conflictType,
        severity: c.severity,
        status: 'OPEN',
        startDate: c.startDate,
        endDate: c.endDate,
        peakUtilizationPct: c.peakUtilizationPct,
        involvedAssignmentIds: c.involvedAssignmentIds,
        explanation: c.explanation,
        recommendedAction: c.recommendedAction,
        fingerprint: c.fingerprint,
      },
      update: {
        severity: c.severity,
        startDate: c.startDate,
        endDate: c.endDate,
        peakUtilizationPct: c.peakUtilizationPct,
        involvedAssignmentIds: c.involvedAssignmentIds,
        explanation: c.explanation,
        recommendedAction: c.recommendedAction,
        resolvedAt: null,
      },
    });
  }

  const existingOpen = await db.resourceConflict.findMany({
    where: { employeeId, status: { in: ['OPEN', 'ACKNOWLEDGED'] } },
  });

  for (const existing of existingOpen) {
    if (!detectedFingerprints.has(existing.fingerprint)) {
      await db.resourceConflict.update({
        where: { id: existing.id },
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
          resolutionNote: existing.resolutionNote ?? 'Auto-resolved after capacity/allocation update.',
        },
      });
    }
  }

  return { capacityCount: rows.length, openConflicts: upserts.length };
}

/**
 * 6-Point Pre-Assignment Business Validation Engine (Module 06 & 07)
 */
export async function validateProposedAllocation(
  db: DbClient,
  input: AllocationValidationInput,
): Promise<AllocationValidationResult> {
  const employee = await db.employee.findUnique({
    where: { id: input.employeeId },
    include: {
      skills: { include: { skill: true } },
      leaves: { where: { status: 'APPROVED' } },
      assignments: {
        where: {
          status: 'ACTIVE',
          ...(input.excludeAssignmentId ? { id: { not: input.excludeAssignmentId } } : {}),
        },
        include: { project: true },
      },
    },
  });

  if (!employee || employee.deletedAt) {
    throw new Error('Employee not found');
  }

  const project = await db.project.findUnique({
    where: { id: input.projectId },
    include: { requirements: { include: { skill: true } } },
  });
  if (!project || project.deletedAt) {
    throw new Error('Project not found');
  }

  const requirement = input.requirementId
    ? project.requirements.find((r) => r.id === input.requirementId) ?? null
    : null;

  const computed = await computeEmployeeWeeklyCapacity(
    db,
    input.employeeId,
    input.startDate,
    input.endDate,
    {
      excludeAssignmentId: input.excludeAssignmentId,
      syntheticAllocation: {
        projectId: input.projectId,
        allocationPct: input.allocationPct,
        startDate: input.startDate,
        endDate: input.endDate,
      },
    },
  );

  if (!computed) throw new Error('Unable to compute capacity');
  const { thresholds, rows } = computed;

  const checks: ValidationCheckItem[] = [];
  const conflicts: DetectedConflictPreview[] = [];

  // Check 1: Is employee active?
  const isActive = employee.employmentStatus === 'ACTIVE' || employee.employmentStatus === 'PROBATION';
  checks.push({
    check: 'EMPLOYEE_ACTIVE',
    passed: isActive,
    severity: isActive ? 'OK' : 'ERROR',
    message: isActive
      ? `${employee.fullName} is currently ${employee.employmentStatus}.`
      : `${employee.fullName} is ${employee.employmentStatus} and cannot be newly allocated.`,
  });

  // Check 2 & 3: Skill & Proficiency match
  if (requirement) {
    const matched = employee.skills.find((s) => s.skillId === requirement.skillId);
    const hasSkill = Boolean(matched);
    checks.push({
      check: 'SKILL_REQUIRED',
      passed: hasSkill,
      severity: hasSkill ? 'OK' : requirement.isMandatory ? 'ERROR' : 'WARNING',
      message: hasSkill
        ? `Has required skill ${requirement.skill.name}.`
        : `Missing required skill ${requirement.skill.name}.`,
    });

    const meetsProf = Boolean(matched && matched.proficiencyLevel >= requirement.minProficiency);
    checks.push({
      check: 'PROFICIENCY_MEETS_MIN',
      passed: meetsProf,
      severity: meetsProf ? 'OK' : requirement.isMandatory ? 'ERROR' : 'WARNING',
      message: matched
        ? meetsProf
          ? `${requirement.skill.name} proficiency L${matched.proficiencyLevel} meets minimum L${requirement.minProficiency}.`
          : `${requirement.skill.name} proficiency L${matched.proficiencyLevel} is below required L${requirement.minProficiency}.`
        : `Proficiency check failed: skill ${requirement.skill.name} not found on employee profile.`,
    });

    if (!meetsProf) {
      conflicts.push({
        conflictType: 'SKILL_MISMATCH',
        severity: requirement.isMandatory ? 'HIGH' : 'MEDIUM',
        startDate: toIsoDate(input.startDate),
        endDate: toIsoDate(input.endDate),
        peakUtilizationPct: null,
        explanation: `${employee.fullName} does not meet ${requirement.skill.name} L${requirement.minProficiency}+ requirement.`,
        recommendedAction: 'Select a candidate matching the minimum proficiency or adjust the requirement.',
      });
    }
  } else {
    checks.push({
      check: 'SKILL_REQUIRED',
      passed: true,
      severity: 'OK',
      message: 'No specific skill requirement linked; general role allocation.',
    });
    checks.push({
      check: 'PROFICIENCY_MEETS_MIN',
      passed: true,
      severity: 'OK',
      message: 'No minimum proficiency threshold specified.',
    });
  }

  // Check 4: Date availability (leave clashes)
  const overlappingLeaves = employee.leaves.filter(
    (l) => l.startDate <= input.endDate && l.endDate >= input.startDate,
  );
  const availPassed = overlappingLeaves.length === 0 && employee.employmentStatus !== 'ON_LEAVE';
  checks.push({
    check: 'DATE_AVAILABILITY',
    passed: availPassed,
    severity: availPassed ? 'OK' : 'WARNING',
    message: availPassed
      ? `No approved leave conflicts between ${toIsoDate(input.startDate)} and ${toIsoDate(input.endDate)}.`
      : `${overlappingLeaves.length} approved leave block(s) overlap the requested dates.`,
  });
  if (!availPassed) {
    conflicts.push({
      conflictType: 'UNAVAILABLE_EMPLOYEE',
      severity: 'HIGH',
      startDate: toIsoDate(overlappingLeaves[0]?.startDate ?? input.startDate),
      endDate: toIsoDate(overlappingLeaves[0]?.endDate ?? input.endDate),
      peakUtilizationPct: null,
      explanation: `${employee.fullName} has approved leave overlapping ${toIsoDate(input.startDate)} – ${toIsoDate(input.endDate)}.`,
      recommendedAction: 'Adjust assignment dates around scheduled PTO or designate backup coverage.',
    });
  }

  // Check 5: Capacity sufficient
  const peakUtil = rows.length > 0 ? Math.max(...rows.map((r) => r.utilizationPct)) : 0;
  const capacityPassed = peakUtil <= thresholds.nearingCapacityMaxPct;
  const withinHardCeiling = peakUtil <= thresholds.hardCeilingPct;
  checks.push({
    check: 'CAPACITY_SUFFICIENT',
    passed: capacityPassed,
    severity: capacityPassed ? 'OK' : 'ERROR',
    message: capacityPassed
      ? `Peak projected utilization is ${peakUtil.toFixed(0)}% (within ${thresholds.nearingCapacityMaxPct}% capacity).`
      : `Peak projected utilization reaches ${peakUtil.toFixed(0)}%, exceeding the ${thresholds.nearingCapacityMaxPct}% capacity limit.`,
    details: { peakUtilizationPct: peakUtil, hardCeilingPct: thresholds.hardCeilingPct },
  });

  if (!capacityPassed) {
    conflicts.push({
      conflictType: peakUtil > thresholds.hardCeilingPct ? 'OVERALLOCATED' : 'INSUFFICIENT_CAPACITY',
      severity: peakUtil > thresholds.hardCeilingPct ? 'CRITICAL' : 'HIGH',
      startDate: toIsoDate(input.startDate),
      endDate: toIsoDate(input.endDate),
      peakUtilizationPct: peakUtil,
      explanation: `Adding ${input.allocationPct}% pushes ${employee.fullName} to ${peakUtil.toFixed(0)}% peak utilization.`,
      recommendedAction: `Reduce allocation to <= ${Math.max(5, Math.floor(thresholds.nearingCapacityMaxPct - (peakUtil - input.allocationPct)))}% or obtain explicit over-allocation authorization.`,
    });
  }

  // Check 6: Same-project double booking / overlapping assignment conflict
  const sameProjectOverlap = employee.assignments.find(
    (a) => a.projectId === input.projectId && a.startDate <= input.endDate && a.endDate >= input.startDate,
  );
  if (sameProjectOverlap) {
    conflicts.push({
      conflictType: 'DOUBLE_BOOKING',
      severity: 'CRITICAL',
      startDate: toIsoDate(input.startDate),
      endDate: toIsoDate(input.endDate),
      peakUtilizationPct: sameProjectOverlap.allocationPct + input.allocationPct,
      explanation: `${employee.fullName} already has an active assignment on ${project.code} overlapping these dates.`,
      recommendedAction: 'Edit the existing project assignment instead of creating a duplicate overlapping booking.',
    });
  }

  const noConflicts = conflicts.length === 0;
  checks.push({
    check: 'NO_CONFLICTS',
    passed: noConflicts,
    severity: noConflicts ? 'OK' : sameProjectOverlap ? 'ERROR' : 'WARNING',
    message: noConflicts
      ? 'Zero scheduling or double-booking conflicts detected.'
      : `${conflicts.length} conflict(s) detected across the proposed timeline.`,
  });

  const hasHardBlocker =
    !isActive ||
    Boolean(sameProjectOverlap) ||
    checks.some((c) => (c.check === 'SKILL_REQUIRED' || c.check === 'PROFICIENCY_MEETS_MIN') && c.severity === 'ERROR');

  const requiresOverride = !capacityPassed;
  const canProceedWithOverride =
    !hasHardBlocker &&
    thresholds.allowOverAllocationWithPolicy &&
    withinHardCeiling;

  const valid =
    !hasHardBlocker &&
    (capacityPassed ||
      (Boolean(input.overrideAuthorized) && canProceedWithOverride && Boolean(input.overrideReason?.trim())));

  return {
    valid,
    canProceedWithOverride,
    requiresOverride,
    projectedPeakUtilizationPct: Number(peakUtil.toFixed(1)),
    projectedWeeklyCurve: rows.map((r) => ({
      weekStart: r.weekStartIso,
      baseCapacityHours: r.baseCapacityHours,
      leaveHours: r.leaveHours,
      holidayHours: r.holidayHours,
      netAvailableHours: r.netAvailableHours,
      existingAllocatedHours: r.existingAllocatedHours,
      proposedHours: r.proposedHours,
      totalAllocatedHours: r.totalAllocatedHours,
      remainingHours: r.remainingHours,
      utilizationPct: r.utilizationPct,
      statusBand: r.statusBand,
    })),
    checks,
    conflicts,
  };
}
