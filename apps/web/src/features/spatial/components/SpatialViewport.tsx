import * as React from 'react';
import type { SpatialSceneDataset } from '@staffora/shared';
import { OrbitalSpinner } from '@/components/ui';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { selectEffectiveRenderTier, useSpatialStore } from '../hooks/useSpatialStore';
import type { SpatialInteractionCallbacks } from '../types/spatial.types';
import { SpatialFallback2D } from './SpatialFallback2D';
import { SpatialTooltipOverlay } from './SpatialTooltipOverlay';
import { cn } from '@/lib/cn';

// Strictly lazy-loaded so routes that don't mount 3D never download Three.js/R3F
const LazySpatialCanvasRuntime = React.lazy(() => import('./SpatialCanvasRuntime'));

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class SpatialErrorBoundary extends React.Component<
  { children: React.ReactNode; onErrorFallback: (msg: string) => React.ReactNode },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message || 'WebGL initialization failed.' };
  }

  override render() {
    if (this.state.hasError) {
      return this.props.onErrorFallback(this.state.errorMessage);
    }
    return this.props.children;
  }
}

export interface SpatialViewportProps {
  dataset: SpatialSceneDataset;
  callbacks?: SpatialInteractionCallbacks;
  className?: string;
}

export function SpatialViewport({ dataset, callbacks, className }: SpatialViewportProps) {
  const [contextLost, setContextLost] = React.useState(false);
  const reducedMotion = useReducedMotionPreference();
  const effectiveTier = useSpatialStore(selectEffectiveRenderTier);
  const webglAvailable = useSpatialStore((s) => s.metrics.webglAvailable);
  const setQualityTier = useSpatialStore((s) => s.setQualityTier);
  const requestCameraPreset = useSpatialStore((s) => s.requestCameraPreset);
  const setSelectedEntity = useSpatialStore((s) => s.setSelectedEntity);

  // Keyboard shortcuts for camera presets & selection clear when viewport is active
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '1') requestCameraPreset('OVERVIEW');
      else if (e.key === '2') requestCameraPreset('TACTICAL_ISO');
      else if (e.key === '3') requestCameraPreset('ORBITAL_CLOSE');
      else if (e.key === '4') requestCameraPreset('TOP_GRID');
      else if (e.key.toLowerCase() === 'r') requestCameraPreset('OVERVIEW');
      else if (e.key === 'Escape') setSelectedEntity(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [requestCameraPreset, setSelectedEntity]);

  React.useEffect(() => {
    if (effectiveTier === 'FALLBACK_2D') {
      setContextLost(false);
    }
  }, [effectiveTier]);

  const useFallback = !webglAvailable || contextLost || effectiveTier === 'FALLBACK_2D';

  const fallbackReason =
    effectiveTier === 'FALLBACK_2D'
      ? 'Manual 2D mode active — full-parity SVG & tactical list engine.'
      : !webglAvailable
        ? 'WebGL is unavailable on this device — showing full-parity 2D engine.'
        : 'WebGL context was interrupted — switched safely to 2D fallback.';

  return (
    <div
      className={cn(
        'relative h-full w-full overflow-hidden rounded-[var(--radius-xl)] border border-[rgba(148,163,204,0.16)] bg-[#080B14]',
        className,
      )}
    >
      {useFallback ? (
        <SpatialFallback2D
          dataset={dataset}
          reason={fallbackReason}
          onAttempt3D={
            webglAvailable
              ? () => {
                  setContextLost(false);
                  setQualityTier('AUTO');
                }
              : undefined
          }
          callbacks={callbacks}
        />
      ) : (
        <SpatialErrorBoundary
          onErrorFallback={(msg) => (
            <SpatialFallback2D
              dataset={dataset}
              reason={`3D Engine Fallback: ${msg}`}
              callbacks={callbacks}
            />
          )}
        >
          <React.Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-[#080B14] spatial-grid-backdrop">
                <OrbitalSpinner size="lg" label="Loading 3D Spatial Engine…" />
              </div>
            }
          >
            <LazySpatialCanvasRuntime
              dataset={dataset}
              resolvedTier={effectiveTier}
              reducedMotion={reducedMotion}
              onContextLost={() => setContextLost(true)}
              callbacks={callbacks}
            />
          </React.Suspense>
          <SpatialTooltipOverlay dataset={dataset} />
        </SpatialErrorBoundary>
      )}
    </div>
  );
}
