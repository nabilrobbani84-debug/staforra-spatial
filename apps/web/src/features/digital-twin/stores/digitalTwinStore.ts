import { create } from 'zustand';
import type {
  CameraPresetId,
  DigitalTwinLayers,
  DigitalTwinSelection,
  DispatchRippleEvent,
  FloorFilter,
  FloorIndex,
} from '../types/digitalTwin.types';

export type ExplorerViewMode = 'ARCHITECTURAL' | 'ORBITAL' | 'TABLE';

export interface FocusRequest {
  readonly target: DigitalTwinSelection;
  readonly nonce: number;
}

interface DigitalTwinState {
  viewMode: ExplorerViewMode;
  activeFloor: FloorFilter;
  explodeFactor: number; // 0..1
  cameraPreset: CameraPresetId;
  cameraRequestNonce: number;
  focusRequest: FocusRequest | null;
  autoOrbit: boolean;
  isPlaying: boolean;
  hudCollapsed: boolean;
  controlsOpen: boolean;
  hasInteracted: boolean;
  layers: DigitalTwinLayers;
  selected: DigitalTwinSelection | null;
  hovered: DigitalTwinSelection | null;
  resolvedAlertIds: readonly string[];
  reservedZoneIds: readonly string[];
  dispatchRipples: readonly DispatchRippleEvent[];

  setViewMode: (mode: ExplorerViewMode) => void;
  setActiveFloor: (floor: FloorFilter) => void;
  setExplodeFactor: (factor: number) => void;
  requestCameraPreset: (preset: CameraPresetId) => void;
  setCameraPresetSilent: (preset: CameraPresetId) => void;
  setAutoOrbit: (enabled: boolean) => void;
  toggleAutoOrbit: () => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlaying: () => void;
  setHudCollapsed: (collapsed: boolean) => void;
  toggleHudCollapsed: () => void;
  setControlsOpen: (open: boolean) => void;
  toggleControlsOpen: () => void;
  markInteracted: () => void;
  toggleLayer: (layer: keyof DigitalTwinLayers) => void;
  setLayer: (layer: keyof DigitalTwinLayers, visible: boolean) => void;
  selectEntity: (selection: DigitalTwinSelection | null, focusCamera?: boolean) => void;
  focusSelected: () => void;
  setHovered: (hovered: DigitalTwinSelection | null) => void;
  resolveAlertId: (id: string) => void;
  toggleReserveZone: (zoneId: string) => boolean;
  spawnRipple: (floor: FloorIndex, x: number, z: number, colorHex: string) => void;
  pruneRipples: (now: number) => void;
  resetViewport: () => void;
}

const DEFAULT_LAYERS: DigitalTwinLayers = {
  trackingPaths: true,
  dwellClocks: true,
  heatmap: false,
  zoneLabels: true,
  avatars: true,
  allocations: true,
};

let rippleCounter = 0;

export const useDigitalTwinStore = create<DigitalTwinState>((set, get) => ({
  viewMode: 'ARCHITECTURAL',
  activeFloor: 'ALL',
  explodeFactor: 0,
  cameraPreset: 'ISOMETRIC',
  cameraRequestNonce: 0,
  focusRequest: null,
  autoOrbit: false,
  isPlaying: true,
  hudCollapsed: false,
  controlsOpen: typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  hasInteracted: false,
  layers: DEFAULT_LAYERS,
  selected: null,
  hovered: null,
  resolvedAlertIds: [],
  reservedZoneIds: [],
  dispatchRipples: [],

  setViewMode: (viewMode) => set({ viewMode }),

  setActiveFloor: (activeFloor) =>
    set({
      activeFloor,
      hasInteracted: true,
    }),

  setExplodeFactor: (factor) =>
    set({
      explodeFactor: Math.max(0, Math.min(1, factor)),
      hasInteracted: true,
    }),

  requestCameraPreset: (cameraPreset) =>
    set((s) => ({
      cameraPreset,
      cameraRequestNonce: s.cameraRequestNonce + 1,
      autoOrbit: cameraPreset === 'FREE' ? false : s.autoOrbit,
      hasInteracted: true,
    })),

  setCameraPresetSilent: (cameraPreset) => set({ cameraPreset }),

  setAutoOrbit: (autoOrbit) => set({ autoOrbit }),

  toggleAutoOrbit: () => set((s) => ({ autoOrbit: !s.autoOrbit, hasInteracted: true })),

  setIsPlaying: (isPlaying) => set({ isPlaying }),

  togglePlaying: () => set((s) => ({ isPlaying: !s.isPlaying })),

  setHudCollapsed: (hudCollapsed) => set({ hudCollapsed }),

  toggleHudCollapsed: () =>
    set((s) => ({
      hudCollapsed: !s.hudCollapsed,
      controlsOpen: !s.hudCollapsed ? false : typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
    })),

  setControlsOpen: (controlsOpen) => set({ controlsOpen }),

  toggleControlsOpen: () => set((s) => ({ controlsOpen: !s.controlsOpen })),

  markInteracted: () => {
    if (!get().hasInteracted) {
      set({ hasInteracted: true });
    }
  },

  toggleLayer: (layer) =>
    set((s) => ({
      layers: {
        ...s.layers,
        [layer]: !s.layers[layer],
      },
      hasInteracted: true,
    })),

  setLayer: (layer, visible) =>
    set((s) => ({
      layers: {
        ...s.layers,
        [layer]: visible,
      },
    })),

  selectEntity: (selected, focusCamera = false) =>
    set((s) => ({
      selected,
      hasInteracted: true,
      focusRequest:
        selected && focusCamera
          ? { target: selected, nonce: (s.focusRequest?.nonce ?? 0) + 1 }
          : s.focusRequest,
    })),

  focusSelected: () =>
    set((s) => {
      if (!s.selected) return s;
      return {
        focusRequest: {
          target: s.selected,
          nonce: (s.focusRequest?.nonce ?? 0) + 1,
        },
        autoOrbit: false,
      };
    }),

  setHovered: (hovered) => set({ hovered }),

  resolveAlertId: (id) =>
    set((s) =>
      s.resolvedAlertIds.includes(id)
        ? s
        : { resolvedAlertIds: [...s.resolvedAlertIds, id] },
    ),

  toggleReserveZone: (zoneId) => {
    const exists = get().reservedZoneIds.includes(zoneId);
    set((s) => ({
      reservedZoneIds: exists
        ? s.reservedZoneIds.filter((z) => z !== zoneId)
        : [...s.reservedZoneIds, zoneId],
    }));
    return !exists;
  },

  spawnRipple: (floor, x, z, colorHex) =>
    set((s) => ({
      dispatchRipples: [
        ...s.dispatchRipples.slice(-6),
        {
          id: `rpl-${++rippleCounter}`,
          floor,
          x,
          z,
          colorHex,
          createdAt: performance.now(),
        },
      ],
    })),

  pruneRipples: (now) =>
    set((s) => {
      const next = s.dispatchRipples.filter((r) => now - r.createdAt < 1600);
      return next.length === s.dispatchRipples.length ? s : { dispatchRipples: next };
    }),

  resetViewport: () =>
    set((s) => ({
      activeFloor: 'ALL',
      explodeFactor: 0,
      cameraPreset: 'ISOMETRIC',
      cameraRequestNonce: s.cameraRequestNonce + 1,
      autoOrbit: false,
      selected: null,
      hovered: null,
    })),
}));
