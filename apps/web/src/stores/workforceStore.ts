import { create } from 'zustand';
import {
  DEFAULT_WORKFORCE_THRESHOLDS,
  type AvailabilityStatus,
  type HydratedWorkforceEmployee,
  type ProficiencyLevel,
  type WorkforceAllocationRecord,
  type WorkforceDepartmentRecord,
  type WorkforceEmployeeRecord,
  type WorkforceProjectRecord,
  type WorkforceSnapshotPayload,
  type WorkforceTeamRecord,
  type WorkforceThresholds,
  type WorkloadVisualState,
} from '@staffora/shared';
import { api } from '@/lib/api';
import { registerSpatialRefreshHandler } from '@/lib/realtime';
import { hydrateEmployees } from '@/services/workforce/workforceClassifier';
import { workforceRepository } from '@/services/workforce/workforceService';

export type UniverseColorMode = 'WORKLOAD' | 'DEPARTMENT' | 'SKILL' | 'AVAILABILITY';

export type UniverseSelection =
  | { readonly type: 'EMPLOYEE'; readonly id: string }
  | { readonly type: 'DEPARTMENT'; readonly id: string }
  | { readonly type: 'TEAM'; readonly id: string }
  | { readonly type: 'PROJECT'; readonly id: string }
  | { readonly type: 'ORG_HUB'; readonly id: 'org-hub' };

export type UniverseCameraLevel = 'ORG_OVERVIEW' | 'DEPARTMENT' | 'TEAM' | 'EMPLOYEE';

export interface UniverseCameraCommand {
  readonly level: UniverseCameraLevel;
  readonly entityId?: string;
  readonly nonce: number;
}

export interface UniverseTooltipState {
  readonly employeeId: string;
  readonly displayName: string;
  readonly employeeCode: string;
  readonly roleTitle: string;
  readonly departmentName: string;
  readonly primarySkillName: string;
  readonly primarySkillProficiency: ProficiencyLevel;
  readonly workloadPct: number;
  readonly availabilityStatus: AvailabilityStatus;
  readonly visualState: WorkloadVisualState;
  readonly screenX: number;
  readonly screenY: number;
}

export interface UniverseFilters {
  readonly search: string;
  readonly departmentId: string | null;
  readonly isolatedDepartmentId: string | null;
  readonly skillName: string | null;
  readonly minProficiency: ProficiencyLevel | null;
  readonly workloadState: WorkloadVisualState | null;
  readonly availabilityStatus: AvailabilityStatus | null;
}

const DEFAULT_FILTERS: UniverseFilters = {
  search: '',
  departmentId: null,
  isolatedDepartmentId: null,
  skillName: null,
  minProficiency: null,
  workloadState: null,
  availabilityStatus: null,
};

interface WorkforceStoreState {
  sourceMode: WorkforceSnapshotPayload['sourceMode'];
  scalePreset: WorkforceSnapshotPayload['scalePreset'];
  loadingLive: boolean;
  liveError: string | null;
  orgName: string;
  departments: readonly WorkforceDepartmentRecord[];
  teams: readonly WorkforceTeamRecord[];
  projects: readonly WorkforceProjectRecord[];
  rawEmployees: readonly WorkforceEmployeeRecord[];
  allocations: readonly WorkforceAllocationRecord[];
  employees: readonly HydratedWorkforceEmployee[];
  thresholds: WorkforceThresholds;

  colorMode: UniverseColorMode;
  filters: UniverseFilters;
  selection: UniverseSelection | null;
  hoveredEmployeeId: string | null;
  tooltip: UniverseTooltipState | null;
  cameraCommand: UniverseCameraCommand;
  departmentCompareOpen: boolean;
  thresholdsModalOpen: boolean;

  fetchLiveSnapshot: () => Promise<void>;
  setScalePreset: (preset: WorkforceSnapshotPayload['scalePreset']) => void;
  setColorMode: (mode: UniverseColorMode) => void;
  setFilter: <K extends keyof UniverseFilters>(key: K, value: UniverseFilters[K]) => void;
  resetFilters: () => void;
  isolateDepartment: (departmentId: string | null) => void;
  selectEntity: (selection: UniverseSelection | null, focusCamera?: boolean) => void;
  focusCameraLevel: (level: UniverseCameraLevel, entityId?: string) => void;
  returnToOrgOverview: () => void;
  stepDepartment: (direction: 'prev' | 'next') => void;
  setHoveredEmployeeId: (id: string | null) => void;
  setTooltip: (tooltip: UniverseTooltipState | null) => void;
  setDepartmentCompareOpen: (open: boolean) => void;
  setThresholdsModalOpen: (open: boolean) => void;

  updateAllocationPct: (allocationId: string, nextPct: number) => void;
  addAllocation: (employeeId: string, projectId: string, allocationPct: number) => void;
  removeAllocation: (allocationId: string) => void;
  toggleEmployeeLeave: (employeeId: string) => void;
  updateThresholds: (next: WorkforceThresholds) => void;
  resetThresholds: () => void;
}

const initialSnapshot = workforceRepository.fetchSnapshot('STANDARD');
const initialHydrated = hydrateEmployees(
  initialSnapshot.employees,
  initialSnapshot.allocations,
  initialSnapshot.projects,
  DEFAULT_WORKFORCE_THRESHOLDS,
);

let clientAllocSeq = 9000;

export const useWorkforceStore = create<WorkforceStoreState>((set, get) => ({
  sourceMode: initialSnapshot.sourceMode,
  scalePreset: initialSnapshot.scalePreset,
  loadingLive: false,
  liveError: null,
  orgName: initialSnapshot.orgName,
  departments: initialSnapshot.departments,
  teams: initialSnapshot.teams,
  projects: initialSnapshot.projects,
  rawEmployees: initialSnapshot.employees,
  allocations: initialSnapshot.allocations,
  employees: initialHydrated,
  thresholds: DEFAULT_WORKFORCE_THRESHOLDS,

  colorMode: 'WORKLOAD',
  filters: DEFAULT_FILTERS,
  selection: null,
  hoveredEmployeeId: null,
  tooltip: null,
  cameraCommand: { level: 'ORG_OVERVIEW', nonce: 0 },
  departmentCompareOpen: false,
  thresholdsModalOpen: false,

  fetchLiveSnapshot: async () => {
    set({ loadingLive: true, liveError: null });
    try {
      const res = await api.get<{
        data: WorkforceSnapshotPayload & { thresholds?: WorkforceThresholds };
      }>('/api/workforce/spatial');
      const snap = res.data;
      const thresholds = snap.thresholds ?? get().thresholds;
      const employees = hydrateEmployees(snap.employees, snap.allocations, snap.projects, thresholds);
      set({
        sourceMode: snap.sourceMode ?? 'LIVE_API',
        scalePreset: 'STANDARD',
        loadingLive: false,
        liveError: null,
        orgName: snap.orgName,
        departments: snap.departments,
        teams: snap.teams,
        projects: snap.projects,
        rawEmployees: snap.employees,
        allocations: snap.allocations,
        employees,
        thresholds,
      });
    } catch (err) {
      set({
        loadingLive: false,
        liveError: err instanceof Error ? err.message : 'Unable to sync live spatial API.',
      });
    }
  },

  setScalePreset: (scalePreset) => {
    if (scalePreset === 'STANDARD') {
      void get().fetchLiveSnapshot();
      return;
    }
    const snap = workforceRepository.fetchSnapshot(scalePreset);
    const thresholds = get().thresholds;
    const employees = hydrateEmployees(snap.employees, snap.allocations, snap.projects, thresholds);
    set((s) => ({
      sourceMode: snap.sourceMode,
      scalePreset: snap.scalePreset,
      orgName: `${snap.orgName} (Scale Benchmark)`,
      departments: snap.departments,
      teams: snap.teams,
      projects: snap.projects,
      rawEmployees: snap.employees,
      allocations: snap.allocations,
      employees,
      selection: null,
      hoveredEmployeeId: null,
      tooltip: null,
      filters: DEFAULT_FILTERS,
      cameraCommand: { level: 'ORG_OVERVIEW', nonce: s.cameraCommand.nonce + 1 },
    }));
  },

  setColorMode: (colorMode) => set({ colorMode }),

  setFilter: (key, value) =>
    set((s) => ({
      filters: { ...s.filters, [key]: value },
    })),

  resetFilters: () => set({ filters: DEFAULT_FILTERS }),

  isolateDepartment: (departmentId) =>
    set((s) => ({
      filters: {
        ...s.filters,
        isolatedDepartmentId: departmentId,
        departmentId,
      },
      selection: departmentId ? { type: 'DEPARTMENT', id: departmentId } : null,
      cameraCommand: departmentId
        ? { level: 'DEPARTMENT', entityId: departmentId, nonce: s.cameraCommand.nonce + 1 }
        : { level: 'ORG_OVERVIEW', nonce: s.cameraCommand.nonce + 1 },
    })),

  selectEntity: (selection, focusCamera = false) =>
    set((s) => {
      if (!selection) return { selection: null };
      if (!focusCamera) return { selection };
      const nextCmd: UniverseCameraCommand =
        selection.type === 'EMPLOYEE'
          ? { level: 'EMPLOYEE', entityId: selection.id, nonce: s.cameraCommand.nonce + 1 }
          : selection.type === 'TEAM'
            ? { level: 'TEAM', entityId: selection.id, nonce: s.cameraCommand.nonce + 1 }
            : selection.type === 'DEPARTMENT'
              ? { level: 'DEPARTMENT', entityId: selection.id, nonce: s.cameraCommand.nonce + 1 }
              : { level: 'ORG_OVERVIEW', nonce: s.cameraCommand.nonce + 1 };
      return { selection, cameraCommand: nextCmd };
    }),

  focusCameraLevel: (level, entityId) =>
    set((s) => ({
      cameraCommand: { level, entityId, nonce: s.cameraCommand.nonce + 1 },
    })),

  returnToOrgOverview: () =>
    set((s) => ({
      selection: null,
      filters: { ...s.filters, isolatedDepartmentId: null },
      cameraCommand: { level: 'ORG_OVERVIEW', nonce: s.cameraCommand.nonce + 1 },
    })),

  stepDepartment: (direction) => {
    const { departments, selection, filters } = get();
    if (departments.length === 0) return;
    const currentDeptId =
      filters.isolatedDepartmentId ??
      (selection?.type === 'DEPARTMENT' ? selection.id : null);
    const currentIdx = currentDeptId
      ? departments.findIndex((d) => d.id === currentDeptId)
      : -1;
    const nextIdx =
      direction === 'next'
        ? (currentIdx + 1) % departments.length
        : (currentIdx - 1 + departments.length) % departments.length;
    const nextDept = departments[nextIdx]!;
    set((s) => ({
      selection: { type: 'DEPARTMENT', id: nextDept.id },
      filters: s.filters.isolatedDepartmentId
        ? { ...s.filters, isolatedDepartmentId: nextDept.id, departmentId: nextDept.id }
        : s.filters,
      cameraCommand: {
        level: 'DEPARTMENT',
        entityId: nextDept.id,
        nonce: s.cameraCommand.nonce + 1,
      },
    }));
  },

  setHoveredEmployeeId: (hoveredEmployeeId) => set({ hoveredEmployeeId }),
  setTooltip: (tooltip) => set({ tooltip }),
  setDepartmentCompareOpen: (departmentCompareOpen) => set({ departmentCompareOpen }),
  setThresholdsModalOpen: (thresholdsModalOpen) => set({ thresholdsModalOpen }),

  updateAllocationPct: (allocationId, nextPct) => {
    const clamped = Math.max(5, Math.min(100, Math.round(nextPct)));
    const { sourceMode, rawEmployees, allocations, projects, thresholds } = get();
    if (sourceMode === 'LIVE_API') {
      void api
        .patch(`/api/allocations/${allocationId}`, {
          allocationPct: clamped,
          overrideAuthorized: true,
          overrideReason: 'Adjusted interactively from 3D Workforce Universe',
        })
        .then(() => get().fetchLiveSnapshot())
        .catch(() => {});
      return;
    }
    const nextAllocations = allocations.map((a) =>
      a.id === allocationId ? { ...a, allocationPct: clamped } : a,
    );
    const employees = hydrateEmployees(rawEmployees, nextAllocations, projects, thresholds);
    set({ allocations: nextAllocations, employees });
  },

  addAllocation: (employeeId, projectId, allocationPct) => {
    const { sourceMode, rawEmployees, allocations, projects, thresholds } = get();
    const emp = rawEmployees.find((e) => e.id === employeeId);
    if (!emp) return;
    if (sourceMode === 'LIVE_API') {
      const today = new Date().toISOString().slice(0, 10);
      const end = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);
      void api
        .post('/api/allocations', {
          employeeId,
          projectId,
          roleOnProject: emp.roleTitle,
          allocationPct: Math.max(5, Math.min(100, Math.round(allocationPct))),
          startDate: today,
          endDate: end,
          overrideAuthorized: true,
          overrideReason: 'Quick allocation from 3D Workforce Universe',
        })
        .then(() => get().fetchLiveSnapshot())
        .catch(() => {});
      return;
    }
    const existing = allocations.find(
      (a) => a.employeeId === employeeId && a.projectId === projectId,
    );
    const nextAllocations = existing
      ? allocations.map((a) =>
          a.id === existing.id
            ? { ...a, allocationPct: Math.min(100, a.allocationPct + allocationPct) }
            : a,
        )
      : [
          ...allocations,
          {
            id: `alloc-live-${clientAllocSeq++}`,
            employeeId,
            projectId,
            roleOnProject: emp.roleTitle,
            allocationPct: Math.max(5, Math.min(100, Math.round(allocationPct))),
            startDate: new Date().toISOString().slice(0, 10),
            endDate: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
          },
        ];
    const employees = hydrateEmployees(rawEmployees, nextAllocations, projects, thresholds);
    set({ allocations: nextAllocations, employees });
  },

  removeAllocation: (allocationId) => {
    const { sourceMode, rawEmployees, allocations, projects, thresholds } = get();
    if (sourceMode === 'LIVE_API') {
      void api
        .delete(`/api/allocations/${allocationId}`)
        .then(() => get().fetchLiveSnapshot())
        .catch(() => {});
      return;
    }
    const nextAllocations = allocations.filter((a) => a.id !== allocationId);
    const employees = hydrateEmployees(rawEmployees, nextAllocations, projects, thresholds);
    set({ allocations: nextAllocations, employees });
  },

  toggleEmployeeLeave: (employeeId) => {
    const { sourceMode, rawEmployees, allocations, projects, thresholds } = get();
    const target = rawEmployees.find((e) => e.id === employeeId);
    if (!target) return;
    if (sourceMode === 'LIVE_API') {
      void api
        .patch(`/api/employees/${employeeId}`, {
          employmentStatus: target.onLeave ? 'ACTIVE' : 'ON_LEAVE',
        })
        .then(() => get().fetchLiveSnapshot())
        .catch(() => {});
      return;
    }
    const nextRaw = rawEmployees.map((e) =>
      e.id === employeeId ? { ...e, onLeave: !e.onLeave } : e,
    );
    const employees = hydrateEmployees(nextRaw, allocations, projects, thresholds);
    set({ rawEmployees: nextRaw, employees });
  },

  updateThresholds: (thresholds) => {
    const { rawEmployees, allocations, projects } = get();
    const employees = hydrateEmployees(rawEmployees, allocations, projects, thresholds);
    set({ thresholds, employees });
  },

  resetThresholds: () => {
    const { rawEmployees, allocations, projects } = get();
    const employees = hydrateEmployees(
      rawEmployees,
      allocations,
      projects,
      DEFAULT_WORKFORCE_THRESHOLDS,
    );
    set({ thresholds: DEFAULT_WORKFORCE_THRESHOLDS, employees });
  },
}));

registerSpatialRefreshHandler(() => {
  const st = useWorkforceStore.getState();
  if (st.sourceMode === 'LIVE_API') {
    void st.fetchLiveSnapshot();
  }
});

export function matchesWorkforceFilters(
  emp: HydratedWorkforceEmployee,
  filters: UniverseFilters,
  departmentName?: string,
  teamName?: string,
): boolean {
  const effectiveDept = filters.isolatedDepartmentId ?? filters.departmentId;
  if (effectiveDept && emp.departmentId !== effectiveDept) return false;
  if (filters.workloadState && emp.visualState !== filters.workloadState) return false;
  if (filters.availabilityStatus && emp.availabilityStatus !== filters.availabilityStatus) {
    return false;
  }
  if (filters.skillName) {
    const matchingSkill = emp.skills.find((s) => s.name === filters.skillName);
    if (!matchingSkill) return false;
    if (filters.minProficiency && matchingSkill.proficiency < filters.minProficiency) {
      return false;
    }
  } else if (filters.minProficiency && emp.maxProficiency < filters.minProficiency) {
    return false;
  }

  const q = filters.search.trim().toLowerCase();
  if (q.length > 0) {
    const hit =
      emp.displayName.toLowerCase().includes(q) ||
      emp.employeeCode.toLowerCase().includes(q) ||
      emp.roleTitle.toLowerCase().includes(q) ||
      (departmentName?.toLowerCase().includes(q) ?? false) ||
      (teamName?.toLowerCase().includes(q) ?? false) ||
      emp.skills.some((s) => s.name.toLowerCase().includes(q));
    if (!hit) return false;
  }
  return true;
}
