import type {
  AvailabilityStatus,
  HydratedWorkforceEmployee,
  ProficiencyLevel,
  WorkforceAllocationRecord,
  WorkforceEmployeeRecord,
  WorkforceProjectRecord,
  WorkforceThresholds,
  WorkloadVisualState,
} from '@staffora/shared';

export interface VisualStateMetadata {
  readonly state: WorkloadVisualState;
  readonly label: string;
  readonly shortLabel: string;
  readonly colorHex: string;
  readonly badgeVariant: 'cyan' | 'success' | 'primary' | 'warning' | 'danger';
  readonly description: string;
}

export const WORKLOAD_VISUAL_META: Record<WorkloadVisualState, VisualStateMetadata> = {
  AVAILABLE: {
    state: 'AVAILABLE',
    label: 'Available',
    shortLabel: 'Avail',
    colorHex: '#25D9E8',
    badgeVariant: 'cyan',
    description: 'High open capacity ready for immediate allocation.',
  },
  SUFFICIENT: {
    state: 'SUFFICIENT',
    label: 'Sufficient Capacity',
    shortLabel: 'Sufficient',
    colorHex: '#35C98A',
    badgeVariant: 'success',
    description: 'Healthy utilization with reliable project headroom.',
  },
  ALLOCATED: {
    state: 'ALLOCATED',
    label: 'Allocated',
    shortLabel: 'Allocated',
    colorHex: '#7867FF',
    badgeVariant: 'primary',
    description: 'Actively committed to core project delivery.',
  },
  NEARING_CAPACITY: {
    state: 'NEARING_CAPACITY',
    label: 'Nearing Capacity',
    shortLabel: 'Nearing',
    colorHex: '#FFB84D',
    badgeVariant: 'warning',
    description: 'Approaching maximum sustainable weekly load.',
  },
  OVERALLOCATED: {
    state: 'OVERALLOCATED',
    label: 'Overallocated',
    shortLabel: 'Over',
    colorHex: '#FF5C75',
    badgeVariant: 'danger',
    description: 'Exceeds available capacity — resource conflict risk.',
  },
};

export function classifyWorkloadVisualState(
  workloadPct: number,
  thresholds: WorkforceThresholds,
): WorkloadVisualState {
  if (workloadPct <= thresholds.availableMaxPct) return 'AVAILABLE';
  if (workloadPct <= thresholds.sufficientMaxPct) return 'SUFFICIENT';
  if (workloadPct <= thresholds.allocatedMaxPct) return 'ALLOCATED';
  if (workloadPct <= thresholds.nearingCapacityMaxPct) return 'NEARING_CAPACITY';
  return 'OVERALLOCATED';
}

export function classifyAvailabilityStatus(
  onLeave: boolean,
  remainingCapacityPct: number,
  workloadPct: number,
): AvailabilityStatus {
  if (onLeave) return 'ON_LEAVE';
  if (workloadPct >= 100 || remainingCapacityPct <= 5) return 'UNAVAILABLE';
  if (remainingCapacityPct >= 45) return 'AVAILABLE';
  if (remainingCapacityPct >= 20) return 'PARTIAL';
  return 'LIMITED';
}

export function getVisualStateColor(state: WorkloadVisualState): string {
  return WORKLOAD_VISUAL_META[state].colorHex;
}

export function hydrateEmployees(
  employees: readonly WorkforceEmployeeRecord[],
  allocations: readonly WorkforceAllocationRecord[],
  projects: readonly WorkforceProjectRecord[],
  thresholds: WorkforceThresholds,
): HydratedWorkforceEmployee[] {
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const allocsByEmployee = new Map<string, WorkforceAllocationRecord[]>();

  for (const alloc of allocations) {
    const list = allocsByEmployee.get(alloc.employeeId);
    if (list) list.push(alloc);
    else allocsByEmployee.set(alloc.employeeId, [alloc]);
  }

  return employees.map((emp) => {
    const rawAllocs = allocsByEmployee.get(emp.id) ?? [];
    const hydratedAllocs = rawAllocs.map((a) => {
      const proj = projectMap.get(a.projectId);
      return {
        ...a,
        projectCode: proj?.code ?? 'PRJ',
        projectName: proj?.name ?? 'Enterprise Initiative',
        projectColor: proj?.accentColor ?? '#7867FF',
      };
    });

    const netAvailableHours = emp.onLeave ? 0 : Math.max(0, emp.baseWeeklyHours - emp.leaveHours);
    const totalAllocPctOfBase = hydratedAllocs.reduce((acc, a) => acc + a.allocationPct, 0);
    const allocatedHours = Number(((emp.baseWeeklyHours * totalAllocPctOfBase) / 100).toFixed(1));
    const remainingHours = Number((netAvailableHours - allocatedHours).toFixed(1));

    const workloadPct =
      netAvailableHours > 0
        ? Math.round((allocatedHours / netAvailableHours) * 100)
        : allocatedHours > 0
          ? 140
          : 0;

    const remainingCapacityPct = Math.max(0, Math.round(100 - workloadPct));
    const visualState = classifyWorkloadVisualState(workloadPct, thresholds);
    const availabilityStatus = classifyAvailabilityStatus(
      emp.onLeave,
      remainingCapacityPct,
      workloadPct,
    );

    const primarySkill =
      emp.skills.find((s) => s.isPrimary) ??
      emp.skills[0] ?? {
        skillId: 'sk-general',
        name: 'Systems Delivery',
        category: 'Engineering',
        colorHex: '#25D9E8',
        proficiency: 3 as ProficiencyLevel,
        isPrimary: true,
        verified: true,
      };

    const maxProficiency = emp.skills.reduce<ProficiencyLevel>(
      (max, s) => (s.proficiency > max ? s.proficiency : max),
      primarySkill.proficiency,
    );

    return {
      ...emp,
      primarySkill,
      maxProficiency,
      allocations: hydratedAllocs,
      netAvailableHours,
      allocatedHours,
      remainingHours,
      workloadPct,
      remainingCapacityPct,
      visualState,
      availabilityStatus,
    };
  });
}
