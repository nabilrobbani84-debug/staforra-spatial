import type {
  ResolvedRenderTier,
  SpatialClusterDescriptor,
  SpatialEntityType,
  SpatialHubDescriptor,
  SpatialNodeDescriptor,
  SpatialVec3,
} from '@staffora/shared';

export type CameraPresetId = 'OVERVIEW' | 'TACTICAL_ISO' | 'ORBITAL_CLOSE' | 'TOP_GRID';

export type LightingPresetId = 'OBSIDIAN_CORE' | 'CYAN_TELEMETRY' | 'STUDIO_CLARITY';

export interface CameraPresetConfig {
  readonly id: CameraPresetId;
  readonly label: string;
  readonly shortcut: string;
  readonly position: SpatialVec3;
  readonly target: SpatialVec3;
  readonly description: string;
}

export interface SpatialSelectionTarget {
  readonly type: SpatialEntityType;
  readonly id: string;
}

export interface CameraIntent {
  readonly kind: 'PRESET' | 'FOCUS_POINT';
  readonly presetId?: CameraPresetId;
  readonly position?: SpatialVec3;
  readonly target?: SpatialVec3;
  readonly nonce: number;
}

export interface SpatialTooltipData {
  readonly entityType: SpatialEntityType;
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badgeLabel: string;
  readonly badgeColor: string;
  readonly metricLabel: string;
  readonly metricValue: string;
  readonly screenX: number;
  readonly screenY: number;
}

export interface SpatialPerformanceMetrics {
  readonly fps: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly activeNodes: number;
  readonly resolvedTier: ResolvedRenderTier;
  readonly dpr: number;
  readonly webglAvailable: boolean;
  readonly rendererLabel: string;
}

export interface SpatialInteractionCallbacks {
  readonly onSelectNode?: (node: SpatialNodeDescriptor) => void;
  readonly onSelectCluster?: (cluster: SpatialClusterDescriptor) => void;
  readonly onSelectHub?: (hub: SpatialHubDescriptor) => void;
  readonly onClearSelection?: () => void;
}
