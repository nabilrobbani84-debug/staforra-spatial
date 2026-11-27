import { Activity, Cpu, Layers } from 'lucide-react';
import { selectEffectiveRenderTier, useSpatialStore } from '../hooks/useSpatialStore';
import { cn } from '@/lib/cn';

export function SpatialPerformanceHud({ className }: { className?: string }) {
  const metrics = useSpatialStore((s) => s.metrics);
  const effectiveTier = useSpatialStore(selectEffectiveRenderTier);
  const isFallback = effectiveTier === 'FALLBACK_2D';

  const fpsColor =
    isFallback
      ? 'text-[#25D9E8]'
      : metrics.fps >= 50
        ? 'text-[#35C98A]'
        : metrics.fps >= 30
          ? 'text-[#FFB84D]'
          : 'text-[#FF5C75]';

  return (
    <div
      className={cn(
        'glass-panel flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[var(--radius-md)] px-3 py-1.5 text-[11px]',
        className,
      )}
    >
      <span className="inline-flex items-center gap-1.5 font-mono-tech">
        <Activity className={cn('h-3.5 w-3.5', fpsColor)} aria-hidden="true" />
        <span className={cn('font-semibold', fpsColor)}>
          {isFallback ? '2D MODE' : `${metrics.fps} FPS`}
        </span>
      </span>

      <span className="h-3 w-px bg-[rgba(148,163,204,0.2)] hidden sm:inline-block" aria-hidden="true" />

      <span className="hidden sm:inline-flex items-center gap-1.5 font-mono-tech text-[#8D9AB2]">
        <Layers className="h-3.5 w-3.5 text-[#7867FF]" aria-hidden="true" />
        <span>{isFallback ? 'SVG/DOM' : `${metrics.drawCalls} draws`}</span>
      </span>

      <span className="h-3 w-px bg-[rgba(148,163,204,0.2)] hidden md:inline-block" aria-hidden="true" />

      <span className="hidden md:inline-flex items-center gap-1.5 font-mono-tech text-[#8D9AB2]">
        <Cpu className="h-3.5 w-3.5 text-[#25D9E8]" aria-hidden="true" />
        <span>{effectiveTier}</span>
        {!isFallback && <span className="text-[#63708A]">({metrics.dpr}x)</span>}
      </span>
    </div>
  );
}
