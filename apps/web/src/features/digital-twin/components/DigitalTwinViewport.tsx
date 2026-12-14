import * as React from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Layers, RotateCcw } from 'lucide-react';
import type { WorkforceDepartmentRecord } from '@staffora/shared';
import { selectEffectiveRenderTier, useSpatialStore } from '@/features/spatial';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { useDigitalTwinStore } from '../stores/digitalTwinStore';
import type { DigitalTwinBuildingModel, FloorIndex } from '../types/digitalTwin.types';
import { FLOOR_META } from '../types/digitalTwin.types';
import { DigitalTwinScene } from '../scene/DigitalTwinScene';
import {
  SpatialMarkersDomLayer,
  type MarkerProjectionHandle,
} from '../scene/SpatialMarkersOverlay';
import { DigitalTwinHud } from './DigitalTwinHud';
import { DigitalTwinInspector } from './DigitalTwinInspector';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class DigitalTwinErrorBoundary extends React.Component<
  { children: React.ReactNode; onFallback: (msg: string) => React.ReactNode },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'WebGL Digital Twin renderer error.' };
  }

  override render() {
    if (this.state.hasError) return this.props.onFallback(this.state.message);
    return this.props.children;
  }
}

function DigitalTwinFloorplan2DFallback({
  model,
  reason,
  onRetry3D,
}: {
  readonly model: DigitalTwinBuildingModel;
  readonly reason: string;
  readonly onRetry3D?: () => void;
}) {
  const selectEntity = useDigitalTwinStore((s) => s.selectEntity);
  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-[#0b131f] p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/25 bg-slate-900/80 px-4 py-3">
        <div>
          <p className="text-xs font-bold tracking-wider text-white">
            STAFORRA SPATIAL — 2D ARCHITECTURAL FLOORPLAN FALLBACK
          </p>
          <p className="text-[11px] text-slate-400">{reason}</p>
        </div>
        {onRetry3D && (
          <button
            type="button"
            onClick={onRetry3D}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/30"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry 3D Engine
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {FLOOR_META.map((fl) => {
          const flZones = model.zones.filter((z) => z.floor === (fl.index as FloorIndex));
          return (
            <div
              key={fl.code}
              className="rounded-2xl border border-white/10 bg-slate-900/75 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs font-bold text-sky-300">{fl.code}</span>
                <span className="text-[11px] font-semibold text-white">{fl.title}</span>
              </div>
              {flZones.map((zn) => (
                <button
                  key={zn.id}
                  type="button"
                  onClick={() => selectEntity({ type: 'ZONE', id: zn.id }, false)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left hover:border-sky-400/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">{zn.name}</p>
                    <p className="truncate text-[10px] text-slate-400">{zn.departmentName}</p>
                  </div>
                  <span className="font-mono-tech text-xs font-bold text-sky-300">
                    {zn.occupantCount}/{zn.maxCapacity}
                  </span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface DigitalTwinViewportProps {
  readonly model: DigitalTwinBuildingModel;
  readonly departments: readonly WorkforceDepartmentRecord[];
  readonly isFullscreen: boolean;
  readonly onToggleFullscreen: () => void;
  readonly onSyncLive: () => void;
  readonly loadingLive: boolean;
  readonly compact?: boolean;
}

export function DigitalTwinViewport({
  model,
  departments,
  isFullscreen,
  onToggleFullscreen,
  onSyncLive,
  loadingLive,
  compact = false,
}: DigitalTwinViewportProps) {
  const effectiveTier = useSpatialStore(selectEffectiveRenderTier);
  const webglAvailable = useSpatialStore((s) => s.metrics.webglAvailable);
  const setQualityTier = useSpatialStore((s) => s.setQualityTier);
  const reducedMotion = useReducedMotionPreference();

  const requestCameraPreset = useDigitalTwinStore((s) => s.requestCameraPreset);
  const resetViewport = useDigitalTwinStore((s) => s.resetViewport);
  const selectEntity = useDigitalTwinStore((s) => s.selectEntity);
  const togglePlaying = useDigitalTwinStore((s) => s.togglePlaying);

  const [contextLost, setContextLost] = React.useState(false);
  const [sceneReady, setSceneReady] = React.useState(false);
  const cleanupContextRef = React.useRef<(() => void) | null>(null);
  const unmountingRef = React.useRef(false);

  React.useEffect(() => {
    unmountingRef.current = false;
    return () => {
      unmountingRef.current = true;
      cleanupContextRef.current?.();
      cleanupContextRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    if (effectiveTier === 'FALLBACK_2D') {
      cleanupContextRef.current?.();
      cleanupContextRef.current = null;
      setSceneReady(false);
    }
    setContextLost(false);
  }, [effectiveTier]);

  // Shared mutable DOM handle for 60fps marker projection without React re-renders
  const markerHandle = React.useMemo<MarkerProjectionHandle>(
    () => ({
      clockEls: new Map(),
      clockMinHands: new Map(),
      clockHourHands: new Map(),
      zoneEls: new Map(),
      verifiedEl: { current: null },
    }),
    [],
  );

  // Keyboard shortcuts when viewport is active
  React.useEffect(() => {
    if (compact) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '1') requestCameraPreset('ISOMETRIC');
      else if (e.key === '2') requestCameraPreset('TOP');
      else if (e.key === '3') requestCameraPreset('SIDE');
      else if (e.key === '4') requestCameraPreset('FRONT');
      else if (e.key.toLowerCase() === 'r') resetViewport();
      else if (e.key === 'Escape') selectEntity(null);
      else if (e.key === ' ') {
        e.preventDefault();
        togglePlaying();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [compact, requestCameraPreset, resetViewport, selectEntity, togglePlaying]);

  const useFallback = !webglAvailable || contextLost || effectiveTier === 'FALLBACK_2D';
  const dpr: [number, number] =
    effectiveTier === 'HIGH' || effectiveTier === 'ULTRA'
      ? [1, 2]
      : effectiveTier === 'MEDIUM'
        ? [1, 1.5]
        : [1, 1.25];

  return (
    <div className="dt-viewport-shell relative h-full w-full overflow-hidden rounded-2xl border border-slate-400/20">
      {/* Architectural Atmospheric Backdrop & Subtle Vignette */}
      <div className="dt-ambient-bg pointer-events-none absolute inset-0 z-0" />
      <div className="dt-ambient-vignette pointer-events-none absolute inset-0 z-0" />

      {useFallback ? (
        <div className="relative z-10 h-full w-full">
          <DigitalTwinFloorplan2DFallback
            model={model}
            reason={
              effectiveTier === 'FALLBACK_2D'
                ? 'Manual 2D floorplan mode active.'
                : !webglAvailable
                  ? 'WebGL is unavailable in this browser context.'
                  : 'WebGL context was interrupted — switched safely to 2D floorplan.'
            }
            onRetry3D={
              webglAvailable
                ? () => {
                    setContextLost(false);
                    setQualityTier('AUTO');
                  }
                : undefined
            }
          />
          {!compact && <DigitalTwinInspector model={model} />}
        </div>
      ) : (
        <DigitalTwinErrorBoundary
          onFallback={(msg) => (
            <DigitalTwinFloorplan2DFallback
              model={model}
              reason={`3D Fallback: ${msg}`}
              onRetry3D={() => window.location.reload()}
            />
          )}
        >
          <div className="relative z-[1] h-full w-full cursor-grab active:cursor-grabbing">
            <Canvas
              dpr={dpr}
              shadows
              camera={{ position: [21.5, 17.5, 22.0], fov: 34, near: 0.5, far: 170 }}
              gl={{
                antialias: true,
                alpha: true,
                powerPreference: 'high-performance',
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.14,
              }}
              onCreated={({ gl }) => {
                cleanupContextRef.current?.();
                const canvas = gl.domElement;
                const onLost = (ev: Event) => {
                  ev.preventDefault();
                  const tierNow = useSpatialStore.getState().qualityTier;
                  if (!unmountingRef.current && tierNow !== 'FALLBACK_2D') {
                    setContextLost(true);
                  }
                };
                const onRestored = () => setContextLost(false);
                canvas.addEventListener('webglcontextlost', onLost, false);
                canvas.addEventListener('webglcontextrestored', onRestored, false);
                cleanupContextRef.current = () => {
                  canvas.removeEventListener('webglcontextlost', onLost, false);
                  canvas.removeEventListener('webglcontextrestored', onRestored, false);
                };
                window.setTimeout(() => setSceneReady(true), 220);
              }}
              onPointerMissed={() => {
                // Click empty sky without moving scene camera
              }}
            >
              <DigitalTwinScene
                model={model}
                resolvedTier={effectiveTier}
                reducedMotion={reducedMotion}
                markerHandle={markerHandle}
              />
            </Canvas>
          </div>

          {/* Synchronized 2D Spatial HUD Markers (Ticking Clocks, Verified Badge, Zone Callouts) */}
          <SpatialMarkersDomLayer model={model} handle={markerHandle} />

          {/* Initial Brand Loader Overlay */}
          <div
            className={`pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#0b131f] transition-opacity duration-500 ${
              sceneReady ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-sky-400/35 bg-sky-500/12 animate-pulse">
              <Layers className="h-7 w-7 text-sky-400" />
            </div>
            <p className="text-sm font-bold tracking-[0.22em] text-white">STAFORRA SPATIAL</p>
            <p className="mt-1 font-mono-tech text-[10.5px] tracking-wider text-sky-300/80">
              INITIALIZING 3D ARCHITECTURAL DIGITAL TWIN…
            </p>
          </div>

          {/* Command Center HUD + Floating Detail Inspector */}
          {!compact && (
            <>
              <DigitalTwinHud
                model={model}
                departments={departments}
                isFullscreen={isFullscreen}
                onToggleFullscreen={onToggleFullscreen}
                onSyncLive={onSyncLive}
                loadingLive={loadingLive}
              />
              <DigitalTwinInspector model={model} />
            </>
          )}
        </DigitalTwinErrorBoundary>
      )}
    </div>
  );
}
