import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Database,
  ExternalLink,
  Eye,
  Globe,
  Home,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Table2,
} from 'lucide-react';
import type { RenderQualityTier, WorkforceSnapshotPayload } from '@staffora/shared';
import { Badge, Button, OrbitalSpinner, Select, SpatialTabs, Tooltip } from '@/components/ui';
import {
  buildDigitalTwinModel,
  useDigitalTwinStore,
  type ExplorerViewMode,
} from '@/features/digital-twin';
import {
  selectEffectiveRenderTier,
  SpatialPerformanceHud,
  useSpatialStore,
} from '@/features/spatial';
import {
  computeWorkforceUniverseLayout,
  DepartmentComparisonModal,
  ThresholdsConfigModal,
  WorkforceFilterBar,
  WorkforceInspectorPanel,
  WorkforceUniverseViewport,
} from '@/features/workforce-universe';
import { PageTransition } from '@/lib/motion/PageTransition';
import { IS_STATIC_PREVIEW } from '@/lib/api';
import { WORKLOAD_VISUAL_META } from '@/services/workforce/workforceClassifier';
import { useNotificationStore } from '@/stores/notificationStore';
import {
  matchesWorkforceFilters,
  useWorkforceStore,
  type UniverseColorMode,
} from '@/stores/workforceStore';

const LazyDigitalTwinViewport = lazy(async () => {
  const mod = await import('@/features/digital-twin/components/DigitalTwinViewport');
  return { default: mod.DigitalTwinViewport };
});

const COLOR_MODE_TABS: readonly { value: UniverseColorMode; label: string }[] = [
  { value: 'WORKLOAD', label: 'Workload Intel' },
  { value: 'DEPARTMENT', label: 'Departments' },
  { value: 'SKILL', label: 'Primary Skill' },
  { value: 'AVAILABILITY', label: 'Availability' },
];

const VIEW_MODE_TABS: readonly { value: ExplorerViewMode; label: string }[] = [
  { value: 'ARCHITECTURAL', label: '3-Floor Digital Twin' },
  { value: 'ORBITAL', label: 'Orbital Constellation' },
  { value: 'TABLE', label: 'Table View' },
];

const SCALE_OPTIONS: readonly {
  value: WorkforceSnapshotPayload['scalePreset'];
  label: string;
  description: string;
}[] = [
  { value: 'STANDARD', label: 'Live PostgreSQL Twin', description: 'Canonical database records' },
  { value: 'ENTERPRISE_600', label: '600 Nodes (Stress Test)', description: 'InstancedMesh 600-unit bench' },
  { value: 'ENTERPRISE_1200', label: '1,200 Nodes (Stress Test)', description: 'InstancedMesh 1,200-unit bench' },
];

export function WorkforceUniversePage() {
  const departments = useWorkforceStore((s) => s.departments);
  const teams = useWorkforceStore((s) => s.teams);
  const projects = useWorkforceStore((s) => s.projects);
  const employees = useWorkforceStore((s) => s.employees);
  const allocations = useWorkforceStore((s) => s.allocations);
  const sourceMode = useWorkforceStore((s) => s.sourceMode);
  const scalePreset = useWorkforceStore((s) => s.scalePreset);
  const loadingLive = useWorkforceStore((s) => s.loadingLive);
  const colorMode = useWorkforceStore((s) => s.colorMode);
  const thresholds = useWorkforceStore((s) => s.thresholds);
  const filters = useWorkforceStore((s) => s.filters);
  const selection = useWorkforceStore((s) => s.selection);

  const fetchLiveSnapshot = useWorkforceStore((s) => s.fetchLiveSnapshot);
  const setColorMode = useWorkforceStore((s) => s.setColorMode);
  const setScalePreset = useWorkforceStore((s) => s.setScalePreset);
  const returnToOrgOverview = useWorkforceStore((s) => s.returnToOrgOverview);
  const stepDepartment = useWorkforceStore((s) => s.stepDepartment);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);
  const setDepartmentCompareOpen = useWorkforceStore((s) => s.setDepartmentCompareOpen);

  const viewMode = useDigitalTwinStore((s) => s.viewMode);
  const setViewMode = useDigitalTwinStore((s) => s.setViewMode);
  const resolvedAlertIds = useDigitalTwinStore((s) => s.resolvedAlertIds);
  const reservedZoneIds = useDigitalTwinStore((s) => s.reservedZoneIds);
  const selectTwinEntity = useDigitalTwinStore((s) => s.selectEntity);

  const effectiveTier = useSpatialStore(selectEffectiveRenderTier);
  const setQualityTier = useSpatialStore((s) => s.setQualityTier);
  const pushToast = useNotificationStore((s) => s.pushToast);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const viewportContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    void fetchLiveSnapshot();
  }, [fetchLiveSnapshot]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    if (!viewportContainerRef.current) return;
    if (!document.fullscreenElement) {
      await viewportContainerRef.current.requestFullscreen?.();
    } else {
      await document.exitFullscreen?.();
    }
  };

  const deptById = useMemo(() => new Map(departments.map((d) => [d.id, d])), [departments]);
  const teamById = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);

  const filteredEmployees = useMemo(
    () =>
      employees.filter((e) =>
        matchesWorkforceFilters(
          e,
          filters,
          deptById.get(e.departmentId)?.name,
          teamById.get(e.teamId)?.name,
        ),
      ),
    [employees, filters, deptById, teamById],
  );

  // Build Live 3-Floor Architectural Digital Twin Model from PostgreSQL records
  const digitalTwinModel = useMemo(
    () =>
      buildDigitalTwinModel({
        departments,
        teams,
        projects,
        employees: filteredEmployees,
        allocations,
        resolvedAlertIds,
        reservedZoneIds,
      }),
    [departments, teams, projects, filteredEmployees, allocations, resolvedAlertIds, reservedZoneIds],
  );

  // Build Orbital Constellation Layout only when needed
  const orbitalLayout = useMemo(
    () => computeWorkforceUniverseLayout(departments, teams, projects, employees),
    [departments, teams, projects, employees],
  );

  const is2DMode = effectiveTier === 'FALLBACK_2D';

  return (
    <PageTransition className="space-y-3">
      {/* Compact Single-Row Command Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <h1 className="text-lg font-bold tracking-tight text-[#F4F7FC]">
            3D Spatial Digital Twin
          </h1>
          <Badge variant={sourceMode === 'LIVE_API' ? 'success' : 'warning'} dot>
            <Database className="h-3 w-3" />
            {sourceMode === 'LIVE_API'
              ? 'Live PostgreSQL'
              : IS_STATIC_PREVIEW
                ? 'Firebase Preview Sandbox'
                : 'Scale Bench'}
          </Badge>
          <Badge variant="cyan" className="hidden xl:inline-flex">
            {viewMode === 'ARCHITECTURAL' ? (
              <>
                <Building2 className="h-3 w-3" />
                3-Floor HQ Cutaway
              </>
            ) : viewMode === 'ORBITAL' ? (
              <>
                <Globe className="h-3 w-3" />
                Orbital Constellation
              </>
            ) : (
              <>
                <Table2 className="h-3 w-3" />
                Tabular Directory
              </>
            )}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="min-w-0 overflow-x-auto">
            <SpatialTabs
              value={viewMode}
              onValueChange={(v) => setViewMode(v as ExplorerViewMode)}
              layoutId="digital-twin-view-mode"
              options={VIEW_MODE_TABS}
            />
          </div>

          <div className="hidden 2xl:block">
            <SpatialPerformanceHud />
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setDepartmentCompareOpen(true)}
          >
            <BarChart3 className="h-3.5 w-3.5 text-[#43D9FF]" />
            <span className="hidden md:inline">Compare</span>
          </Button>

          <Button
            variant={is2DMode ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              const next: RenderQualityTier = is2DMode ? 'AUTO' : 'FALLBACK_2D';
              setQualityTier(next);
              pushToast({
                title: next === 'FALLBACK_2D' ? '2D Floorplan Mode Active' : '3D WebGL Active',
                severity: 'INFO',
                category: 'SPATIAL',
                recordInCenter: false,
              });
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            {is2DMode ? 'Enable 3D' : '2D Map'}
          </Button>
        </div>
      </div>

      {/* =====================================================================
          MODE 1 — FLAGSHIP 3-FLOOR ARCHITECTURAL SPATIAL DIGITAL TWIN
          ===================================================================== */}
      {viewMode === 'ARCHITECTURAL' && (
        <div
          ref={viewportContainerRef}
          className={`relative w-full ${
            isFullscreen
              ? 'h-screen bg-[#0a1019]'
              : 'h-[580px] sm:h-[640px] lg:h-[calc(100vh-146px)] lg:min-h-[560px]'
          }`}
        >
          <Suspense
            fallback={
              <div className="dt-viewport-shell flex h-full w-full items-center justify-center rounded-2xl border border-slate-400/20">
                <OrbitalSpinner size="lg" label="Loading 3-Floor Architectural Digital Twin…" />
              </div>
            }
          >
            <LazyDigitalTwinViewport
              model={digitalTwinModel}
              departments={departments}
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => void toggleFullscreen()}
              onSyncLive={() => void fetchLiveSnapshot()}
              loadingLive={loadingLive}
            />
          </Suspense>
        </div>
      )}

      {/* =====================================================================
          MODE 2 — PRESERVED ORBITAL WORKFORCE CONSTELLATION (+ 1,200 NODE BENCH)
          ===================================================================== */}
      {viewMode === 'ORBITAL' && (
        <div className="space-y-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="min-w-0 overflow-x-auto">
              <SpatialTabs
                value={colorMode}
                onValueChange={(v) => setColorMode(v as UniverseColorMode)}
                layoutId="universe-color-mode"
                options={COLOR_MODE_TABS}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                loading={loadingLive}
                onClick={() => void fetchLiveSnapshot()}
              >
                <RefreshCw className="h-3.5 w-3.5 text-[#43D9FF]" />
                Sync Live
              </Button>
              {selection?.type === 'EMPLOYEE' && sourceMode === 'LIVE_API' && (
                <Link to={`/employees/${selection.id}`}>
                  <Button variant="cyan" size="sm">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open 360° Profile
                  </Button>
                </Link>
              )}
              <div className="w-52">
                <Select
                  ariaLabel="Workforce dataset source"
                  value={scalePreset}
                  onValueChange={(v) => setScalePreset(v as WorkforceSnapshotPayload['scalePreset'])}
                  options={SCALE_OPTIONS}
                />
              </div>
            </div>
          </div>

          <WorkforceFilterBar layout={orbitalLayout} />

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div
              ref={viewportContainerRef}
              className="relative h-[480px] rounded-2xl bg-[#080D18] sm:h-[560px] xl:col-span-8 xl:h-[660px]"
            >
              <WorkforceUniverseViewport layout={orbitalLayout} />

              {!is2DMode && (
                <div className="glass-panel absolute bottom-3 left-3 right-3 z-20 flex items-center gap-1.5 overflow-x-auto rounded-[var(--radius-md)] p-1.5 sm:right-auto">
                  <span className="hidden items-center gap-1 px-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#64748B] md:inline-flex">
                    <Compass className="h-3.5 w-3.5 text-[#8B7CFF]" />
                    Navigate
                  </span>

                  <Tooltip content="Return to Organization Overview" shortcut="Esc">
                    <Button variant="secondary" size="sm" onClick={returnToOrgOverview} className="h-7 px-2.5 text-[11px]">
                      <Home className="h-3 w-3 text-[#43D9FF]" />
                      Overview
                    </Button>
                  </Tooltip>

                  <Tooltip content="Previous Department Zone" shortcut="[">
                    <Button variant="ghost" size="sm" onClick={() => stepDepartment('prev')} className="h-7 px-2 text-[11px]">
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev Dept
                    </Button>
                  </Tooltip>

                  <Tooltip content="Next Department Zone" shortcut="]">
                    <Button variant="ghost" size="sm" onClick={() => stepDepartment('next')} className="h-7 px-2 text-[11px]">
                      Next Dept
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </Tooltip>

                  <Tooltip content="Reset Camera Pose" shortcut="R">
                    <Button variant="ghost" size="sm" onClick={returnToOrgOverview} className="h-7 px-2 text-[11px]">
                      <RotateCcw className="h-3 w-3" />
                      Reset
                    </Button>
                  </Tooltip>

                  <Tooltip content={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen 3D'}>
                    <Button variant="ghost" size="sm" onClick={() => void toggleFullscreen()} className="h-7 px-2 text-[11px]">
                      {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                      {isFullscreen ? 'Exit' : 'Fullscreen'}
                    </Button>
                  </Tooltip>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-4 xl:col-span-4">
              <WorkforceInspectorPanel layout={orbitalLayout} />

              <div className="glass-panel space-y-2 rounded-[var(--radius-md)] p-3">
                <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.08em] text-[#64748B]">
                  <span>Visual Intelligence Encoding</span>
                  <span className="font-mono-tech text-[#91A0B7]">
                    ≤{thresholds.availableMaxPct}/{thresholds.sufficientMaxPct}/
                    {thresholds.allocatedMaxPct}/{thresholds.nearingCapacityMaxPct}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[#CBD5E8]">
                  {(
                    ['AVAILABLE', 'SUFFICIENT', 'ALLOCATED', 'NEARING_CAPACITY', 'OVERALLOCATED'] as const
                  ).map((key) => {
                    const meta = WORKLOAD_VISUAL_META[key];
                    return (
                      <span key={key} className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: meta.colorHex, boxShadow: `0 0 6px ${meta.colorHex}` }}
                        />
                        <span>{meta.shortLabel}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODE 3 — ACCESSIBLE TABULAR DIRECTORY VIEW (Synced with 3D Focus)
          ===================================================================== */}
      {viewMode === 'TABLE' && (
        <div className="space-y-3.5">
          <WorkforceFilterBar layout={orbitalLayout} />

          <div className="glass-card overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#101827] text-[10px] uppercase tracking-wider text-[#91A0B7]">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Department / Spatial Zone</th>
                    <th className="px-4 py-3">Primary Skill</th>
                    <th className="px-4 py-3">Workload</th>
                    <th className="px-4 py-3">Remaining</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(148,163,204,0.1)]">
                  {filteredEmployees.map((emp) => {
                    const meta = WORKLOAD_VISUAL_META[emp.visualState];
                    const twinAvatar = digitalTwinModel.avatarById.get(emp.id);
                    return (
                      <tr key={emp.id} className="hover:bg-[#162235]/60">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#F4F7FC]">{emp.displayName}</p>
                          <p className="font-mono-tech text-[10px] text-[#91A0B7]">
                            {emp.employeeCode} • {emp.roleTitle}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[#CBD5E8]">
                          <p>{deptById.get(emp.departmentId)?.name}</p>
                          {twinAvatar && (
                            <p className="font-mono-tech text-[10px] text-sky-300">
                              L{twinAvatar.floor + 1} • {twinAvatar.zoneName}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="cyan">
                            {emp.primarySkill.name} L{emp.primarySkill.proficiency}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={meta.badgeVariant} dot>
                            {emp.workloadPct}% ({meta.shortLabel})
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-mono-tech text-[#31D6A0]">
                          {emp.remainingHours}h ({emp.remainingCapacityPct}%)
                        </td>
                        <td className="space-x-1.5 px-4 py-3 text-right">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setViewMode('ARCHITECTURAL');
                              selectTwinEntity({ type: 'EMPLOYEE', id: emp.id }, true);
                              selectEntity({ type: 'EMPLOYEE', id: emp.id }, true);
                            }}
                          >
                            Focus 3D
                          </Button>
                          {(sourceMode === 'LIVE_API' || IS_STATIC_PREVIEW) && (
                            <Link to={`/employees/${emp.id}`}>
                              <Button variant="ghost" size="sm">
                                Profile
                              </Button>
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <DepartmentComparisonModal layout={orbitalLayout} />
      <ThresholdsConfigModal />
    </PageTransition>
  );
}
