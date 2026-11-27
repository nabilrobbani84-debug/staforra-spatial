import type {
  ConflictSeverity,
  ResolvedRenderTier,
  SpatialClusterDescriptor,
  SpatialHubDescriptor,
  SpatialLens,
  SpatialLinkDescriptor,
  SpatialNodeDescriptor,
  SpatialSceneDataset,
  UtilizationBand,
} from '@staffora/shared';

export interface WebGLCapabilityReport {
  readonly supported: boolean;
  readonly webgl2: boolean;
  readonly softwareRenderer: boolean;
  readonly rendererLabel: string;
  readonly recommendedTier: ResolvedRenderTier;
}

export interface TierRenderConfig {
  readonly dpr: [number, number];
  readonly antialias: boolean;
  readonly enableBloom: boolean;
  readonly enableParticles: boolean;
  readonly enableShadows: boolean;
  readonly labelLimit: number;
}

let cachedCapability: WebGLCapabilityReport | null = null;

export function detectWebGLCapabilities(): WebGLCapabilityReport {
  if (cachedCapability) return cachedCapability;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      supported: false,
      webgl2: false,
      softwareRenderer: false,
      rendererLabel: 'SSR',
      recommendedTier: 'FALLBACK_2D',
    };
  }

  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2', { powerPreference: 'high-performance' });
    const gl = gl2 ?? canvas.getContext('webgl');

    if (!gl) {
      cachedCapability = {
        supported: false,
        webgl2: false,
        softwareRenderer: false,
        rendererLabel: 'WebGL Unavailable',
        recommendedTier: 'FALLBACK_2D',
      };
      return cachedCapability;
    }

    let rendererLabel = 'Standard WebGL GPU';
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (debugInfo) {
      const raw = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      if (typeof raw === 'string' && raw.length > 0) {
        rendererLabel = raw;
      }
    }

    const lower = rendererLabel.toLowerCase();
    const softwareRenderer =
      lower.includes('swiftshader') ||
      lower.includes('llvmpipe') ||
      lower.includes('software') ||
      lower.includes('microsoft basic render');

    const viewportW = window.innerWidth;
    const cores = navigator.hardwareConcurrency ?? 4;

    let recommendedTier: ResolvedRenderTier = 'HIGH';
    if (softwareRenderer) {
      recommendedTier = 'LOW';
    } else if (viewportW < 768) {
      recommendedTier = 'LOW';
    } else if (viewportW < 1024) {
      recommendedTier = 'MEDIUM';
    } else if (gl2 && cores >= 8) {
      recommendedTier = 'ULTRA';
    }

    // Release temporary probe context cleanly
    const loseExt = gl.getExtension('WEBGL_lose_context');
    loseExt?.loseContext();

    cachedCapability = {
      supported: true,
      webgl2: Boolean(gl2),
      softwareRenderer,
      rendererLabel,
      recommendedTier,
    };
    return cachedCapability;
  } catch {
    cachedCapability = {
      supported: false,
      webgl2: false,
      softwareRenderer: false,
      rendererLabel: 'Probe Failed',
      recommendedTier: 'FALLBACK_2D',
    };
    return cachedCapability;
  }
}

export function getTierRenderConfig(tier: ResolvedRenderTier): TierRenderConfig {
  switch (tier) {
    case 'ULTRA':
      return {
        dpr: [1, 2],
        antialias: true,
        enableBloom: true,
        enableParticles: true,
        enableShadows: false,
        labelLimit: 24,
      };
    case 'HIGH':
      return {
        dpr: [1, 1.5],
        antialias: true,
        enableBloom: true,
        enableParticles: true,
        enableShadows: false,
        labelLimit: 18,
      };
    case 'MEDIUM':
      return {
        dpr: [1, 1.25],
        antialias: true,
        enableBloom: false,
        enableParticles: false,
        enableShadows: false,
        labelLimit: 12,
      };
    case 'LOW':
    case 'FALLBACK_2D':
      return {
        dpr: [1, 1],
        antialias: false,
        enableBloom: false,
        enableParticles: false,
        enableShadows: false,
        labelLimit: 8,
      };
  }
}

export function classifyUtilizationBand(pct: number): UtilizationBand {
  if (pct < 60) return 'UNDERUTILIZED';
  if (pct <= 85) return 'OPTIMAL';
  if (pct <= 100) return 'HIGH';
  return 'OVERALLOCATED';
}

export function getBandColor(band: UtilizationBand): string {
  switch (band) {
    case 'UNDERUTILIZED':
      return '#25D9E8';
    case 'OPTIMAL':
      return '#35C98A';
    case 'HIGH':
      return '#FFB84D';
    case 'OVERALLOCATED':
      return '#FF5C75';
  }
}

export function getConflictColor(severity: ConflictSeverity): string {
  switch (severity) {
    case 'CRITICAL':
      return '#FF5C75';
    case 'HIGH':
      return '#FF845C';
    case 'MEDIUM':
      return '#FFB84D';
    case 'LOW':
      return '#25D9E8';
    case 'NONE':
      return '#3D4B66';
  }
}

export function projectNodeColor(
  node: SpatialNodeDescriptor,
  cluster: SpatialClusterDescriptor | undefined,
  lens: SpatialLens,
): string {
  switch (lens) {
    case 'DEPARTMENT':
      return cluster?.accentColor ?? '#7867FF';
    case 'SKILL':
      return node.primaryTagColor;
    case 'WORKLOAD':
      return getBandColor(node.statusBand);
    case 'CONFLICT':
      return node.conflictSeverity === 'NONE' ? '#2A3650' : getConflictColor(node.conflictSeverity);
    case 'AVAILABILITY':
      return node.remainingCapacityPct >= 40
        ? '#25D9E8'
        : node.remainingCapacityPct >= 15
          ? '#35C98A'
          : '#3D4B66';
  }
}

/**
 * Deterministic spatial calibration dataset generator.
 * Produces structural orbital clusters, instanced telemetry nodes, and project hub anchors
 * purely to verify the Phase 1 3D foundation (instancing, shaders, LOD, picking, 2D fallback)
 * without fabricating production employee records.
 */
const CALIBRATION_SECTORS = [
  { id: 'sec-core', code: 'SEC-01', label: 'Spatial Core Sector', color: '#7867FF' },
  { id: 'sec-platform', code: 'SEC-02', label: 'Platform Architecture', color: '#25D9E8' },
  { id: 'sec-ai', code: 'SEC-03', label: 'Intelligence Systems', color: '#35C98A' },
  { id: 'sec-design', code: 'SEC-04', label: 'Design Engineering', color: '#B27DFF' },
  { id: 'sec-cloud', code: 'SEC-05', label: 'Cloud Infrastructure', color: '#4E9BFF' },
  { id: 'sec-delivery', code: 'SEC-06', label: 'Enterprise Delivery', color: '#FFB84D' },
] as const;

const CALIBRATION_TAGS = [
  { tag: 'WebGL / GLSL', color: '#7867FF' },
  { tag: 'Distributed TS', color: '#25D9E8' },
  { tag: 'Applied AI', color: '#35C98A' },
  { tag: 'Systems Design', color: '#C084FC' },
  { tag: 'Cloud Native', color: '#38BDF8' },
  { tag: 'Data Modeling', color: '#FFB84D' },
] as const;

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export function generateCalibrationDataset(totalNodes = 72): SpatialSceneDataset {
  const rand = seededRandom(20261127 + totalNodes * 17);
  const sectorCount = CALIBRATION_SECTORS.length;
  const ringRadius = totalNodes > 600 ? 22 : totalNodes > 180 ? 17.5 : 14;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  const hubs: SpatialHubDescriptor[] = [
    {
      id: 'hub-atlas',
      code: 'HUB-01',
      label: 'Orbital Anchor Alpha',
      priority: 'CRITICAL',
      accentColor: '#7867FF',
      position: { x: -7.5, y: 10.5, z: -4.5 },
      readinessPct: 84,
      connectedNodeCount: 0,
    },
    {
      id: 'hub-vectra',
      code: 'HUB-02',
      label: 'Telemetry Relay Beta',
      priority: 'HIGH',
      accentColor: '#25D9E8',
      position: { x: 8.2, y: 11.2, z: -3.2 },
      readinessPct: 92,
      connectedNodeCount: 0,
    },
    {
      id: 'hub-solaris',
      code: 'HUB-03',
      label: 'Capacity Matrix Gamma',
      priority: 'MEDIUM',
      accentColor: '#35C98A',
      position: { x: 0.4, y: 12.0, z: 7.8 },
      readinessPct: 71,
      connectedNodeCount: 0,
    },
  ];

  const nodes: SpatialNodeDescriptor[] = [];
  const links: SpatialLinkDescriptor[] = [];
  const clusterTotals = new Map<string, { count: number; utilSum: number }>();

  const perSectorBase = Math.floor(totalNodes / sectorCount);
  const remainder = totalNodes % sectorCount;

  const clusterCenters = CALIBRATION_SECTORS.map((sec, idx) => {
    const angle = (idx / sectorCount) * Math.PI * 2 - Math.PI / 6;
    const count = perSectorBase + (idx < remainder ? 1 : 0);
    const radius = Math.min(8.5, Math.max(3.6, Math.sqrt(count) * 0.92 + 1.4));
    return {
      ...sec,
      count,
      radius,
      center: {
        x: Math.cos(angle) * ringRadius,
        y: 0,
        z: Math.sin(angle) * ringRadius,
      },
    };
  });

  const hubCounts = new Map<string, number>();
  let globalIdx = 1;

  for (const sector of clusterCenters) {
    let utilSum = 0;
    for (let i = 0; i < sector.count; i++) {
      const rNorm = Math.sqrt((i + 0.5) / sector.count);
      const theta = i * goldenAngle;
      const localR = rNorm * (sector.radius - 0.7);
      const x = sector.center.x + Math.cos(theta) * localR;
      const z = sector.center.z + Math.sin(theta) * localR;

      const uSample = rand();
      const utilizationPct =
        uSample > 0.88
          ? Math.round(104 + rand() * 34)
          : uSample > 0.68
            ? Math.round(86 + rand() * 14)
            : uSample > 0.24
              ? Math.round(60 + rand() * 25)
              : Math.round(20 + rand() * 38);

      const statusBand = classifyUtilizationBand(utilizationPct);
      const remainingCapacityPct = Math.max(0, 100 - utilizationPct);

      let conflictSeverity: ConflictSeverity = 'NONE';
      if (utilizationPct >= 122) conflictSeverity = 'CRITICAL';
      else if (utilizationPct > 100) conflictSeverity = 'HIGH';
      else if (utilizationPct >= 95 && rand() > 0.65) conflictSeverity = 'MEDIUM';

      const tagMeta = CALIBRATION_TAGS[(globalIdx + Math.floor(rand() * 2)) % CALIBRATION_TAGS.length]!;
      const hubA = hubs[globalIdx % hubs.length]!;
      const connectedHubIds = [hubA.id];
      hubCounts.set(hubA.id, (hubCounts.get(hubA.id) ?? 0) + 1);

      const nodeId = `cal-node-${String(globalIdx).padStart(4, '0')}`;
      const code = `CAL-${String(globalIdx).padStart(4, '0')}`;

      if (utilizationPct > 92 && rand() > 0.4) {
        const hubB = hubs[(globalIdx + 1) % hubs.length]!;
        connectedHubIds.push(hubB.id);
        hubCounts.set(hubB.id, (hubCounts.get(hubB.id) ?? 0) + 1);
      }

      if (globalIdx <= 180) {
        for (const hubId of connectedHubIds) {
          const hub = hubs.find((h) => h.id === hubId)!;
          links.push({
            id: `link-${nodeId}-${hubId}`,
            sourceNodeId: nodeId,
            targetHubId: hubId,
            weightPct: Math.min(100, Math.round(utilizationPct / connectedHubIds.length)),
            color: hub.accentColor,
          });
        }
      }

      nodes.push({
        id: nodeId,
        code,
        label: `Spatial Unit ${String(globalIdx).padStart(3, '0')}`,
        subtitle: `${sector.label} • Calibration Primitive`,
        clusterId: sector.id,
        primaryTag: tagMeta.tag,
        primaryTagColor: tagMeta.color,
        position: { x: Number(x.toFixed(2)), y: 0, z: Number(z.toFixed(2)) },
        utilizationPct,
        remainingCapacityPct,
        statusBand,
        conflictSeverity,
        connectedHubIds,
      });

      utilSum += utilizationPct;
      globalIdx++;
    }
    clusterTotals.set(sector.id, { count: sector.count, utilSum });
  }

  const clusters: SpatialClusterDescriptor[] = clusterCenters.map((s) => {
    const totals = clusterTotals.get(s.id) ?? { count: 0, utilSum: 0 };
    return {
      id: s.id,
      code: s.code,
      label: s.label,
      accentColor: s.color,
      center: s.center,
      radius: s.radius,
      nodeCount: totals.count,
      avgUtilizationPct: totals.count > 0 ? Math.round(totals.utilSum / totals.count) : 0,
    };
  });

  const hydratedHubs: SpatialHubDescriptor[] = hubs.map((h) => ({
    ...h,
    connectedNodeCount: hubCounts.get(h.id) ?? 0,
  }));

  return {
    datasetKind: 'CALIBRATION_SANDBOX',
    clusters,
    nodes,
    hubs: hydratedHubs,
    links,
  };
}
