import { useMemo } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  Crosshair,
  Eye,
  Filter,
  Layers,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { RenderQualityTier, SpatialLens } from '@staffora/shared';
import {
  Badge,
  Button,
  DataCard,
  ProgressBar,
  Select,
  SpatialTabs,
  Tooltip,
} from '@/components/ui';
import {
  CAMERA_PRESETS,
  generateCalibrationDataset,
  getBandColor,
  selectEffectiveRenderTier,
  SpatialPerformanceHud,
  SpatialViewport,
  useSpatialStore,
  type CalibrationNodeCount,
  type CameraPresetId,
  type LightingPresetId,
} from '@/features/spatial';
import { PageTransition } from '@/lib/motion/PageTransition';
import { useNotificationStore } from '@/stores/notificationStore';
import { cn } from '@/lib/cn';

const LENS_OPTIONS: readonly { value: SpatialLens; label: string }[] = [
  { value: 'DEPARTMENT', label: 'Sectors' },
  { value: 'SKILL', label: 'Tags' },
  { value: 'WORKLOAD', label: 'Load' },
  { value: 'CONFLICT', label: 'Conflicts' },
  { value: 'AVAILABILITY', label: 'Headroom' },
];

const LIGHTING_OPTIONS: readonly { value: LightingPresetId; label: string }[] = [
  { value: 'OBSIDIAN_CORE', label: 'Obsidian Core' },
  { value: 'CYAN_TELEMETRY', label: 'Cyan Telemetry' },
  { value: 'STUDIO_CLARITY', label: 'Studio Clarity' },
];

const NODE_SCALE_OPTIONS: readonly { value: string; label: string; description: string }[] = [
  { value: '72', label: '72 Units (Default)', description: 'Standard spatial clarity' },
  { value: '240', label: '240 Units (Mid-Org)', description: 'Dense sector calibration' },
  { value: '1000', label: '1,000 Units (Scale)', description: 'InstancedMesh stress check' },
  { value: '2500', label: '2,500 Units (Max)', description: 'Enterprise population test' },
];

export function SpatialFoundationPage() {
  const activeLens = useSpatialStore((s) => s.activeLens);
  const lightingPreset = useSpatialStore((s) => s.lightingPreset);
  const cameraPreset = useSpatialStore((s) => s.cameraPreset);
  const qualityTier = useSpatialStore((s) => s.qualityTier);
  const effectiveTier = useSpatialStore(selectEffectiveRenderTier);
  const selectedEntity = useSpatialStore((s) => s.selectedEntity);
  const filterClusterId = useSpatialStore((s) => s.filterClusterId);
  const filterConflictsOnly = useSpatialStore((s) => s.filterConflictsOnly);
  const calibrationNodeCount = useSpatialStore((s) => s.calibrationNodeCount);
  const metrics = useSpatialStore((s) => s.metrics);

  const setActiveLens = useSpatialStore((s) => s.setActiveLens);
  const setLightingPreset = useSpatialStore((s) => s.setLightingPreset);
  const requestCameraPreset = useSpatialStore((s) => s.requestCameraPreset);
  const requestCameraFocus = useSpatialStore((s) => s.requestCameraFocus);
  const setQualityTier = useSpatialStore((s) => s.setQualityTier);
  const setSelectedEntity = useSpatialStore((s) => s.setSelectedEntity);
  const setFilterClusterId = useSpatialStore((s) => s.setFilterClusterId);
  const setFilterConflictsOnly = useSpatialStore((s) => s.setFilterConflictsOnly);
  const setCalibrationNodeCount = useSpatialStore((s) => s.setCalibrationNodeCount);
  const resetFilters = useSpatialStore((s) => s.resetFilters);
  const pushToast = useNotificationStore((s) => s.pushToast);

  const dataset = useMemo(
    () => generateCalibrationDataset(calibrationNodeCount),
    [calibrationNodeCount],
  );

  const selectedNode = useMemo(
    () =>
      selectedEntity?.type === 'NODE'
        ? dataset.nodes.find((n) => n.id === selectedEntity.id)
        : undefined,
    [dataset.nodes, selectedEntity],
  );

  const selectedCluster = useMemo(
    () =>
      selectedEntity?.type === 'CLUSTER'
        ? dataset.clusters.find((c) => c.id === selectedEntity.id)
        : selectedNode
          ? dataset.clusters.find((c) => c.id === selectedNode.clusterId)
          : undefined,
    [dataset.clusters, selectedEntity, selectedNode],
  );

  const selectedHub = useMemo(
    () =>
      selectedEntity?.type === 'HUB'
        ? dataset.hubs.find((h) => h.id === selectedEntity.id)
        : undefined,
    [dataset.hubs, selectedEntity],
  );

  const conflictCount = useMemo(
    () => dataset.nodes.filter((n) => n.conflictSeverity !== 'NONE').length,
    [dataset.nodes],
  );

  const is2DMode = effectiveTier === 'FALLBACK_2D';

  return (
    <PageTransition className="space-y-4">
      {/* Header Control Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#F4F6FC] sm:text-2xl">
              3D Spatial Foundation Engine
            </h1>
            <Badge variant="primary" dot>
              Calibration Sandbox
            </Badge>
          </div>
          <p className="mt-1 text-xs text-[#8D9AB2]">
            Reusable R3F instanced rendering, GLSL horizon &amp; radial shaders, GSAP camera rig,
            performance scaling, and full-parity 2D fallback.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SpatialPerformanceHud />
          <Button
            variant={is2DMode ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              const next: RenderQualityTier = is2DMode ? 'AUTO' : 'FALLBACK_2D';
              setQualityTier(next);
              pushToast({
                title: next === 'FALLBACK_2D' ? 'Switched to 2D Spatial Fallback' : '3D WebGL Engine Restored',
                description:
                  next === 'FALLBACK_2D'
                    ? 'Rendering identical projection state on SVG/DOM canvas.'
                    : 'Resumed adaptive WebGL instanced pipeline.',
                severity: 'INFO',
                category: 'SPATIAL',
              });
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            {is2DMode ? 'Enable 3D' : '2D Fallback'}
          </Button>
        </div>
      </div>

      {/* Lens & Engine Parameter Bar */}
      <div className="glass-panel flex flex-col gap-3 rounded-[var(--radius-lg)] p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0 overflow-x-auto">
          <SpatialTabs
            value={activeLens}
            onValueChange={(v) => setActiveLens(v as SpatialLens)}
            layoutId="spatial-lens-tabs"
            options={LENS_OPTIONS}
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <div className="w-full sm:w-44">
            <Select
              ariaLabel="Calibration node population"
              value={String(calibrationNodeCount)}
              onValueChange={(v) => {
                const count = Number(v) as CalibrationNodeCount;
                setCalibrationNodeCount(count);
                pushToast({
                  title: `Instanced Pool Scaled to ${count.toLocaleString()} Units`,
                  description: 'Monoliths and GLSL capacity rings updated in single instanced draw passes.',
                  severity: 'SUCCESS',
                  category: 'SPATIAL',
                });
              }}
              options={NODE_SCALE_OPTIONS}
            />
          </div>

          <div className="w-full sm:w-40">
            <Select
              ariaLabel="Scene lighting preset"
              value={lightingPreset}
              onValueChange={(v) => setLightingPreset(v as LightingPresetId)}
              options={LIGHTING_OPTIONS}
            />
          </div>

          <Button
            variant={filterConflictsOnly ? 'danger' : 'secondary'}
            size="sm"
            onClick={() => setFilterConflictsOnly(!filterConflictsOnly)}
            className="h-9"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Alerts ({conflictCount})</span>
          </Button>

          {(filterClusterId || filterConflictsOnly) && (
            <Button variant="ghost" size="sm" onClick={resetFilters} className="h-9">
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Main Spatial Viewport + Synchronized Telemetry Inspector */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* 3D / 2D Interactive Stage */}
        <div className="relative h-[440px] sm:h-[520px] xl:col-span-8 xl:h-[620px]">
          <SpatialViewport dataset={dataset} />

          {/* Floating Camera Presets Toolbar (visible in 3D mode) */}
          {!is2DMode && (
            <div className="glass-panel absolute bottom-3 left-3 right-3 sm:right-auto z-20 flex items-center gap-1 overflow-x-auto rounded-[var(--radius-md)] p-1.5">
              <span className="hidden sm:inline-flex items-center gap-1 px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#63708A]">
                <Camera className="h-3 w-3 text-[#7867FF]" />
                Camera
              </span>
              {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((presetKey) => {
                const preset = CAMERA_PRESETS[presetKey];
                const active = cameraPreset === presetKey;
                return (
                  <Tooltip
                    key={preset.id}
                    content={preset.description}
                    shortcut={preset.shortcut}
                  >
                    <button
                      type="button"
                      onClick={() => requestCameraPreset(preset.id)}
                      className={cn(
                        'whitespace-nowrap rounded-[var(--radius-sm)] px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer',
                        active
                          ? 'bg-[#7867FF]/28 text-[#F4F6FC] border border-[#7867FF]/50'
                          : 'text-[#8D9AB2] hover:bg-[#151E30] hover:text-[#F4F6FC] border border-transparent',
                      )}
                    >
                      {preset.label}
                    </button>
                  </Tooltip>
                );
              })}
            </div>
          )}
        </div>

        {/* Synchronized Inspector & Engine Telemetry Panel */}
        <div className="flex flex-col gap-4 xl:col-span-4">
          {selectedNode ? (
            <DataCard
              title="Selected Spatial Unit"
              subtitle={selectedNode.subtitle}
              accent="primary"
              badge={
                <Badge
                  variant={
                    selectedNode.statusBand === 'OVERALLOCATED'
                      ? 'danger'
                      : selectedNode.statusBand === 'HIGH'
                        ? 'warning'
                        : selectedNode.statusBand === 'OPTIMAL'
                          ? 'success'
                          : 'cyan'
                  }
                  dot
                >
                  {selectedNode.statusBand}
                </Badge>
              }
              footer={
                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant="cyan"
                    size="sm"
                    onClick={() =>
                      requestCameraFocus(
                        { x: selectedNode.position.x, y: 1, z: selectedNode.position.z },
                        { x: 5.5, y: 5.2, z: 7.4 },
                      )
                    }
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    Re-Focus
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedEntity(null)}>
                    Clear Selection
                  </Button>
                </div>
              }
            >
              <div className="space-y-4">
                <div>
                  <p className="font-mono-tech text-xs text-[#25D9E8]">{selectedNode.code}</p>
                  <h2 className="text-lg font-bold text-[#F4F6FC]">{selectedNode.label}</h2>
                </div>

                <ProgressBar
                  label="Simulated Load Ratio"
                  value={selectedNode.utilizationPct}
                  max={140}
                  tone={
                    selectedNode.utilizationPct > 100
                      ? 'danger'
                      : selectedNode.utilizationPct > 85
                        ? 'warning'
                        : selectedNode.utilizationPct >= 60
                          ? 'success'
                          : 'cyan'
                  }
                />

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-2.5">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#63708A]">
                      Primary Tag
                    </span>
                    <p className="mt-1 font-semibold text-[#F4F6FC] truncate">
                      {selectedNode.primaryTag}
                    </p>
                  </div>
                  <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-2.5">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#63708A]">
                      Conflict State
                    </span>
                    <p className="mt-1 font-mono-tech font-semibold text-[#F4F6FC]">
                      {selectedNode.conflictSeverity}
                    </p>
                  </div>
                  <div className="col-span-2 rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-2.5">
                    <span className="text-[10px] uppercase tracking-[0.06em] text-[#63708A]">
                      World Coordinates (X / Y / Z)
                    </span>
                    <p className="mt-1 font-mono-tech text-xs text-[#25D9E8]">
                      ({selectedNode.position.x.toFixed(2)}, {selectedNode.position.y.toFixed(2)},{' '}
                      {selectedNode.position.z.toFixed(2)})
                    </p>
                  </div>
                </div>
              </div>
            </DataCard>
          ) : selectedHub ? (
            <DataCard
              title="Selected Orbital Hub"
              subtitle={`Priority: ${selectedHub.priority}`}
              accent="cyan"
              badge={<Badge variant="cyan">{selectedHub.code}</Badge>}
              footer={
                <Button variant="ghost" size="sm" onClick={() => setSelectedEntity(null)}>
                  Clear Selection
                </Button>
              }
            >
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-[#F4F6FC]">{selectedHub.label}</h2>
                <ProgressBar label="Hub Readiness Signal" value={selectedHub.readinessPct} tone="cyan" />
                <p className="text-xs text-[#8D9AB2]">
                  Connected to <strong className="text-[#F4F6FC]">{selectedHub.connectedNodeCount}</strong>{' '}
                  spatial units via batched quadratic Bézier links.
                </p>
              </div>
            </DataCard>
          ) : selectedCluster ? (
            <DataCard
              title="Selected Spatial Sector"
              subtitle={selectedCluster.code}
              accent="primary"
              badge={<Badge variant="primary">{selectedCluster.nodeCount} Units</Badge>}
              footer={
                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant={filterClusterId === selectedCluster.id ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() =>
                      setFilterClusterId(
                        filterClusterId === selectedCluster.id ? null : selectedCluster.id,
                      )
                    }
                  >
                    <Filter className="h-3.5 w-3.5" />
                    {filterClusterId === selectedCluster.id ? 'Clear Isolate' : 'Isolate Sector'}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedEntity(null)}>
                    Close
                  </Button>
                </div>
              }
            >
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-[#F4F6FC]">{selectedCluster.label}</h2>
                <ProgressBar
                  label="Sector Mean Load Ratio"
                  value={selectedCluster.avgUtilizationPct}
                  tone="primary"
                />
                <p className="font-mono-tech text-[11px] text-[#8D9AB2]">
                  Centroid: ({selectedCluster.center.x.toFixed(1)}, {selectedCluster.center.z.toFixed(1)}) •
                  Radius: {selectedCluster.radius.toFixed(1)}u
                </p>
              </div>
            </DataCard>
          ) : (
            <DataCard
              title="Live Spatial Engine Telemetry"
              subtitle="Click any 3D unit, sector, or hub to inspect"
              accent="cyan"
              icon={<SlidersHorizontal className="h-4 w-4 text-[#25D9E8]" />}
            >
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-3">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[#63708A]">
                    Instanced Units
                  </span>
                  <p className="font-mono-tech mt-1 text-lg font-bold text-[#F4F6FC]">
                    {dataset.nodes.length.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-3">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[#63708A]">
                    Draw Calls
                  </span>
                  <p className="font-mono-tech mt-1 text-lg font-bold text-[#35C98A]">
                    {is2DMode ? '2D' : metrics.drawCalls}
                  </p>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-3">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[#63708A]">
                    Render Tier
                  </span>
                  <p className="font-mono-tech mt-1 text-xs font-semibold text-[#7867FF]">
                    {effectiveTier} ({qualityTier})
                  </p>
                </div>
                <div className="rounded-[var(--radius-sm)] border border-[rgba(148,163,204,0.14)] bg-[#0A0F1D]/80 p-3">
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[#63708A]">
                    Lighting Rig
                  </span>
                  <p className="mt-1 flex items-center gap-1 text-xs font-semibold text-[#F4F6FC] truncate">
                    <Sun className="h-3 w-3 text-[#FFB84D] shrink-0" />
                    <span className="truncate">{lightingPreset.replace('_', ' ')}</span>
                  </p>
                </div>
              </div>
              <p className="font-mono-tech mt-3 truncate text-[10px] text-[#63708A]">
                GPU: {metrics.rendererLabel}
              </p>
            </DataCard>
          )}

          {/* Sector Quick-Jump Navigator */}
          <DataCard
            title="Spatial Sectors"
            subtitle="Click a sector to fly camera & filter"
            accent="none"
            icon={<Layers className="h-4 w-4 text-[#7867FF]" />}
          >
            <div className="space-y-1.5">
              {dataset.clusters.map((cluster) => {
                const active = filterClusterId === cluster.id;
                return (
                  <button
                    key={cluster.id}
                    type="button"
                    onClick={() => {
                      const nextId = active ? null : cluster.id;
                      setFilterClusterId(nextId);
                      setSelectedEntity({ type: 'CLUSTER', id: cluster.id });
                      requestCameraFocus(cluster.center, { x: 8.5, y: 11.5, z: 12.5 });
                    }}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer',
                      active
                        ? 'border-[#7867FF]/55 bg-[#7867FF]/16 text-[#F4F6FC]'
                        : 'border-transparent bg-[#0A0F1D]/60 text-[#CBD5E8] hover:border-[rgba(148,163,204,0.2)] hover:bg-[#151E30]',
                    )}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cluster.accentColor }}
                      />
                      <span className="truncate font-medium">{cluster.label}</span>
                    </span>
                    <span className="font-mono-tech text-[11px] text-[#8D9AB2] shrink-0">
                      {cluster.nodeCount}u • {cluster.avgUtilizationPct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </DataCard>

          {/* Status Legend */}
          <div className="glass-panel flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] px-3.5 py-2.5 text-[11px] text-[#8D9AB2]">
            <span className="inline-flex items-center gap-1.5">
              <Box className="h-3.5 w-3.5 text-[#7867FF]" />
              <span>Ring Legend:</span>
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {(
                [
                  { band: 'UNDERUTILIZED', label: 'Bench' },
                  { band: 'OPTIMAL', label: 'Optimal' },
                  { band: 'HIGH', label: 'High' },
                  { band: 'OVERALLOCATED', label: 'Over' },
                ] as const
              ).map(({ band, label }) => (
                <span key={band} className="inline-flex items-center gap-1">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: getBandColor(band) }}
                  />
                  <span className="text-[10px]">{label}</span>
                </span>
              ))}
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 text-[10px] text-[#63708A]">
              <Sparkles className="h-3 w-3 text-[#25D9E8]" />
              Keys 1–4, R, Esc
            </span>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
