import { useMemo } from 'react';
import type { SpatialSceneDataset } from '@staffora/shared';
import { useSpatialStore } from '../hooks/useSpatialStore';

export function SpatialTooltipOverlay({ dataset }: { dataset: SpatialSceneDataset }) {
  const tooltip = useSpatialStore((s) => s.tooltip);
  const selectedEntity = useSpatialStore((s) => s.selectedEntity);

  const liveAnnouncement = useMemo(() => {
    if (!selectedEntity) return '';
    if (selectedEntity.type === 'NODE') {
      const node = dataset.nodes.find((n) => n.id === selectedEntity.id);
      if (!node) return '';
      return `Selected ${node.label}, code ${node.code}, load ratio ${node.utilizationPct} percent, status ${node.statusBand}.`;
    }
    if (selectedEntity.type === 'CLUSTER') {
      const cluster = dataset.clusters.find((c) => c.id === selectedEntity.id);
      if (!cluster) return '';
      return `Selected sector ${cluster.label}, ${cluster.nodeCount} units, average load ${cluster.avgUtilizationPct} percent.`;
    }
    const hub = dataset.hubs.find((h) => h.id === selectedEntity.id);
    return hub ? `Selected hub ${hub.label}, priority ${hub.priority}, readiness ${hub.readinessPct} percent.` : '';
  }, [selectedEntity, dataset]);

  return (
    <>
      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      {tooltip && (
        <div
          role="tooltip"
          style={{
            transform: `translate3d(${Math.round(tooltip.screenX + 14)}px, ${Math.round(
              Math.max(12, tooltip.screenY - 18),
            )}px, 0)`,
          }}
          className="glass-overlay pointer-events-none absolute left-0 top-0 z-30 w-60 rounded-[var(--radius-md)] px-3 py-2.5 will-change-transform"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-[#F4F6FC]">{tooltip.title}</span>
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: tooltip.badgeColor, boxShadow: `0 0 8px ${tooltip.badgeColor}` }}
            />
          </div>
          <p className="mt-0.5 truncate text-[11px] text-[#8D9AB2]">{tooltip.subtitle}</p>
          <div className="mt-2 flex items-center justify-between border-t border-[rgba(148,163,204,0.14)] pt-1.5 text-[11px]">
            <span className="text-[#63708A]">{tooltip.metricLabel}</span>
            <span className="font-mono-tech font-semibold text-[#F4F6FC]">{tooltip.metricValue}</span>
          </div>
        </div>
      )}
    </>
  );
}
