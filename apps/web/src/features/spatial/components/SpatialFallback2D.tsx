import { useMemo, useState } from 'react';
import { AlertTriangle, LayoutGrid, Map as MapIcon, Search } from 'lucide-react';
import type { SpatialSceneDataset } from '@staffora/shared';
import { Badge, Button, Input } from '@/components/ui';
import { useSpatialStore } from '../hooks/useSpatialStore';
import { getBandColor, projectNodeColor } from '../utils/capabilities';
import type { SpatialInteractionCallbacks } from '../types/spatial.types';
import { cn } from '@/lib/cn';

interface SpatialFallback2DProps {
  dataset: SpatialSceneDataset;
  reason?: string;
  onAttempt3D?: () => void;
  callbacks?: SpatialInteractionCallbacks;
}

/**
 * Full-parity 2D spatial visualization & compact tactical list fallback.
 * Shares the exact same SpatialSceneDataset, Zustand lens/filters/selection state,
 * and inspector drawer contract as the 3D R3F engine.
 */
export function SpatialFallback2D({
  dataset,
  reason,
  onAttempt3D,
  callbacks,
}: SpatialFallback2DProps) {
  const [viewMode, setViewMode] = useState<'MAP' | 'LIST'>('MAP');
  const activeLens = useSpatialStore((s) => s.activeLens);
  const filterClusterId = useSpatialStore((s) => s.filterClusterId);
  const filterConflictsOnly = useSpatialStore((s) => s.filterConflictsOnly);
  const searchQuery = useSpatialStore((s) => s.searchQuery);
  const selectedEntity = useSpatialStore((s) => s.selectedEntity);

  const setSelectedEntity = useSpatialStore((s) => s.setSelectedEntity);
  const setSearchQuery = useSpatialStore((s) => s.setSearchQuery);

  const clusterMap = useMemo(
    () => new Map(dataset.clusters.map((c) => [c.id, c])),
    [dataset.clusters],
  );

  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dataset.nodes.filter((node) => {
      const cluster = clusterMap.get(node.clusterId);
      const matchCluster = !filterClusterId || node.clusterId === filterClusterId;
      const matchConflict = !filterConflictsOnly || node.conflictSeverity !== 'NONE';
      const matchSearch =
        q.length === 0 ||
        node.label.toLowerCase().includes(q) ||
        node.code.toLowerCase().includes(q) ||
        node.primaryTag.toLowerCase().includes(q) ||
        (cluster?.label.toLowerCase().includes(q) ?? false);
      return matchCluster && matchConflict && matchSearch;
    });
  }, [dataset.nodes, clusterMap, filterClusterId, filterConflictsOnly, searchQuery]);

  // Stratified per-sector sampling so all sectors stay balanced at 1,000–2,500+ units
  const mapNodes = useMemo(() => {
    const MAX_SVG_NODES = 600;
    if (filteredNodes.length <= MAX_SVG_NODES) return filteredNodes;

    const byCluster = new Map<string, typeof filteredNodes>();
    for (const node of filteredNodes) {
      const bucket = byCluster.get(node.clusterId);
      if (bucket) bucket.push(node);
      else byCluster.set(node.clusterId, [node]);
    }

    const perClusterBudget = Math.max(1, Math.floor(MAX_SVG_NODES / Math.max(1, byCluster.size)));
    const sampled: (typeof filteredNodes)[number][] = [];
    for (const bucket of byCluster.values()) {
      if (bucket.length <= perClusterBudget) {
        sampled.push(...bucket);
      } else {
        const step = bucket.length / perClusterBudget;
        for (let i = 0; i < perClusterBudget; i++) {
          const picked = bucket[Math.floor(i * step)];
          if (picked) sampled.push(picked);
        }
      }
    }
    return sampled;
  }, [filteredNodes]);

  // Project world XZ bounds to SVG viewBox (-34..34)
  const viewBoxSize = 68;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#080B14] spatial-grid-backdrop">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgba(148,163,204,0.14)] bg-[#101626]/85 px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Badge variant="cyan" dot>
            2D Spatial Fallback
          </Badge>
          {reason && <span className="truncate text-xs text-[#8D9AB2]">{reason}</span>}
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.18)] bg-[#080B14]/70 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('MAP')}
              className={cn(
                'inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                viewMode === 'MAP'
                  ? 'bg-[#7867FF]/25 text-[#F4F6FC]'
                  : 'text-[#8D9AB2] hover:text-[#F4F6FC]',
              )}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode('LIST')}
              className={cn(
                'inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors',
                viewMode === 'LIST'
                  ? 'bg-[#7867FF]/25 text-[#F4F6FC]'
                  : 'text-[#8D9AB2] hover:text-[#F4F6FC]',
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              List
            </button>
          </div>
          {onAttempt3D && (
            <Button variant="outline" size="sm" onClick={onAttempt3D}>
              Switch to 3D
            </Button>
          )}
        </div>
      </div>

      {viewMode === 'MAP' ? (
        <div className="relative flex-1 overflow-hidden p-3">
          <svg
            viewBox={`${-viewBoxSize / 2} ${-viewBoxSize / 2} ${viewBoxSize} ${viewBoxSize}`}
            className="h-full w-full"
            role="img"
            aria-label="2D Spatial Workforce Sector Map"
          >
            {/* Orbital sector discs */}
            {dataset.clusters.map((cluster) => {
              const isSelected =
                selectedEntity?.type === 'CLUSTER' && selectedEntity.id === cluster.id;
              return (
                <g
                  key={cluster.id}
                  className="cursor-pointer"
                  onClick={() => {
                    setSelectedEntity({ type: 'CLUSTER', id: cluster.id });
                    callbacks?.onSelectCluster?.(cluster);
                  }}
                >
                  <circle
                    cx={cluster.center.x}
                    cy={cluster.center.z}
                    r={cluster.radius}
                    fill="#10182B"
                    fillOpacity={0.72}
                    stroke={cluster.accentColor}
                    strokeOpacity={isSelected ? 1 : 0.55}
                    strokeWidth={isSelected ? 0.45 : 0.22}
                  />
                  <text
                    x={cluster.center.x}
                    y={cluster.center.z - cluster.radius - 0.7}
                    textAnchor="middle"
                    fill="#8D9AB2"
                    fontSize="1.35"
                    fontFamily="var(--font-mono)"
                  >
                    {cluster.code} ({cluster.nodeCount})
                  </text>
                </g>
              );
            })}

            {/* Nodes (stratified across all clusters when > 600) */}
            {mapNodes.map((node) => {
              const cluster = clusterMap.get(node.clusterId);
              const color = projectNodeColor(node, cluster, activeLens);
              const isSelected = selectedEntity?.type === 'NODE' && selectedEntity.id === node.id;
              return (
                <g
                  key={node.id}
                  className="cursor-pointer"
                  onClick={() => {
                    setSelectedEntity({ type: 'NODE', id: node.id });
                    callbacks?.onSelectNode?.(node);
                  }}
                >
                  {isSelected && (
                    <circle
                      cx={node.position.x}
                      cy={node.position.z}
                      r={1.15}
                      fill="none"
                      stroke="#7867FF"
                      strokeWidth={0.28}
                    />
                  )}
                  <circle
                    cx={node.position.x}
                    cy={node.position.z}
                    r={node.conflictSeverity === 'CRITICAL' ? 0.65 : 0.52}
                    fill={color}
                    stroke={node.conflictSeverity !== 'NONE' ? '#FF5C75' : '#080B14'}
                    strokeWidth={node.conflictSeverity !== 'NONE' ? 0.2 : 0.1}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden p-4 gap-3">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter spatial calibration units by code, sector, or tag…"
            leadingIcon={<Search className="h-4 w-4" />}
            clearable
            onClear={() => setSearchQuery('')}
          />
          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {filteredNodes.slice(0, 120).map((node) => {
              const cluster = clusterMap.get(node.clusterId);
              const isSelected = selectedEntity?.type === 'NODE' && selectedEntity.id === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => {
                    setSelectedEntity({ type: 'NODE', id: node.id });
                    callbacks?.onSelectNode?.(node);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-[var(--radius-md)] border px-3.5 py-2.5 text-left transition-colors cursor-pointer',
                    isSelected
                      ? 'border-[#7867FF]/60 bg-[#7867FF]/14'
                      : 'border-[rgba(148,163,204,0.14)] bg-[#101626]/80 hover:bg-[#151E30]',
                  )}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-xs font-semibold text-[#F4F6FC]">
                        {node.code}
                      </span>
                      <span className="truncate text-xs text-[#CBD5E8]">{node.label}</span>
                      {node.conflictSeverity !== 'NONE' && (
                        <AlertTriangle className="h-3.5 w-3.5 text-[#FF5C75] shrink-0" />
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#8D9AB2]">
                      {cluster?.label} • {node.primaryTag}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: getBandColor(node.statusBand) }}
                    />
                    <span className="font-mono-tech text-xs font-semibold text-[#F4F6FC]">
                      {node.utilizationPct}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
