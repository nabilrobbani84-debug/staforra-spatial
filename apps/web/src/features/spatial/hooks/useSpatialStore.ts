import { create } from 'zustand';
import type { RenderQualityTier, ResolvedRenderTier, SpatialLens, SpatialVec3 } from '@staffora/shared';
import type {
  CameraIntent,
  CameraPresetId,
  LightingPresetId,
  SpatialPerformanceMetrics,
  SpatialSelectionTarget,
  SpatialTooltipData,
} from '../types/spatial.types';
import { detectWebGLCapabilities } from '../utils/capabilities';

export type CalibrationNodeCount = 72 | 240 | 1000 | 2500;

interface SpatialStoreState {
  activeLens: SpatialLens;
  lightingPreset: LightingPresetId;
  cameraPreset: CameraPresetId;
  cameraIntent: CameraIntent;
  qualityTier: RenderQualityTier;
  autoResolvedTier: ResolvedRenderTier;
  selectedEntity: SpatialSelectionTarget | null;
  hoveredEntity: SpatialSelectionTarget | null;
  tooltip: SpatialTooltipData | null;
  filterClusterId: string | null;
  filterConflictsOnly: boolean;
  searchQuery: string;
  calibrationNodeCount: CalibrationNodeCount;
  metrics: SpatialPerformanceMetrics;

  setActiveLens: (lens: SpatialLens) => void;
  setLightingPreset: (preset: LightingPresetId) => void;
  requestCameraPreset: (presetId: CameraPresetId) => void;
  requestCameraFocus: (target: SpatialVec3, offset?: SpatialVec3) => void;
  setQualityTier: (tier: RenderQualityTier) => void;
  setAutoResolvedTier: (tier: ResolvedRenderTier) => void;
  setSelectedEntity: (entity: SpatialSelectionTarget | null) => void;
  setHoveredEntity: (entity: SpatialSelectionTarget | null) => void;
  setTooltip: (tooltip: SpatialTooltipData | null) => void;
  setFilterClusterId: (clusterId: string | null) => void;
  setFilterConflictsOnly: (conflictsOnly: boolean) => void;
  setSearchQuery: (query: string) => void;
  setCalibrationNodeCount: (count: CalibrationNodeCount) => void;
  updateMetrics: (partial: Partial<SpatialPerformanceMetrics>) => void;
  resetFilters: () => void;
}

const initialCap = detectWebGLCapabilities();

export const useSpatialStore = create<SpatialStoreState>((set) => ({
  activeLens: 'DEPARTMENT',
  lightingPreset: 'OBSIDIAN_CORE',
  cameraPreset: 'OVERVIEW',
  cameraIntent: { kind: 'PRESET', presetId: 'OVERVIEW', nonce: 0 },
  qualityTier: 'AUTO',
  autoResolvedTier: initialCap.recommendedTier,
  selectedEntity: null,
  hoveredEntity: null,
  tooltip: null,
  filterClusterId: null,
  filterConflictsOnly: false,
  searchQuery: '',
  calibrationNodeCount: 72,
  metrics: {
    fps: 60,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    activeNodes: 72,
    resolvedTier: initialCap.recommendedTier,
    dpr: 1,
    webglAvailable: initialCap.supported,
    rendererLabel: initialCap.rendererLabel,
  },

  setActiveLens: (activeLens) => set({ activeLens }),
  setLightingPreset: (lightingPreset) => set({ lightingPreset }),
  requestCameraPreset: (presetId) =>
    set((s) => ({
      cameraPreset: presetId,
      cameraIntent: { kind: 'PRESET', presetId, nonce: s.cameraIntent.nonce + 1 },
    })),
  requestCameraFocus: (target, offset = { x: 6.5, y: 6.2, z: 8.5 }) =>
    set((s) => ({
      cameraIntent: {
        kind: 'FOCUS_POINT',
        target,
        position: {
          x: target.x + offset.x,
          y: target.y + offset.y,
          z: target.z + offset.z,
        },
        nonce: s.cameraIntent.nonce + 1,
      },
    })),
  setQualityTier: (qualityTier) =>
    set((s) => {
      const nextResolved: ResolvedRenderTier =
        qualityTier === 'AUTO' ? s.autoResolvedTier : qualityTier;
      return {
        qualityTier,
        metrics: { ...s.metrics, resolvedTier: nextResolved },
      };
    }),
  setAutoResolvedTier: (autoResolvedTier) =>
    set((s) => ({
      autoResolvedTier,
      metrics: {
        ...s.metrics,
        resolvedTier: s.qualityTier === 'AUTO' ? autoResolvedTier : s.qualityTier,
      },
    })),
  setSelectedEntity: (selectedEntity) => set({ selectedEntity }),
  setHoveredEntity: (hoveredEntity) => set({ hoveredEntity }),
  setTooltip: (tooltip) => set({ tooltip }),
  setFilterClusterId: (filterClusterId) => set({ filterClusterId }),
  setFilterConflictsOnly: (filterConflictsOnly) => set({ filterConflictsOnly }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setCalibrationNodeCount: (calibrationNodeCount) =>
    set((s) => ({
      calibrationNodeCount,
      selectedEntity: null,
      tooltip: null,
      metrics: { ...s.metrics, activeNodes: calibrationNodeCount },
    })),
  updateMetrics: (partial) => set((s) => ({ metrics: { ...s.metrics, ...partial } })),
  resetFilters: () =>
    set({
      filterClusterId: null,
      filterConflictsOnly: false,
      searchQuery: '',
    }),
}));

export function selectEffectiveRenderTier(state: SpatialStoreState): ResolvedRenderTier {
  if (!state.metrics.webglAvailable) return 'FALLBACK_2D';
  return state.qualityTier === 'AUTO' ? state.autoResolvedTier : state.qualityTier;
}
