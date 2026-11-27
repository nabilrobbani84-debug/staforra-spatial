export type WorkloadVisualState =
  | 'AVAILABLE'
  | 'SUFFICIENT'
  | 'ALLOCATED'
  | 'NEARING_CAPACITY'
  | 'OVERALLOCATED';

export type AvailabilityStatus =
  | 'AVAILABLE'
  | 'PARTIAL'
  | 'LIMITED'
  | 'UNAVAILABLE'
  | 'ON_LEAVE';

export type ProficiencyLevel = 1 | 2 | 3 | 4 | 5;

export interface WorkforceThresholds {
  readonly availableMaxPct: number; // <= 40% -> Cyan (Available)
  readonly sufficientMaxPct: number; // <= 75% -> Green (Sufficient Capacity)
  readonly allocatedMaxPct: number; // <= 90% -> Purple (Allocated)
  readonly nearingCapacityMaxPct: number; // <= 100% -> Amber (Nearing Capacity); > 100% -> Red (Overallocated)
}

export const DEFAULT_WORKFORCE_THRESHOLDS: WorkforceThresholds = {
  availableMaxPct: 40,
  sufficientMaxPct: 75,
  allocatedMaxPct: 90,
  nearingCapacityMaxPct: 100,
};

export interface WorkforceSkillItem {
  readonly skillId: string;
  readonly name: string;
  readonly category: string;
  readonly colorHex: string;
  readonly proficiency: ProficiencyLevel;
  readonly isPrimary: boolean;
  readonly verified: boolean;
}

export interface WorkforceAllocationRecord {
  readonly id: string;
  readonly employeeId: string;
  readonly projectId: string;
  readonly roleOnProject: string;
  readonly allocationPct: number;
  readonly startDate: string;
  readonly endDate: string;
}

export interface WorkforceProjectRecord {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly departmentId: string;
  readonly priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  readonly status: 'PLANNING' | 'ACTIVE' | 'ON_HOLD';
  readonly accentColor: string;
  readonly readinessPct: number;
}

export interface WorkforceTeamRecord {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly departmentId: string;
  readonly focusArea: string;
  readonly accentColor: string;
}

export interface WorkforceDepartmentRecord {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly leadDisplayName: string;
  readonly description: string;
  readonly accentColor: string;
  readonly sectorIndex: number;
}

/**
 * Public-safe enterprise digital twin employee model.
 * Intentionally excludes confidential HR/payroll fields (compensation, rates, private contact).
 */
export interface WorkforceEmployeeRecord {
  readonly id: string;
  readonly employeeCode: string;
  readonly displayName: string;
  readonly departmentId: string;
  readonly teamId: string;
  readonly roleTitle: string;
  readonly seniority: 'Junior' | 'Mid' | 'Senior' | 'Staff' | 'Principal' | 'Director';
  readonly location: string;
  readonly timezone: string;
  readonly baseWeeklyHours: number;
  readonly leaveHours: number;
  readonly onLeave: boolean;
  readonly skills: readonly WorkforceSkillItem[];
}

export interface HydratedWorkforceEmployee extends WorkforceEmployeeRecord {
  readonly primarySkill: WorkforceSkillItem;
  readonly maxProficiency: ProficiencyLevel;
  readonly allocations: readonly (WorkforceAllocationRecord & {
    readonly projectCode: string;
    readonly projectName: string;
    readonly projectColor: string;
  })[];
  readonly netAvailableHours: number;
  readonly allocatedHours: number;
  readonly remainingHours: number;
  readonly workloadPct: number;
  readonly remainingCapacityPct: number;
  readonly visualState: WorkloadVisualState;
  readonly availabilityStatus: AvailabilityStatus;
}

export interface WorkforceSnapshotPayload {
  readonly sourceMode: 'MOCK_ADAPTER' | 'LIVE_API';
  readonly scalePreset: 'STANDARD' | 'ENTERPRISE_600' | 'ENTERPRISE_1200';
  readonly generatedAt: string;
  readonly orgName: string;
  readonly departments: readonly WorkforceDepartmentRecord[];
  readonly teams: readonly WorkforceTeamRecord[];
  readonly projects: readonly WorkforceProjectRecord[];
  readonly employees: readonly WorkforceEmployeeRecord[];
  readonly allocations: readonly WorkforceAllocationRecord[];
}
