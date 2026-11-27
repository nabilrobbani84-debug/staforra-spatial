export type SpatialLens = 'DEPARTMENT' | 'SKILL' | 'WORKLOAD' | 'CONFLICT' | 'AVAILABILITY';

export type RenderQualityTier = 'AUTO' | 'ULTRA' | 'HIGH' | 'MEDIUM' | 'LOW' | 'FALLBACK_2D';

export type ResolvedRenderTier = Exclude<RenderQualityTier, 'AUTO'>;

export type UtilizationBand = 'UNDERUTILIZED' | 'OPTIMAL' | 'HIGH' | 'OVERALLOCATED';

export type ConflictSeverity = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type SpatialEntityType = 'NODE' | 'CLUSTER' | 'HUB';

export interface SpatialVec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SpatialClusterDescriptor {
  readonly id: string;
  readonly code: string;
  readonly label: string;
  readonly accentColor: string;
  readonly center: SpatialVec3;
  readonly radius: number;
  readonly nodeCount: number;
  readonly avgUtilizationPct: number;
}

export interface SpatialNodeDescriptor {
  readonly id: string;
  readonly code: string;
  readonly label: string;
  readonly subtitle: string;
  readonly clusterId: string;
  readonly primaryTag: string;
  readonly primaryTagColor: string;
  readonly position: SpatialVec3;
  readonly utilizationPct: number;
  readonly remainingCapacityPct: number;
  readonly statusBand: UtilizationBand;
  readonly conflictSeverity: ConflictSeverity;
  readonly connectedHubIds: readonly string[];
}

export interface SpatialHubDescriptor {
  readonly id: string;
  readonly code: string;
  readonly label: string;
  readonly priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  readonly accentColor: string;
  readonly position: SpatialVec3;
  readonly readinessPct: number;
  readonly connectedNodeCount: number;
}

export interface SpatialLinkDescriptor {
  readonly id: string;
  readonly sourceNodeId: string;
  readonly targetHubId: string;
  readonly weightPct: number;
  readonly color: string;
}

export interface SpatialSceneDataset {
  readonly datasetKind: 'CALIBRATION_SANDBOX' | 'LIVE_WORKFORCE';
  readonly clusters: readonly SpatialClusterDescriptor[];
  readonly nodes: readonly SpatialNodeDescriptor[];
  readonly hubs: readonly SpatialHubDescriptor[];
  readonly links: readonly SpatialLinkDescriptor[];
}

export interface WorkspaceDescriptor {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly region: string;
  readonly environment: 'SANDBOX' | 'STAGING' | 'ENTERPRISE';
  readonly accentColor: string;
}
