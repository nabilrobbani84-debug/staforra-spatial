import type {
  AvailabilityStatus,
  HydratedWorkforceEmployee,
  WorkloadVisualState,
} from '@staffora/shared';

export type FloorIndex = 0 | 1 | 2;
export type FloorFilter = 'ALL' | FloorIndex;

export type CameraPresetId = 'ISOMETRIC' | 'TOP' | 'SIDE' | 'FRONT' | 'FREE';

export type SpatialStatusTone = 'AVAILABLE' | 'ACTIVE' | 'HIGH_LOAD' | 'ALERT' | 'ON_LEAVE';

export type ZoneCategory =
  | 'ACOUSTIC_POD'
  | 'WORKSTATIONS'
  | 'VERIFIED_DESK'
  | 'MEETING_ROOM'
  | 'STUDIO_ZONE'
  | 'COLLABORATION_HUB'
  | 'FOCUS_SUITE'
  | 'OBSERVATION_DECK'
  | 'ANALYTICS_SUITE'
  | 'EXECUTIVE_OFFICE';

export interface DigitalTwinLayers {
  readonly trackingPaths: boolean;
  readonly dwellClocks: boolean;
  readonly heatmap: boolean;
  readonly zoneLabels: boolean;
  readonly avatars: boolean;
  readonly allocations: boolean;
}

export interface SpatialWaypoint {
  readonly x: number;
  readonly z: number;
}

export interface SpatialZoneNode {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly subtitle: string;
  readonly category: ZoneCategory;
  readonly floor: FloorIndex;
  readonly departmentId: string | null;
  readonly departmentName: string;
  readonly accentColor: string;
  /** Center & footprint in local floor coordinates */
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly labelOffset: readonly [number, number, number];
  /** Live PostgreSQL derived occupancy metrics */
  readonly occupantIds: readonly string[];
  readonly occupantCount: number;
  readonly maxCapacity: number;
  readonly occupancyPct: number;
  readonly avgWorkloadPct: number;
  readonly overallocatedCount: number;
  readonly status: SpatialStatusTone;
  readonly isVerifiedPad?: boolean;
  /** Simulated indoor telemetry — explicitly labeled DEMO in UI */
  readonly simulatedDwellSec: number;
  readonly simulatedTempC: number;
  readonly simulatedCo2Ppm: number;
  readonly operationalNote: string;
}

export interface SpatialAvatarNode {
  readonly id: string;
  readonly employee: HydratedWorkforceEmployee;
  readonly departmentName: string;
  readonly teamName: string;
  readonly zoneId: string;
  readonly zoneName: string;
  readonly floor: FloorIndex;
  readonly x: number;
  readonly z: number;
  readonly facingY: number;
  readonly status: SpatialStatusTone;
  readonly visualState: WorkloadVisualState;
  readonly availabilityStatus: AvailabilityStatus;
  readonly colorHex: string;
  readonly ringColorHex: string;
  readonly waypoints: readonly SpatialWaypoint[] | null;
  readonly walkSpeed: number;
  readonly phase: number;
  /** Simulated indoor dwell duration (DEMO) */
  readonly simulatedDwellSec: number;
  readonly hasAlertClock: boolean;
  readonly clockId?: string;
}

export interface TrajectoryNodeAnchor {
  readonly floor: FloorIndex;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface TrajectoryPathDef {
  readonly id: string;
  readonly label: string;
  readonly colorHex: string;
  readonly nodes: readonly TrajectoryNodeAnchor[];
  readonly speed: number;
  readonly isSimulated: true;
}

export interface DwellClockAnchor {
  readonly id: string;
  readonly floor: FloorIndex;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly label: string;
  readonly severity: 'WARNING' | 'CRITICAL';
  readonly targetType: 'EMPLOYEE' | 'ZONE';
  readonly targetId: string;
  readonly durationSec: number;
}

export interface HeatmapSpot {
  readonly u: number;
  readonly v: number;
  readonly radius: number;
  readonly intensity: 'low' | 'med' | 'high';
  readonly weight: number;
}

export interface FloorHeatmapConfig {
  readonly floor: FloorIndex;
  readonly width: number;
  readonly depth: number;
  readonly x: number;
  readonly z: number;
  readonly spots: readonly HeatmapSpot[];
}

export interface AllocationConduit3D {
  readonly id: string;
  readonly employeeId: string;
  readonly employeeName: string;
  readonly projectId: string;
  readonly projectCode: string;
  readonly projectName: string;
  readonly allocationPct: number;
  readonly colorHex: string;
  readonly startFloor: FloorIndex;
  readonly startLocal: readonly [number, number, number];
  readonly endFloor: FloorIndex;
  readonly endLocal: readonly [number, number, number];
}

export interface BuildingKpiSummary {
  readonly totalEmployees: number;
  readonly visibleOccupants: number;
  readonly activeAlerts: number;
  readonly avgUtilizationPct: number;
  readonly readyZonesCount: number;
  readonly overallocatedCount: number;
  readonly activeAllocationsCount: number;
}

export interface DigitalTwinBuildingModel {
  readonly zones: readonly SpatialZoneNode[];
  readonly avatars: readonly SpatialAvatarNode[];
  readonly paths: readonly TrajectoryPathDef[];
  readonly clocks: readonly DwellClockAnchor[];
  readonly heatmaps: readonly FloorHeatmapConfig[];
  readonly conduits: readonly AllocationConduit3D[];
  readonly kpis: BuildingKpiSummary;
  readonly zoneById: ReadonlyMap<string, SpatialZoneNode>;
  readonly avatarById: ReadonlyMap<string, SpatialAvatarNode>;
}

export type DigitalTwinSelection =
  | { readonly type: 'EMPLOYEE'; readonly id: string }
  | { readonly type: 'ZONE'; readonly id: string };

export interface DispatchRippleEvent {
  readonly id: string;
  readonly floor: FloorIndex;
  readonly x: number;
  readonly z: number;
  readonly colorHex: string;
  readonly createdAt: number;
}

export const FLOOR_HEIGHT = 3.55;
export const EXPLODE_GAP = 3.6;

export const FLOOR_META: readonly {
  readonly index: FloorIndex;
  readonly code: string;
  readonly title: string;
  readonly subtitle: string;
}[] = [
  {
    index: 0,
    code: 'L1',
    title: 'Level 1 — Operations & Engineering Deck',
    subtitle: 'Acoustic Pod, Workstations, Verified Desk & Main Meeting Hub',
  },
  {
    index: 1,
    code: 'L2',
    title: 'Level 2 — Collaboration & Core Studio',
    subtitle: 'Design Studio, Central Collaboration Hub & Glass Focus Suite',
  },
  {
    index: 2,
    code: 'L3',
    title: 'Level 3 — Analytics & Executive Penthouse',
    subtitle: 'Observation Deck, Telemetry Command Suite & Leadership Office',
  },
] as const;
