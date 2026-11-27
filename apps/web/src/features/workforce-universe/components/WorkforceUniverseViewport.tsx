import * as React from 'react';
import { OrbitalSpinner } from '@/components/ui';
import { selectEffectiveRenderTier, useSpatialStore } from '@/features/spatial/hooks/useSpatialStore';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { useWorkforceStore } from '@/stores/workforceStore';
import type { WorkforceUniverseLayout } from '../utils/universeLayout';
import { WorkforceFallback2D } from './WorkforceFallback2D';
import { WorkforceTooltipOverlay } from './WorkforceTooltipOverlay';
import { cn } from '@/lib/cn';

const LazyWorkforceCanvasRuntime = React.lazy(() => import('./WorkforceCanvasRuntime'));

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class UniverseErrorBoundary extends React.Component<
  { children: React.ReactNode; onFallback: (msg: string) => React.ReactNode },
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'WebGL initialization error' };
  }

  override render() {
    if (this.state.hasError) {
      return this.props.onFallback(this.state.message);
    }
    return this.props.children;
  }
}

export interface WorkforceUniverseViewportProps {
  layout: WorkforceUniverseLayout;
  className?: string;
}

export function WorkforceUniverseViewport({ layout, className }: WorkforceUniverseViewportProps) {
  const [contextLost, setContextLost] = React.useState(false);
  const reducedMotion = useReducedMotionPreference();
  const effectiveTier = useSpatialStore(selectEffectiveRenderTier);
  const webglAvailable = useSpatialStore((s) => s.metrics.webglAvailable);
  const setQualityTier = useSpatialStore((s) => s.setQualityTier);
  const returnToOrgOverview = useWorkforceStore((s) => s.returnToOrgOverview);
  const stepDepartment = useWorkforceStore((s) => s.stepDepartment);

  React.useEffect(() => {
    if (effectiveTier === 'FALLBACK_2D') {
      setContextLost(false);
    }
  }, [effectiveTier]);

  // Keyboard navigation shortcuts for Universe camera & department stepping
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key.toLowerCase() === 'r' || e.key === 'Escape') {
        returnToOrgOverview();
      } else if (e.key === '[') {
        stepDepartment('prev');
      } else if (e.key === ']') {
        stepDepartment('next');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [returnToOrgOverview, stepDepartment]);

  const useFallback = !webglAvailable || contextLost || effectiveTier === 'FALLBACK_2D';

  const fallbackReason =
    effectiveTier === 'FALLBACK_2D'
      ? 'Manual 2D mode active — full-parity Workforce Map & Directory.'
      : !webglAvailable
        ? 'WebGL unavailable on this device — showing full-parity 2D Workforce Twin.'
        : 'WebGL context interrupted — safely switched to 2D Workforce Twin.';

  return (
    <div
      className={cn(
        'relative h-full w-full overflow-hidden rounded-[var(--radius-xl)] border border-[rgba(148,163,204,0.16)] bg-[#080B14]',
        className,
      )}
    >
      {useFallback ? (
        <WorkforceFallback2D
          layout={layout}
          reason={fallbackReason}
          onAttempt3D={
            webglAvailable
              ? () => {
                  setContextLost(false);
                  setQualityTier('AUTO');
                }
              : undefined
          }
        />
      ) : (
        <UniverseErrorBoundary
          onFallback={(msg) => (
            <WorkforceFallback2D layout={layout} reason={`3D Engine Fallback: ${msg}`} />
          )}
        >
          <React.Suspense
            fallback={
              <div className="flex h-full w-full items-center justify-center bg-[#080B14] spatial-grid-backdrop">
                <OrbitalSpinner size="lg" label="Loading 3D Workforce Digital Twin…" />
              </div>
            }
          >
            <LazyWorkforceCanvasRuntime
              layout={layout}
              resolvedTier={effectiveTier}
              reducedMotion={reducedMotion}
              onContextLost={() => setContextLost(true)}
            />
          </React.Suspense>
          <WorkforceTooltipOverlay />
        </UniverseErrorBoundary>
      )}
    </div>
  );
}
