import {
  Activity,
  Box,
  ChevronUp,
  Compass,
  Eye,
  Flame,
  GitBranch,
  Grid,
  Layers,
  Maximize2,
  Minimize2,
  Move3d,
  Orbit,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Tag,
  Timer,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { WorkforceDepartmentRecord } from '@staffora/shared';
import { useNotificationStore } from '@/stores/notificationStore';
import { useWorkforceStore } from '@/stores/workforceStore';
import { IS_STATIC_PREVIEW } from '@/lib/api';
import { useRealtimeConnected } from '@/lib/realtime';
import { useDigitalTwinStore } from '../stores/digitalTwinStore';
import type {
  CameraPresetId,
  DigitalTwinBuildingModel,
  DigitalTwinLayers,
  FloorFilter,
} from '../types/digitalTwin.types';

interface DigitalTwinHudProps {
  readonly model: DigitalTwinBuildingModel;
  readonly departments: readonly WorkforceDepartmentRecord[];
  readonly isFullscreen: boolean;
  readonly onToggleFullscreen: () => void;
  readonly onSyncLive: () => void;
  readonly loadingLive: boolean;
}

const FLOOR_OPTIONS: readonly { readonly value: FloorFilter; readonly label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 0, label: 'L1' },
  { value: 1, label: 'L2' },
  { value: 2, label: 'L3' },
];

const CAMERA_BUTTONS: readonly {
  readonly id: CameraPresetId;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: typeof Box;
}[] = [
  { id: 'ISOMETRIC', label: 'Isometric', shortLabel: 'Iso', icon: Box },
  { id: 'TOP', label: 'Top Blueprint', shortLabel: 'Top', icon: Grid },
  { id: 'SIDE', label: 'Side Cutaway', shortLabel: 'Side', icon: SlidersHorizontal },
  { id: 'FRONT', label: 'Front View', shortLabel: 'Front', icon: Eye },
  { id: 'FREE', label: 'Free Orbit', shortLabel: 'Free', icon: Move3d },
];

interface LayerToggleMeta {
  readonly key: keyof DigitalTwinLayers;
  readonly label: string;
  readonly dotClass: string;
  readonly icon: typeof Activity;
  readonly badge?: string;
}

const LAYER_TOGGLES: readonly LayerToggleMeta[] = [
  {
    key: 'trackingPaths',
    label: 'Tracking Paths',
    dotClass: 'bg-sky-400 shadow-[0_0_8px_#38bdf8]',
    icon: Compass,
    badge: 'DEMO',
  },
  {
    key: 'dwellClocks',
    label: 'Dwell Clocks',
    dotClass: 'bg-red-500 shadow-[0_0_8px_#ef4444]',
    icon: Timer,
    badge: 'DEMO',
  },
  {
    key: 'heatmap',
    label: 'Thermal Heatmap',
    dotClass: 'bg-amber-400 shadow-[0_0_8px_#fbbf24]',
    icon: Flame,
  },
  {
    key: 'zoneLabels',
    label: 'Zone Labels',
    dotClass: 'bg-emerald-400 shadow-[0_0_8px_#22c55e]',
    icon: Tag,
  },
  {
    key: 'avatars',
    label: 'Workforce Avatars',
    dotClass: 'bg-cyan-300 shadow-[0_0_8px_#67e8f9]',
    icon: Users,
  },
  {
    key: 'allocations',
    label: 'Allocation Links',
    dotClass: 'bg-violet-400 shadow-[0_0_8px_#a78bfa]',
    icon: GitBranch,
  },
];

export function DigitalTwinHud({
  model,
  departments,
  isFullscreen,
  onToggleFullscreen,
  onSyncLive,
  loadingLive,
}: DigitalTwinHudProps) {
  const activeFloor = useDigitalTwinStore((s) => s.activeFloor);
  const explodeFactor = useDigitalTwinStore((s) => s.explodeFactor);
  const cameraPreset = useDigitalTwinStore((s) => s.cameraPreset);
  const autoOrbit = useDigitalTwinStore((s) => s.autoOrbit);
  const isPlaying = useDigitalTwinStore((s) => s.isPlaying);
  const hudCollapsed = useDigitalTwinStore((s) => s.hudCollapsed);
  const controlsOpen = useDigitalTwinStore((s) => s.controlsOpen);
  const hasInteracted = useDigitalTwinStore((s) => s.hasInteracted);
  const layers = useDigitalTwinStore((s) => s.layers);

  const setActiveFloor = useDigitalTwinStore((s) => s.setActiveFloor);
  const setExplodeFactor = useDigitalTwinStore((s) => s.setExplodeFactor);
  const requestCameraPreset = useDigitalTwinStore((s) => s.requestCameraPreset);
  const toggleAutoOrbit = useDigitalTwinStore((s) => s.toggleAutoOrbit);
  const togglePlaying = useDigitalTwinStore((s) => s.togglePlaying);
  const toggleHudCollapsed = useDigitalTwinStore((s) => s.toggleHudCollapsed);
  const toggleControlsOpen = useDigitalTwinStore((s) => s.toggleControlsOpen);
  const setControlsOpen = useDigitalTwinStore((s) => s.setControlsOpen);
  const toggleLayer = useDigitalTwinStore((s) => s.toggleLayer);
  const resetViewport = useDigitalTwinStore((s) => s.resetViewport);

  const filters = useWorkforceStore((s) => s.filters);
  const setFilter = useWorkforceStore((s) => s.setFilter);
  const resetFilters = useWorkforceStore((s) => s.resetFilters);
  const sourceMode = useWorkforceStore((s) => s.sourceMode);
  const pushToast = useNotificationStore((s) => s.pushToast);
  const realtimeConnected = useRealtimeConnected();

  const floorContextText =
    activeFloor === 'ALL' ? 'HQ Tower A • All 3 Floors' : `HQ Tower A • Level ${activeFloor + 1} Isolated`;
  const explodePct = Math.round(explodeFactor * 100);
  const hasActiveFilter = Boolean(filters.search.trim() || filters.departmentId);

  return (
    <>
      {/* =====================================================================
          TOP-LEFT BRAND HEADER & LIVE KPI TELEMETRY STRIP
          ===================================================================== */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex max-w-[460px] flex-col gap-2 sm:right-auto">
        <div className="dt-glass-panel pointer-events-auto flex items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/35 bg-gradient-to-br from-sky-400/25 to-blue-600/20 shadow-inner">
              <Layers className="h-4.5 w-4.5 text-sky-400" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="truncate text-xs font-extrabold tracking-[0.12em] text-white sm:text-sm">
                  STAFORRA SPATIAL
                </span>
                <span className="hidden items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2 py-0.5 font-mono-tech text-[9.5px] font-semibold text-sky-300 sm:inline-flex">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="dt-live-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-sky-400" />
                  </span>
                  {sourceMode === 'LIVE_API'
                    ? 'LIVE 3D TWIN'
                    : IS_STATIC_PREVIEW
                      ? 'FIREBASE PREVIEW'
                      : 'SCALE BENCH'}
                </span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[10.5px] text-slate-400">
                <span className="truncate">{floorContextText}</span>
                <span className="hidden items-center gap-1 font-mono-tech text-[9.5px] sm:inline-flex">
                  {realtimeConnected ? (
                    <>
                      <Wifi className="h-3 w-3 text-emerald-400" />
                      <span className="text-emerald-300">WS Live</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3 w-3 text-slate-500" />
                      <span>HTTP Sync</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleHudCollapsed}
            title={hudCollapsed ? 'Expand Spatial HUD' : 'Collapse Spatial HUD'}
            aria-label={hudCollapsed ? 'Expand Spatial HUD' : 'Collapse Spatial HUD'}
            className="shrink-0 cursor-pointer rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <ChevronUp
              className={`h-4 w-4 transition-transform duration-200 ${hudCollapsed ? 'rotate-180' : ''}`}
            />
          </button>
        </div>

        {/* Live PostgreSQL Compact KPI Strip */}
        {!hudCollapsed && (
          <div className="pointer-events-auto grid grid-cols-4 gap-1.5">
            <div className="dt-glass-pill flex flex-col rounded-xl px-2.5 py-2">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                Occupants
              </span>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span className="font-mono-tech text-sm font-bold text-sky-300 sm:text-base">
                  {model.kpis.visibleOccupants}
                </span>
                <span className="hidden text-[9px] text-slate-400 sm:inline">
                  /{model.kpis.totalEmployees}
                </span>
              </div>
            </div>

            <div className="dt-glass-pill flex flex-col rounded-xl px-2.5 py-2">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                Alerts
              </span>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span
                  className={`font-mono-tech text-sm font-bold sm:text-base ${
                    model.kpis.activeAlerts > 0 ? 'text-red-400' : 'text-emerald-400'
                  }`}
                >
                  {model.kpis.activeAlerts}
                </span>
                <span className="hidden text-[9px] text-red-400/80 sm:inline">load</span>
              </div>
            </div>

            <div className="dt-glass-pill flex flex-col rounded-xl px-2.5 py-2">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                Utilize
              </span>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span className="font-mono-tech text-sm font-bold text-white sm:text-base">
                  {model.kpis.avgUtilizationPct}%
                </span>
              </div>
            </div>

            <div className="dt-glass-pill flex flex-col rounded-xl px-2.5 py-2">
              <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                Ready
              </span>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span className="font-mono-tech text-sm font-bold text-emerald-400 sm:text-base">
                  {model.kpis.readyZonesCount}
                </span>
                <span className="hidden text-[9px] text-emerald-400/80 sm:inline">zones</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          TOP-RIGHT QUICK COMMANDS (Desktop & Tablet)
          ===================================================================== */}
      <div className="absolute right-3 top-3 z-20 hidden items-center gap-1.5 sm:flex">
        <button
          type="button"
          onClick={toggleControlsOpen}
          className={`dt-glass-pill flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
            controlsOpen
              ? 'border-sky-400/45 bg-sky-500/20 text-sky-200'
              : 'text-slate-200 hover:bg-slate-800/80'
          }`}
        >
          <Layers className="h-3.5 w-3.5 text-sky-400" />
          <span>Spatial Controls</span>
        </button>

        <button
          type="button"
          onClick={onSyncLive}
          disabled={loadingLive}
          title="Sync Live PostgreSQL Workforce Snapshot"
          className="dt-glass-pill cursor-pointer rounded-xl p-2 text-slate-300 transition hover:bg-slate-800/80 hover:text-white disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 text-sky-400 ${loadingLive ? 'animate-spin' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen Command Center'}
          className="dt-glass-pill cursor-pointer rounded-xl p-2 text-slate-300 transition hover:bg-slate-800/80 hover:text-white"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => {
            resetViewport();
            pushToast({
              title: 'Viewport Reset',
              description: 'Returned to Isometric Hero View across all 3 levels.',
              severity: 'INFO',
              category: 'SPATIAL',
              recordInCenter: false,
            });
          }}
          title="Reset Camera & Explode View (R)"
          className="dt-glass-pill cursor-pointer rounded-xl p-2 text-slate-300 transition hover:bg-slate-800/80 hover:text-white"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>

      {/* =====================================================================
          LEFT COLLAPSIBLE SPATIAL CONTROLS PANEL
          (Explode Floors + Floor Isolation + Live Filter + 6 Spatial Layers)
          ===================================================================== */}
      <aside
        aria-label="Spatial Digital Twin Controls"
        className={`dt-glass-panel dt-thin-scroll absolute left-3 top-[160px] z-20 max-h-[calc(100%-224px)] w-[252px] max-w-[calc(100vw-24px)] origin-top-left overflow-y-auto rounded-2xl p-3.5 transition-all duration-250 sm:top-[164px] ${
          controlsOpen
            ? 'pointer-events-auto translate-x-0 scale-100 opacity-100'
            : 'pointer-events-none -translate-x-4 scale-95 opacity-0'
        }`}
      >
        {/* Mobile close header */}
        <div className="mb-2.5 flex items-center justify-between sm:hidden">
          <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
            Spatial Controls
          </span>
          <button
            type="button"
            onClick={() => setControlsOpen(false)}
            className="rounded-lg bg-white/5 p-1 text-slate-400 hover:text-white"
            aria-label="Close controls"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 1. Explode Floors Slider */}
        <div className="border-b border-white/10 pb-3">
          <div className="mb-2 flex items-center justify-between">
            <label
              htmlFor="dt-explode-slider"
              className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-300"
            >
              <Layers className="h-3.5 w-3.5 text-sky-400" />
              Explode Floors
            </label>
            <span className="font-mono-tech text-[11px] font-semibold text-sky-300">
              {explodePct}%
            </span>
          </div>
          <input
            id="dt-explode-slider"
            type="range"
            min={0}
            max={100}
            value={explodePct}
            onChange={(e) => setExplodeFactor(Number(e.target.value) / 100)}
            className="dt-spatial-slider"
          />
          <div className="mt-1.5 flex justify-between font-mono-tech text-[9px] text-slate-500">
            <span>COMPACT</span>
            <span>SEPARATED</span>
          </div>
        </div>

        {/* 2. Floor Isolation */}
        <div className="border-b border-white/10 py-3">
          <div className="mb-2 text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
            Floor Isolation
          </div>
          <div className="grid grid-cols-4 gap-1">
            {FLOOR_OPTIONS.map((opt) => {
              const active = activeFloor === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => setActiveFloor(opt.value)}
                  className={`cursor-pointer rounded-lg py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'border border-sky-400/45 bg-sky-500/25 text-sky-300'
                      : 'border border-transparent bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Live Employee / Department Search Filter */}
        <div className="space-y-2 border-b border-white/10 py-3">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
              Workforce Filter
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="cursor-pointer text-[10px] font-medium text-sky-300 hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilter('search', e.target.value)}
              placeholder="Search employee or skill…"
              aria-label="Filter employees in 3D building"
              className="w-full rounded-xl border border-white/10 bg-slate-900/75 py-1.5 pl-8 pr-2.5 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-sky-400/50 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter building by department"
            value={filters.departmentId ?? ''}
            onChange={(e) => setFilter('departmentId', e.target.value || null)}
            className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-2.5 py-1.5 text-[11px] text-slate-200 focus:border-sky-400/50 focus:outline-none"
          >
            <option value="">All Departments ({departments.length})</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>
        </div>

        {/* 4. All 6 Spatial Intelligence Layer Toggles */}
        <div className="space-y-1.5 pt-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-300">
              Spatial Layers (6)
            </span>
          </div>

          {LAYER_TOGGLES.map((item) => {
            const enabled = layers[item.key];
            return (
              <button
                key={item.key}
                type="button"
                role="switch"
                aria-checked={enabled}
                onClick={() => {
                  toggleLayer(item.key);
                  if (item.key === 'heatmap') {
                    pushToast({
                      title: !enabled
                        ? 'Thermal Occupancy Heatmap Enabled'
                        : 'Thermal Heatmap Hidden',
                      description: !enabled
                        ? 'Color intensity reflects live PostgreSQL zone occupancy & workload.'
                        : undefined,
                      severity: 'INFO',
                      category: 'SPATIAL',
                      recordInCenter: false,
                    });
                  }
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl bg-white/5 px-2.5 py-1.5 text-left transition hover:bg-white/10"
              >
                <span className="flex min-w-0 items-center gap-2 text-[11.5px] text-slate-200">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${item.dotClass}`} />
                  <span className="truncate">{item.label}</span>
                  {item.badge && (
                    <span className="rounded bg-white/10 px-1 py-0.2 font-mono-tech text-[8.5px] font-semibold text-slate-300">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span
                  className={`relative h-4 w-7 shrink-0 rounded-full transition-colors ${
                    enabled ? 'bg-sky-500/85' : 'bg-slate-600/80'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-3 w-3 rounded-full transition-all ${
                      enabled ? 'right-0.5 bg-white' : 'left-0.5 bg-slate-200'
                    }`}
                  />
                </span>
              </button>
            );
          })}
        </div>

        {/* Status Color Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 pt-2.5 text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <i className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
            Ready
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-2 w-2 rounded-full bg-sky-400" />
            Active
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-2 w-2 rounded-full bg-amber-400" />
            High
          </span>
          <span className="flex items-center gap-1">
            <i className="inline-block h-2 w-2 rounded-full bg-red-500" />
            Alert
          </span>
        </div>
      </aside>

      {/* =====================================================================
          SUBTLE INTERACTION HINT PILL (Fades out after first user interaction)
          ===================================================================== */}
      <div
        className={`dt-glass-pill pointer-events-none absolute bottom-[68px] left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] text-slate-300 transition-opacity duration-500 sm:flex ${
          hasInteracted ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
        <span className="whitespace-nowrap">
          Drag to rotate 360° &bull; Scroll to zoom &bull; Click any avatar or room to inspect
        </span>
      </div>

      {/* =====================================================================
          BOTTOM-CENTER FLOATING CAMERA & SIMULATION DOCK
          ===================================================================== */}
      <nav
        aria-label="3D Camera & Simulation Controls"
        className="dt-glass-panel absolute bottom-3 left-1/2 z-20 flex max-w-[calc(100%-16px)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-2xl p-1.5"
      >
        {CAMERA_BUTTONS.map((btn) => {
          const Icon = btn.icon;
          const active = cameraPreset === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => requestCameraPreset(btn.id)}
              title={btn.label}
              className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] transition sm:px-2.5 sm:py-1.5 ${
                active
                  ? 'border border-sky-400/40 bg-sky-500/25 font-semibold text-sky-300'
                  : 'border border-transparent font-medium text-slate-300 hover:bg-white/10'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">{btn.label}</span>
              <span className="2xl:hidden">{btn.id === 'ISOMETRIC' ? 'Isometric' : btn.shortLabel}</span>
            </button>
          );
        })}

        <div className="mx-0.5 h-5 w-px shrink-0 bg-white/10" />

        <button
          type="button"
          onClick={toggleAutoOrbit}
          title="Toggle Auto-Orbit"
          className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] transition sm:px-2.5 sm:py-1.5 ${
            autoOrbit
              ? 'border border-sky-400/40 bg-sky-500/25 font-semibold text-sky-300'
              : 'border border-transparent font-medium text-slate-300 hover:bg-white/10'
          }`}
        >
          <Orbit className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Auto-Orbit</span>
        </button>

        <button
          type="button"
          onClick={togglePlaying}
          title="Play / Pause Spatial Simulation (Space)"
          className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition sm:px-2.5 sm:py-1.5 ${
            isPlaying
              ? 'border-emerald-400/35 bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
              : 'border-amber-400/35 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
          }`}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{isPlaying ? 'Live' : 'Paused'}</span>
        </button>

        {/* Mobile Controls Drawer Trigger */}
        <button
          type="button"
          onClick={toggleControlsOpen}
          aria-label="Toggle spatial layers and floors"
          className="flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-300 sm:hidden"
        >
          <Layers className="h-3.5 w-3.5" />
        </button>
      </nav>
    </>
  );
}
