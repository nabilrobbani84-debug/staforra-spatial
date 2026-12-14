import type {
  HydratedWorkforceEmployee,
  WorkforceAllocationRecord,
  WorkforceDepartmentRecord,
  WorkforceProjectRecord,
  WorkforceTeamRecord,
} from '@staffora/shared';
import type {
  AllocationConduit3D,
  DigitalTwinBuildingModel,
  DwellClockAnchor,
  FloorHeatmapConfig,
  FloorIndex,
  HeatmapSpot,
  SpatialAvatarNode,
  SpatialStatusTone,
  SpatialWaypoint,
  SpatialZoneNode,
  TrajectoryPathDef,
  ZoneCategory,
} from '../types/digitalTwin.types';

interface ArchitecturalZoneBlueprint {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly subtitle: string;
  readonly category: ZoneCategory;
  readonly floor: FloorIndex;
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly maxCapacity: number;
  readonly labelOffset: readonly [number, number, number];
  readonly isVerifiedPad?: boolean;
  /** Pre-validated furniture-free standing/seating slots inside the zone */
  readonly slots: readonly { readonly x: number; readonly z: number; readonly facingY: number }[];
  /** Optional corridor patrol loop for moving avatars (furniture-free) */
  readonly patrolWaypoints?: readonly SpatialWaypoint[];
  readonly baseTempC: number;
  readonly baseCo2Ppm: number;
  readonly note: string;
}

/**
 * 10 Architectural Zones positioned cleanly on the 3-floor staggered cutaway slabs
 * (zero clipping with walls, desks, conference tables, or glass partitions).
 */
export const ARCHITECTURAL_ZONE_BLUEPRINTS: readonly ArchitecturalZoneBlueprint[] = [
  // ========================= LEVEL 1 — GROUND FLOOR =========================
  {
    id: 'ZN-ACOUSTIC',
    code: 'L1-WEST',
    name: 'Acoustic Focus Pod',
    subtitle: 'Level 1 West • Soundproof Deep-Work Wing',
    category: 'ACOUSTIC_POD',
    floor: 0,
    x: -9.0,
    z: 1.0,
    width: 4.4,
    depth: 5.8,
    maxCapacity: 3,
    labelOffset: [-10.2, 0.25, 4.7],
    slots: [
      { x: -8.6, z: 2.3, facingY: 0.35 },
      { x: -10.1, z: 1.5, facingY: 0.7 },
      { x: -8.2, z: -0.2, facingY: -0.4 },
    ],
    baseTempC: 21.6,
    baseCo2Ppm: 420,
    note: 'Acoustic dampening panel wall active (-38 dB). Dedicated for confidential architecture & deep focus.',
  },
  {
    id: 'ZN-WORKSTATIONS',
    code: 'L1-CORE',
    name: 'Engineering Workstations',
    subtitle: 'Level 1 Center • Platform & Core Delivery Floor',
    category: 'WORKSTATIONS',
    floor: 0,
    x: -2.4,
    z: 0.4,
    width: 7.4,
    depth: 6.4,
    maxCapacity: 8,
    labelOffset: [-2.8, 2.35, -3.4],
    slots: [
      { x: -4.2, z: 0.4, facingY: 0 },
      { x: -2.2, z: 0.4, facingY: 0.1 },
      { x: -0.2, z: 0.4, facingY: -0.15 },
      { x: -4.0, z: 3.5, facingY: Math.PI },
      { x: -1.8, z: 3.5, facingY: Math.PI },
      { x: 0.2, z: 3.5, facingY: Math.PI },
      { x: -3.6, z: -3.2, facingY: 0.2 },
      { x: -1.0, z: -3.2, facingY: -0.2 },
    ],
    patrolWaypoints: [
      { x: -4.4, z: 0.45 },
      { x: 0.8, z: 0.45 },
    ],
    baseTempC: 22.1,
    baseCo2Ppm: 465,
    note: 'Primary multi-monitor engineering benches synchronized with live sprint workload telemetry.',
  },
  {
    id: 'ZN-VERIFIED',
    code: 'L1-READY',
    name: 'Verified Ready Desk',
    subtitle: 'Level 1 East • Available Capacity Bench B4',
    category: 'VERIFIED_DESK',
    floor: 0,
    x: 5.4,
    z: -0.45,
    width: 3.2,
    depth: 2.9,
    maxCapacity: 3,
    labelOffset: [5.4, 1.85, -0.45],
    isVerifiedPad: true,
    slots: [
      { x: 4.5, z: -1.2, facingY: 0.4 },
      { x: 6.3, z: -1.2, facingY: -0.4 },
      { x: 5.4, z: -3.7, facingY: 0 },
    ],
    baseTempC: 21.4,
    baseCo2Ppm: 395,
    note: 'Verified high-headroom talent & flex seating zone ready for immediate project staffing allocation.',
  },
  {
    id: 'ZN-MEETING',
    code: 'L1-OPS',
    name: 'Main Meeting Hub',
    subtitle: 'Level 1 Front-Right • Client & Ops Briefing Wing',
    category: 'MEETING_ROOM',
    floor: 0,
    x: 6.4,
    z: 4.5,
    width: 6.4,
    depth: 3.8,
    maxCapacity: 6,
    labelOffset: [5.6, 0.25, 7.3],
    slots: [
      { x: 5.5, z: 3.4, facingY: 0.2 },
      { x: 7.5, z: 3.4, facingY: -0.3 },
      { x: 9.8, z: 4.6, facingY: -1.2 },
      { x: 4.2, z: 5.6, facingY: 0.5 },
      { x: 6.6, z: 5.8, facingY: -0.4 },
      { x: 8.6, z: 2.4, facingY: -0.8 },
    ],
    patrolWaypoints: [
      { x: 4.5, z: 3.45 },
      { x: 7.4, z: 3.45 },
      { x: 7.4, z: 5.7 },
      { x: 4.5, z: 5.7 },
    ],
    baseTempC: 22.5,
    baseCo2Ppm: 480,
    note: 'Glass-partitioned client delivery & cross-functional staffing coordination hub.',
  },

  // ========================= LEVEL 2 — MEZZANINE FLOOR =========================
  {
    id: 'ZN-STUDIO',
    code: 'L2-WEST',
    name: 'Product Design Studio',
    subtitle: 'Level 2 West • Spatial UX & Brand Architecture',
    category: 'STUDIO_ZONE',
    floor: 1,
    x: -7.8,
    z: -0.8,
    width: 5.6,
    depth: 6.0,
    maxCapacity: 5,
    labelOffset: [-8.6, 2.4, 2.2],
    slots: [
      { x: -7.2, z: 0.8, facingY: 0.3 },
      { x: -9.4, z: 0.6, facingY: 0.6 },
      { x: -6.4, z: -2.4, facingY: -0.4 },
      { x: -9.2, z: -2.8, facingY: 0.2 },
      { x: -5.4, z: 1.8, facingY: -0.5 },
    ],
    baseTempC: 22.0,
    baseCo2Ppm: 445,
    note: 'Mezzanine studio for spatial UX, interactive prototyping, and visual architecture reviews.',
  },
  {
    id: 'ZN-COLLAB',
    code: 'L2-HUB',
    name: 'Collaboration Hub',
    subtitle: 'Level 2 Center • Agile Delivery & Architecture Core',
    category: 'COLLABORATION_HUB',
    floor: 1,
    x: -1.0,
    z: 0.8,
    width: 6.4,
    depth: 5.0,
    maxCapacity: 6,
    labelOffset: [-1.2, 2.7, 2.5],
    slots: [
      { x: -2.0, z: 2.35, facingY: Math.PI },
      { x: -0.5, z: 2.35, facingY: Math.PI },
      { x: 1.2, z: 2.1, facingY: -2.4 },
      { x: -2.2, z: -1.1, facingY: 0.2 },
      { x: 0.4, z: -1.1, facingY: -0.2 },
      { x: 2.0, z: 0.8, facingY: -1.5 },
    ],
    patrolWaypoints: [
      { x: -0.6, z: 2.55 },
      { x: 1.9, z: 2.55 },
      { x: 1.9, z: -1.0 },
      { x: -0.6, z: -1.0 },
    ],
    baseTempC: 23.1,
    baseCo2Ppm: 585,
    note: 'Central conference core with wide telemetry display wall for sprint & capacity alignment.',
  },
  {
    id: 'ZN-FOCUS',
    code: 'L2-EAST',
    name: 'Glass Focus Suite',
    subtitle: 'Level 2 East • Cloud, SRE & Security Operations',
    category: 'FOCUS_SUITE',
    floor: 1,
    x: 6.2,
    z: 0.6,
    width: 5.4,
    depth: 5.4,
    maxCapacity: 5,
    labelOffset: [6.8, 2.55, 3.0],
    slots: [
      { x: 5.4, z: 0.0, facingY: 0.2 },
      { x: 7.0, z: 0.1, facingY: -0.3 },
      { x: 4.8, z: 2.7, facingY: Math.PI },
      { x: 7.4, z: 2.7, facingY: Math.PI },
      { x: 6.2, z: -2.6, facingY: 0 },
    ],
    patrolWaypoints: [
      { x: 4.7, z: 2.85 },
      { x: 7.6, z: 2.85 },
      { x: 7.6, z: -0.1 },
      { x: 4.7, z: -0.1 },
    ],
    baseTempC: 22.4,
    baseCo2Ppm: 495,
    note: 'Glass-enclosed operations suite monitoring platform reliability, cloud infrastructure & incident queues.',
  },

  // ========================= LEVEL 3 — UPPER DECK =========================
  {
    id: 'ZN-OBSERVATION',
    code: 'L3-WEST',
    name: 'Observation Deck',
    subtitle: 'Level 3 West • Resource Strategy Mezzanine',
    category: 'OBSERVATION_DECK',
    floor: 2,
    x: -8.4,
    z: -2.0,
    width: 5.6,
    depth: 5.6,
    maxCapacity: 4,
    labelOffset: [-8.4, 2.4, 0.3],
    slots: [
      { x: -7.8, z: -1.4, facingY: 0.5 },
      { x: -9.4, z: -1.6, facingY: 0.8 },
      { x: -7.2, z: -3.2, facingY: 0.2 },
      { x: -9.6, z: -3.0, facingY: 0.4 },
    ],
    baseTempC: 21.8,
    baseCo2Ppm: 420,
    note: 'Upper architectural vantage point overseeing multi-floor organizational health & staffing balance.',
  },
  {
    id: 'ZN-ANALYTICS',
    code: 'L3-CORE',
    name: 'Analytics Command Suite',
    subtitle: 'Level 3 Center • AI & Data Science Lab',
    category: 'ANALYTICS_SUITE',
    floor: 2,
    x: 0.4,
    z: -3.1,
    width: 9.2,
    depth: 4.2,
    maxCapacity: 6,
    labelOffset: [0.4, 2.95, -4.1],
    slots: [
      { x: -1.2, z: -1.9, facingY: Math.PI },
      { x: 0.6, z: -1.9, facingY: Math.PI },
      { x: 2.4, z: -1.9, facingY: Math.PI },
      { x: -2.8, z: -2.1, facingY: 2.6 },
      { x: 3.6, z: -2.4, facingY: -2.4 },
      { x: -0.2, z: -4.4, facingY: 0 },
    ],
    patrolWaypoints: [
      { x: -2.6, z: -1.75 },
      { x: 3.0, z: -1.75 },
    ],
    baseTempC: 23.3,
    baseCo2Ppm: 615,
    note: 'Dual-display telemetry command suite powering workforce forecasting and AI staffing intelligence.',
  },
  {
    id: 'ZN-EXECUTIVE',
    code: 'L3-EAST',
    name: 'Executive Suite',
    subtitle: 'Level 3 East • Leadership & Portfolio Governance',
    category: 'EXECUTIVE_OFFICE',
    floor: 2,
    x: 7.6,
    z: -1.3,
    width: 5.6,
    depth: 5.6,
    maxCapacity: 4,
    labelOffset: [8.6, 2.75, -1.0],
    slots: [
      { x: 7.1, z: -0.1, facingY: Math.PI },
      { x: 8.3, z: -0.1, facingY: Math.PI },
      { x: 6.4, z: -2.8, facingY: 0.3 },
      { x: 8.6, z: -2.6, facingY: -0.4 },
    ],
    baseTempC: 21.9,
    baseCo2Ppm: 440,
    note: 'Glass-partitioned leadership deck for executive approvals, quarterly capacity planning & portfolio reviews.',
  },
];

export const STATUS_COLORS: Record<SpatialStatusTone, { body: string; ring: string; label: string }> = {
  AVAILABLE: { body: '#10b981', ring: '#34d399', label: 'Available' },
  ACTIVE: { body: '#0ea5e9', ring: '#38bdf8', label: 'Active' },
  HIGH_LOAD: { body: '#f59e0b', ring: '#fbbf24', label: 'High Load' },
  ALERT: { body: '#ef4444', ring: '#f87171', label: 'Overload Alert' },
  ON_LEAVE: { body: '#64748b', ring: '#94a3b8', label: 'On Leave' },
};

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function deriveEmployeeStatus(emp: HydratedWorkforceEmployee): SpatialStatusTone {
  if (emp.onLeave || emp.availabilityStatus === 'ON_LEAVE') return 'ON_LEAVE';
  if (emp.visualState === 'OVERALLOCATED') return 'ALERT';
  if (emp.visualState === 'NEARING_CAPACITY') return 'HIGH_LOAD';
  if (emp.visualState === 'AVAILABLE') return 'AVAILABLE';
  return 'ACTIVE';
}

/**
 * Deterministic assignment of each real PostgreSQL employee to an architectural zone
 * based on department code/name, role seniority, and workload availability.
 */
function pickZoneIdForEmployee(
  emp: HydratedWorkforceEmployee,
  dept: WorkforceDepartmentRecord | undefined,
  slotCursorByZone: Map<string, number>,
): string {
  const deptText = `${dept?.code ?? ''} ${dept?.name ?? ''}`.toLowerCase();
  const roleText = `${emp.roleTitle} ${emp.seniority}`.toLowerCase();

  let preferredZones: string[];

  if (
    roleText.includes('director') ||
    roleText.includes('vp') ||
    roleText.includes('chief') ||
    roleText.includes('head') ||
    roleText.includes('principal')
  ) {
    preferredZones = ['ZN-EXECUTIVE', 'ZN-OBSERVATION', 'ZN-COLLAB'];
  } else if (deptText.includes('ai') || deptText.includes('data') || deptText.includes('analytics')) {
    preferredZones = ['ZN-ANALYTICS', 'ZN-OBSERVATION', 'ZN-COLLAB'];
  } else if (deptText.includes('design') || deptText.includes('ux') || deptText.includes('product')) {
    preferredZones = ['ZN-STUDIO', 'ZN-COLLAB', 'ZN-OBSERVATION'];
  } else if (deptText.includes('cloud') || deptText.includes('infra') || deptText.includes('security') || deptText.includes('ops')) {
    preferredZones = ['ZN-FOCUS', 'ZN-MEETING', 'ZN-WORKSTATIONS'];
  } else if (deptText.includes('hr') || deptText.includes('people') || deptText.includes('delivery') || deptText.includes('pm')) {
    preferredZones = ['ZN-MEETING', 'ZN-COLLAB', 'ZN-EXECUTIVE'];
  } else if (emp.visualState === 'AVAILABLE' && !emp.onLeave) {
    preferredZones = ['ZN-VERIFIED', 'ZN-ACOUSTIC', 'ZN-WORKSTATIONS'];
  } else {
    preferredZones = ['ZN-WORKSTATIONS', 'ZN-COLLAB', 'ZN-ACOUSTIC', 'ZN-FOCUS'];
  }

  for (const zid of preferredZones) {
    const bp = ARCHITECTURAL_ZONE_BLUEPRINTS.find((z) => z.id === zid);
    if (!bp) continue;
    const used = slotCursorByZone.get(zid) ?? 0;
    if (used < bp.slots.length) return zid;
  }

  // Fallback to the least crowded architectural zone so no one overlaps
  let bestZone = ARCHITECTURAL_ZONE_BLUEPRINTS[1]!.id;
  let lowestRatio = Infinity;
  for (const bp of ARCHITECTURAL_ZONE_BLUEPRINTS) {
    const used = slotCursorByZone.get(bp.id) ?? 0;
    const ratio = used / Math.max(1, bp.slots.length);
    if (ratio < lowestRatio) {
      lowestRatio = ratio;
      bestZone = bp.id;
    }
  }
  return bestZone;
}

export function buildDigitalTwinModel(params: {
  departments: readonly WorkforceDepartmentRecord[];
  teams: readonly WorkforceTeamRecord[];
  projects: readonly WorkforceProjectRecord[];
  employees: readonly HydratedWorkforceEmployee[];
  allocations: readonly WorkforceAllocationRecord[];
  resolvedAlertIds?: readonly string[];
  reservedZoneIds?: readonly string[];
}): DigitalTwinBuildingModel {
  const {
    departments,
    teams,
    projects,
    employees,
    allocations,
    resolvedAlertIds = [],
    reservedZoneIds = [],
  } = params;

  const deptById = new Map(departments.map((d) => [d.id, d]));
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const projectById = new Map(projects.map((p) => [p.id, p]));
  const resolvedSet = new Set(resolvedAlertIds);
  const reservedSet = new Set(reservedZoneIds);

  // Cap rendered architectural avatars to 48 for crisp interior readability (even if 600/1200 stress preset selected)
  const displayEmployees = employees.slice(0, 48);

  const slotCursorByZone = new Map<string, number>();
  const occupantsByZone = new Map<string, HydratedWorkforceEmployee[]>();
  const avatars: SpatialAvatarNode[] = [];

  displayEmployees.forEach((emp, idx) => {
    const dept = deptById.get(emp.departmentId);
    const team = teamById.get(emp.teamId);
    const zoneId = pickZoneIdForEmployee(emp, dept, slotCursorByZone);
    const bp =
      ARCHITECTURAL_ZONE_BLUEPRINTS.find((z) => z.id === zoneId) ?? ARCHITECTURAL_ZONE_BLUEPRINTS[1]!;

    const slotIdx = slotCursorByZone.get(zoneId) ?? 0;
    slotCursorByZone.set(zoneId, slotIdx + 1);

    const slot = bp.slots[slotIdx % bp.slots.length]!;
    // Slight deterministic offset only if a zone overflows its base slot count
    const overflowRing = Math.floor(slotIdx / bp.slots.length);
    const jitterAngle = (hashString(emp.id) % 360) * (Math.PI / 180);
    const x = slot.x + (overflowRing > 0 ? Math.cos(jitterAngle) * 0.65 * overflowRing : 0);
    const z = slot.z + (overflowRing > 0 ? Math.sin(jitterAngle) * 0.65 * overflowRing : 0);

    const rawStatus = deriveEmployeeStatus(emp);
    const isResolved = resolvedSet.has(emp.id);
    const status: SpatialStatusTone = rawStatus === 'ALERT' && isResolved ? 'ACTIVE' : rawStatus;
    const palette = STATUS_COLORS[status];

    // Give first eligible non-alert, non-leave occupant in patrol zones a smooth corridor walk path
    const canPatrol =
      Boolean(bp.patrolWaypoints) &&
      slotIdx === 0 &&
      status !== 'ALERT' &&
      status !== 'ON_LEAVE';

    const seed = hashString(emp.id);
    const simulatedDwellSec =
      status === 'ALERT'
        ? 4200 + (seed % 2400)
        : status === 'HIGH_LOAD'
          ? 2400 + (seed % 1500)
          : 480 + (seed % 1900);

    const hasAlertClock = status === 'ALERT';
    const clockId = hasAlertClock ? `CLK-EMP-${emp.id}` : undefined;

    avatars.push({
      id: emp.id,
      employee: emp,
      departmentName: dept?.name ?? 'Enterprise Core',
      teamName: team?.name ?? 'Core Team',
      zoneId: bp.id,
      zoneName: bp.name,
      floor: bp.floor,
      x,
      z,
      facingY: slot.facingY,
      status,
      visualState: emp.visualState,
      availabilityStatus: emp.availabilityStatus,
      colorHex: palette.body,
      ringColorHex: palette.ring,
      waypoints: canPatrol && bp.patrolWaypoints ? bp.patrolWaypoints : null,
      walkSpeed: 0.72 + ((seed % 30) / 100),
      phase: idx * 0.73,
      simulatedDwellSec,
      hasAlertClock,
      clockId,
    });

    const list = occupantsByZone.get(bp.id) ?? [];
    list.push(emp);
    occupantsByZone.set(bp.id, list);
  });

  // Build live Spatial Zones from real occupants
  const zones: SpatialZoneNode[] = ARCHITECTURAL_ZONE_BLUEPRINTS.map((bp) => {
    const occupants = occupantsByZone.get(bp.id) ?? [];
    const occupantCount = occupants.length;
    const occupancyPct = Math.min(100, Math.round((occupantCount / bp.maxCapacity) * 100));
    const avgWorkloadPct =
      occupantCount > 0
        ? Math.round(occupants.reduce((acc, e) => acc + e.workloadPct, 0) / occupantCount)
        : 0;
    const overallocatedCount = occupants.filter(
      (e) => e.visualState === 'OVERALLOCATED' && !resolvedSet.has(e.id),
    ).length;

    // Dominant department in this zone
    const deptCounts = new Map<string, number>();
    for (const o of occupants) {
      deptCounts.set(o.departmentId, (deptCounts.get(o.departmentId) ?? 0) + 1);
    }
    let topDeptId: string | null = null;
    let topCount = 0;
    for (const [did, c] of deptCounts.entries()) {
      if (c > topCount) {
        topDeptId = did;
        topCount = c;
      }
    }
    const topDept = topDeptId ? deptById.get(topDeptId) : undefined;

    const zoneResolved = resolvedSet.has(bp.id);
    const zoneReserved = reservedSet.has(bp.id);
    let status: SpatialStatusTone;
    if ((overallocatedCount > 0 || occupancyPct >= 100) && !zoneResolved) {
      status = 'ALERT';
    } else if (occupancyPct >= 80 || avgWorkloadPct >= 88) {
      status = 'HIGH_LOAD';
    } else if (occupantCount === 0 || (bp.isVerifiedPad && !zoneReserved && avgWorkloadPct <= 45)) {
      status = 'AVAILABLE';
    } else {
      status = 'ACTIVE';
    }

    const simulatedDwellSec =
      occupantCount === 0
        ? 0
        : status === 'ALERT'
          ? 5200 + (hashString(bp.id) % 1400)
          : 1100 + (hashString(bp.id) % 1800);

    const simulatedTempC = Number((bp.baseTempC + (occupancyPct / 100) * 1.9).toFixed(1));
    const simulatedCo2Ppm = Math.round(bp.baseCo2Ppm + occupantCount * 38);

    const operationalNote = zoneReserved
      ? `Zone reserved for upcoming spatial staffing session. ${bp.note}`
      : overallocatedCount > 0 && !zoneResolved
        ? `CAPACITY ALERT: ${overallocatedCount} overallocated team member(s) detected in ${bp.name}. Recommend workload rebalancing.`
        : bp.note;

    return {
      id: bp.id,
      code: bp.code,
      name: bp.name,
      subtitle: bp.subtitle,
      category: bp.category,
      floor: bp.floor,
      departmentId: topDept?.id ?? null,
      departmentName: topDept?.name ?? 'Shared Enterprise Space',
      accentColor: topDept?.accentColor ?? '#38bdf8',
      x: bp.x,
      z: bp.z,
      width: bp.width,
      depth: bp.depth,
      labelOffset: bp.labelOffset,
      occupantIds: occupants.map((o) => o.id),
      occupantCount,
      maxCapacity: bp.maxCapacity,
      occupancyPct,
      avgWorkloadPct,
      overallocatedCount,
      status,
      isVerifiedPad: bp.isVerifiedPad,
      simulatedDwellSec,
      simulatedTempC,
      simulatedCo2Ppm,
      operationalNote,
    };
  });

  // Build Dwell Clocks (for overallocated/alert employees & peak-load zones)
  const clocks: DwellClockAnchor[] = [];
  const usedClockKeys = new Set<string>();

  for (const av of avatars) {
    if (av.hasAlertClock && av.clockId && clocks.length < 6) {
      usedClockKeys.add(av.zoneId);
      clocks.push({
        id: av.clockId,
        floor: av.floor,
        x: av.x + 0.55,
        y: 2.05,
        z: av.z - 0.35,
        label: `${av.employee.displayName} • ${av.employee.workloadPct}% load`,
        severity: 'CRITICAL',
        targetType: 'EMPLOYEE',
        targetId: av.id,
        durationSec: av.simulatedDwellSec,
      });
    }
  }

  for (const zn of zones) {
    if (
      (zn.status === 'ALERT' || zn.status === 'HIGH_LOAD') &&
      !usedClockKeys.has(zn.id) &&
      !resolvedSet.has(zn.id) &&
      clocks.length < 6
    ) {
      clocks.push({
        id: `CLK-ZN-${zn.id}`,
        floor: zn.floor,
        x: zn.x + zn.width * 0.28,
        y: 1.75,
        z: zn.z + zn.depth * 0.22,
        label: `${zn.name} • ${zn.occupancyPct}% occupancy`,
        severity: zn.status === 'ALERT' ? 'CRITICAL' : 'WARNING',
        targetType: 'ZONE',
        targetId: zn.id,
        durationSec: zn.simulatedDwellSec,
      });
    }
  }

  // Multi-floor architectural trajectory paths (DEMO simulated movement flows anchored to floors)
  const paths: TrajectoryPathDef[] = [
    {
      id: 'PATH-EXEC-COLLAB',
      label: 'L3 Observation → L2 Collaboration Core',
      colorHex: '#38bdf8',
      speed: 0.14,
      isSimulated: true,
      nodes: [
        { floor: 2, x: -7.8, y: 0.14, z: -1.6 },
        { floor: 2, x: -5.4, y: 0.14, z: -0.6 },
        { floor: 1, x: -5.4, y: 1.85, z: -0.6 },
        { floor: 1, x: -2.0, y: 0.14, z: 0.9 },
        { floor: 1, x: 2.0, y: 0.14, z: 0.8 },
      ],
    },
    {
      id: 'PATH-EXEC-OPS',
      label: 'L3 Executive → L2 Focus → L1 Meeting Hub',
      colorHex: '#38bdf8',
      speed: 0.17,
      isSimulated: true,
      nodes: [
        { floor: 2, x: 7.7, y: 0.14, z: -2.6 },
        { floor: 2, x: 5.8, y: 0.14, z: -0.4 },
        { floor: 1, x: 5.8, y: 0.14, z: -0.4 },
        { floor: 1, x: 8.8, y: 0.14, z: 1.4 },
        { floor: 0, x: 8.8, y: 0.14, z: 1.4 },
        { floor: 0, x: 9.8, y: 0.14, z: 4.6 },
      ],
    },
    {
      id: 'PATH-READY-FLOW',
      label: 'L1 Acoustic → L2 Collab → L1 Verified Desk → Meeting',
      colorHex: '#22c55e',
      speed: 0.13,
      isSimulated: true,
      nodes: [
        { floor: 0, x: -8.6, y: 0.14, z: 2.3 },
        { floor: 0, x: -8.6, y: 0.14, z: -0.8 },
        { floor: 1, x: -8.6, y: 0.14, z: -0.8 },
        { floor: 1, x: -1.2, y: 0.14, z: 2.1 },
        { floor: 1, x: 5.4, y: 0.14, z: 2.1 },
        { floor: 0, x: 5.4, y: 0.14, z: -0.45 },
        { floor: 0, x: 5.5, y: 0.14, z: 3.9 },
      ],
    },
    {
      id: 'PATH-ANALYTICS-EXEC',
      label: 'L3 Analytics Command → L3 Executive Deck',
      colorHex: '#8b7cff',
      speed: 0.19,
      isSimulated: true,
      nodes: [
        { floor: 2, x: -0.4, y: 0.14, z: -2.5 },
        { floor: 2, x: 3.8, y: 0.14, z: -2.5 },
        { floor: 2, x: 7.2, y: 0.14, z: -2.6 },
      ],
    },
  ];

  // Dynamic per-floor thermal heatmap planes driven by REAL zone occupancy & workload
  const floorPlanes: readonly {
    floor: FloorIndex;
    width: number;
    depth: number;
    x: number;
    z: number;
  }[] = [
    { floor: 0, width: 22.4, depth: 13.8, x: -0.2, z: 0.5 },
    { floor: 1, width: 20.6, depth: 10.6, x: -0.6, z: -0.3 },
    { floor: 2, width: 21.6, depth: 7.6, x: -0.2, z: -2.4 },
  ];

  const heatmaps: FloorHeatmapConfig[] = floorPlanes.map((fp) => {
    const floorZones = zones.filter((z) => z.floor === fp.floor);
    const spots: HeatmapSpot[] = floorZones.map((z) => {
      const u = Math.max(0.08, Math.min(0.92, (z.x - (fp.x - fp.width / 2)) / fp.width));
      const v = Math.max(0.08, Math.min(0.92, (z.z - (fp.z - fp.depth / 2)) / fp.depth));
      const heatScore = Math.max(z.occupancyPct, z.avgWorkloadPct);
      const intensity: 'low' | 'med' | 'high' =
        z.status === 'ALERT' || heatScore >= 85
          ? 'high'
          : heatScore >= 45
            ? 'med'
            : 'low';
      return {
        u,
        v,
        radius: 0.34 + Math.min(0.28, (heatScore / 100) * 0.28),
        intensity,
        weight: Math.max(0.25, Math.min(1, heatScore / 100)),
      };
    });
    return { ...fp, spots };
  });

  // Live 3D Resource Allocation Conduits linking employees to shared project hubs across floors
  const avatarById = new Map(avatars.map((a) => [a.id, a]));
  const zoneById = new Map(zones.map((z) => [z.id, z]));

  // Map each active project to its primary command zone anchor
  const projectAnchorZone = new Map<string, SpatialZoneNode>();
  projects.forEach((p, idx) => {
    const candidates = [zones[5]!, zones[8]!, zones[3]!, zones[6]!, zones[9]!, zones[1]!];
    projectAnchorZone.set(p.id, candidates[idx % candidates.length]!);
  });

  const conduits: AllocationConduit3D[] = [];
  for (const alloc of allocations) {
    if (conduits.length >= 26) break;
    const av = avatarById.get(alloc.employeeId);
    const proj = projectById.get(alloc.projectId);
    if (!av || !proj) continue;
    const targetZone = projectAnchorZone.get(proj.id) ?? zones[5]!;
    // Skip zero-length self-conduit unless on different coordinates
    if (Math.hypot(av.x - targetZone.x, av.z - targetZone.z) < 1.2 && av.floor === targetZone.floor) {
      continue;
    }
    conduits.push({
      id: alloc.id,
      employeeId: av.id,
      employeeName: av.employee.displayName,
      projectId: proj.id,
      projectCode: proj.code,
      projectName: proj.name,
      allocationPct: alloc.allocationPct,
      colorHex: proj.accentColor || '#43D9FF',
      startFloor: av.floor,
      startLocal: [av.x, 1.45, av.z],
      endFloor: targetZone.floor,
      endLocal: [targetZone.x, 1.35, targetZone.z],
    });
  }

  const avgUtilizationPct =
    employees.length > 0
      ? Math.round(employees.reduce((sum, e) => sum + e.workloadPct, 0) / employees.length)
      : 0;
  const overallocatedCount = employees.filter(
    (e) => e.visualState === 'OVERALLOCATED' && !resolvedSet.has(e.id),
  ).length;
  const readyZonesCount = zones.filter((z) => z.status === 'AVAILABLE').length;

  return {
    zones,
    avatars,
    paths,
    clocks,
    heatmaps,
    conduits,
    kpis: {
      totalEmployees: employees.length,
      visibleOccupants: avatars.length,
      activeAlerts: clocks.length,
      avgUtilizationPct,
      readyZonesCount,
      overallocatedCount,
      activeAllocationsCount: allocations.length,
    },
    zoneById,
    avatarById,
  };
}
