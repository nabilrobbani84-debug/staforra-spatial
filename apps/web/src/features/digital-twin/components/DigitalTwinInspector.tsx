import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  Building2,
  Check,
  Clock,
  Crosshair,
  ExternalLink,
  FolderKanban,
  MapPin,
  ShieldAlert,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { IS_STATIC_PREVIEW } from '@/lib/api';
import { useNotificationStore } from '@/stores/notificationStore';
import { useWorkforceStore } from '@/stores/workforceStore';
import { useDigitalTwinStore } from '../stores/digitalTwinStore';
import type { DigitalTwinBuildingModel, SpatialStatusTone } from '../types/digitalTwin.types';

function formatDwellTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function statusBadgeStyle(status: SpatialStatusTone): { cls: string; label: string } {
  switch (status) {
    case 'ALERT':
      return {
        cls: 'border-red-400/40 bg-red-500/20 text-red-300',
        label: 'OVERLOAD ALERT',
      };
    case 'HIGH_LOAD':
      return {
        cls: 'border-amber-400/40 bg-amber-500/20 text-amber-300',
        label: 'HIGH LOAD',
      };
    case 'AVAILABLE':
      return {
        cls: 'border-emerald-400/40 bg-emerald-500/20 text-emerald-300',
        label: 'AVAILABLE',
      };
    case 'ON_LEAVE':
      return {
        cls: 'border-slate-400/35 bg-slate-500/20 text-slate-300',
        label: 'ON LEAVE',
      };
    default:
      return {
        cls: 'border-sky-400/35 bg-sky-500/20 text-sky-300',
        label: 'ACTIVE',
      };
  }
}

interface DigitalTwinInspectorProps {
  readonly model: DigitalTwinBuildingModel;
}

export function DigitalTwinInspector({ model }: DigitalTwinInspectorProps) {
  const selected = useDigitalTwinStore((s) => s.selected);
  const isPlaying = useDigitalTwinStore((s) => s.isPlaying);
  const selectEntity = useDigitalTwinStore((s) => s.selectEntity);
  const focusSelected = useDigitalTwinStore((s) => s.focusSelected);
  const resolveAlertId = useDigitalTwinStore((s) => s.resolveAlertId);
  const toggleReserveZone = useDigitalTwinStore((s) => s.toggleReserveZone);
  const reservedZoneIds = useDigitalTwinStore((s) => s.reservedZoneIds);
  const spawnRipple = useDigitalTwinStore((s) => s.spawnRipple);

  const sourceMode = useWorkforceStore((s) => s.sourceMode);
  const pushToast = useNotificationStore((s) => s.pushToast);

  // Live 1-second simulated dwell timer offset
  const [tickDelta, setTickDelta] = useState(0);
  useEffect(() => {
    setTickDelta(0);
  }, [selected?.type, selected?.id]);

  useEffect(() => {
    if (!selected || !isPlaying) return;
    const id = window.setInterval(() => {
      setTickDelta((d) => d + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [selected, isPlaying]);

  if (!selected) return null;

  const employeeNode =
    selected.type === 'EMPLOYEE' ? model.avatarById.get(selected.id) ?? null : null;
  const zoneNode = selected.type === 'ZONE' ? model.zoneById.get(selected.id) ?? null : null;

  if (!employeeNode && !zoneNode) return null;

  // =========================================================================
  // RENDER EMPLOYEE INSPECTOR
  // =========================================================================
  if (employeeNode) {
    const emp = employeeNode.employee;
    const badge = statusBadgeStyle(employeeNode.status);
    const dwellStr = formatDwellTime(employeeNode.simulatedDwellSec + tickDelta);

    const handleContextualAction = () => {
      if (employeeNode.status === 'ALERT') {
        resolveAlertId(employeeNode.id);
        spawnRipple(employeeNode.floor, employeeNode.x, employeeNode.z, '#38bdf8');
        pushToast({
          title: `Overload Alert Acknowledged`,
          description: `${emp.displayName} returned to active monitoring. Open Capacity or Conflicts to rebalance hours.`,
          severity: 'SUCCESS',
          category: 'SPATIAL',
        });
      } else {
        spawnRipple(employeeNode.floor, employeeNode.x, employeeNode.z, '#38bdf8');
        pushToast({
          title: `Spatial Dispatch Sent`,
          description: `Coordination ping sent to ${emp.displayName} in ${employeeNode.zoneName} (L${employeeNode.floor + 1}).`,
          severity: 'INFO',
          category: 'SPATIAL',
          recordInCenter: false,
        });
      }
    };

    return (
      <section
        aria-label="Employee Spatial Inspector"
        className="dt-glass-panel dt-thin-scroll absolute inset-x-2.5 bottom-[64px] z-30 max-h-[58vh] overflow-y-auto rounded-2xl p-4 shadow-2xl md:inset-x-auto md:bottom-20 md:right-3 md:max-h-[calc(100%-156px)] md:w-[348px]"
      >
        {/* Mobile bottom-sheet pull handle */}
        <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/20 md:hidden" />

        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded-full border px-2 py-0.5 font-mono-tech text-[9.5px] font-bold uppercase tracking-wider ${badge.cls}`}
              >
                {badge.label}
              </span>
              <span className="font-mono-tech text-[10px] text-slate-400">
                FLOOR {employeeNode.floor + 1} &bull; {emp.employeeCode}
              </span>
            </div>
            <h2 className="mt-1.5 truncate text-base font-bold text-white">{emp.displayName}</h2>
            <p className="truncate text-xs text-slate-400">
              {emp.roleTitle} &bull; {employeeNode.departmentName}
            </p>
          </div>

          <button
            type="button"
            onClick={() => selectEntity(null)}
            aria-label="Close Inspector"
            className="shrink-0 cursor-pointer rounded-lg bg-white/5 p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live PostgreSQL Workload Bar */}
        <div className="mt-3 rounded-xl border border-white/10 bg-slate-900/75 p-3">
          <div className="flex items-center justify-between text-[10.5px]">
            <span className="font-semibold uppercase tracking-wider text-slate-400">
              Live Workload Capacity
            </span>
            <span className="font-mono-tech font-bold text-white">
              {emp.workloadPct}% ({emp.allocatedHours}h / {emp.netAvailableHours}h)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, emp.workloadPct)}%`,
                backgroundColor: employeeNode.colorHex,
              }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10.5px] text-slate-400">
            <span>Remaining Headroom</span>
            <span className="font-mono-tech font-semibold text-emerald-400">
              {emp.remainingHours}h ({emp.remainingCapacityPct}%)
            </span>
          </div>
        </div>

        {/* Location & Simulated Dwell Telemetry */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-white/5 bg-white/5 p-2.5">
            <div className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-slate-400">
              <MapPin className="h-3 w-3 text-sky-400" />
              Spatial Zone
            </div>
            <button
              type="button"
              onClick={() => selectEntity({ type: 'ZONE', id: employeeNode.zoneId }, false)}
              className="mt-0.5 block w-full cursor-pointer truncate text-left text-xs font-semibold text-sky-300 hover:underline"
            >
              {employeeNode.zoneName}
            </button>
          </div>

          <div className="rounded-xl border border-white/5 bg-white/5 p-2.5">
            <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-slate-400">
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3 text-amber-400" />
                Dwell
              </span>
              <span className="rounded bg-white/10 px-1 font-mono-tech text-[8px] text-slate-300">
                DEMO
              </span>
            </div>
            <div className="mt-0.5 font-mono-tech text-xs font-bold text-white">{dwellStr}</div>
          </div>
        </div>

        {/* Core Skills */}
        <div className="mt-3">
          <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <Sparkles className="h-3 w-3 text-sky-400" />
            Verified Competencies
          </div>
          <div className="flex flex-wrap gap-1.5">
            {emp.skills.slice(0, 4).map((sk) => (
              <span
                key={sk.skillId}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-[10.5px] text-slate-200"
              >
                <span>{sk.name}</span>
                <span className="font-mono-tech text-[9.5px] font-bold text-sky-300">
                  L{sk.proficiency}
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* Active Project Allocations */}
        <div className="mt-3">
          <div className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <FolderKanban className="h-3 w-3 text-violet-400" />
            Active Allocations ({emp.allocations.length})
          </div>
          {emp.allocations.length === 0 ? (
            <p className="rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-2 text-[11px] text-emerald-300">
              Bench / Available for immediate project staffing.
            </p>
          ) : (
            <div className="space-y-1.5">
              {emp.allocations.slice(0, 3).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/65 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-mono-tech text-[9.5px] text-sky-300">{a.projectCode}</span>
                    <p className="truncate font-medium text-slate-100">{a.projectName}</p>
                  </div>
                  <span className="shrink-0 font-mono-tech text-xs font-bold text-white">
                    {a.allocationPct}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="mt-3.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              focusSelected();
              pushToast({
                title: `Focusing on ${emp.displayName}`,
                severity: 'INFO',
                category: 'SPATIAL',
                recordInCenter: false,
              });
            }}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/30"
          >
            <Crosshair className="h-3.5 w-3.5" />
            Focus Camera
          </button>

          <button
            type="button"
            onClick={handleContextualAction}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              employeeNode.status === 'ALERT'
                ? 'border-red-400/40 bg-red-500/20 text-red-200 hover:bg-red-500/30'
                : 'border-emerald-400/35 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
            }`}
          >
            {employeeNode.status === 'ALERT' ? (
              <>
                <ShieldAlert className="h-3.5 w-3.5" />
                Clear Alert
              </>
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                Dispatch Ping
              </>
            )}
          </button>
        </div>

        {(sourceMode === 'LIVE_API' || IS_STATIC_PREVIEW) && (
          <Link
            to={`/employees/${emp.id}`}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-400/40 hover:bg-white/10 hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
            Open Full 360° Employee Profile
          </Link>
        )}
      </section>
    );
  }

  // =========================================================================
  // RENDER SPATIAL ZONE INSPECTOR
  // =========================================================================
  if (!zoneNode) return null;

  const badge = statusBadgeStyle(zoneNode.status);
  const isReserved = reservedZoneIds.includes(zoneNode.id);
  const dwellStr = formatDwellTime(zoneNode.simulatedDwellSec + tickDelta);
  const zoneOccupants = zoneNode.occupantIds
    .map((id) => model.avatarById.get(id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  const handleZoneAction = () => {
    if (zoneNode.status === 'ALERT') {
      resolveAlertId(zoneNode.id);
      spawnRipple(zoneNode.floor, zoneNode.x, zoneNode.z, '#38bdf8');
      pushToast({
        title: `Zone Alert Cleared`,
        description: `${zoneNode.name} load alert acknowledged for this session.`,
        severity: 'SUCCESS',
        category: 'SPATIAL',
      });
    } else if (zoneNode.status === 'AVAILABLE' || isReserved) {
      const nowReserved = toggleReserveZone(zoneNode.id);
      spawnRipple(zoneNode.floor, zoneNode.x, zoneNode.z, '#22c55e');
      pushToast({
        title: nowReserved ? `${zoneNode.name} Reserved` : `Reservation Released`,
        description: nowReserved
          ? `Booked in STAFORRA Spatial HQ Tower A (Level ${zoneNode.floor + 1}).`
          : `${zoneNode.name} returned to verified ready pool.`,
        severity: 'SUCCESS',
        category: 'SPATIAL',
      });
    } else {
      spawnRipple(zoneNode.floor, zoneNode.x, zoneNode.z, '#38bdf8');
      pushToast({
        title: `Zone Telemetry Refreshed`,
        description: `Broadcast coordination beacon to ${zoneNode.name}.`,
        severity: 'INFO',
        category: 'SPATIAL',
        recordInCenter: false,
      });
    }
  };

  return (
    <section
      aria-label="Spatial Zone Inspector"
      className="dt-glass-panel dt-thin-scroll absolute inset-x-2.5 bottom-[64px] z-30 max-h-[58vh] overflow-y-auto rounded-2xl p-4 shadow-2xl md:inset-x-auto md:bottom-20 md:right-3 md:max-h-[calc(100%-156px)] md:w-[348px]"
    >
      <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-white/20 md:hidden" />

      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-full border px-2 py-0.5 font-mono-tech text-[9.5px] font-bold uppercase tracking-wider ${badge.cls}`}
            >
              {badge.label}
            </span>
            <span className="font-mono-tech text-[10px] text-slate-400">
              FLOOR {zoneNode.floor + 1} &bull; {zoneNode.code}
            </span>
          </div>
          <h2 className="mt-1.5 truncate text-base font-bold text-white">{zoneNode.name}</h2>
          <p className="truncate text-xs text-slate-400">{zoneNode.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => selectEntity(null)}
          aria-label="Close Zone Inspector"
          className="shrink-0 cursor-pointer rounded-lg bg-white/5 p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Live Dwell Timer + Environmental Strip (explicitly marked DEMO where simulated) */}
      <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/75 p-3">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Zone Dwell Timer</span>
            <span className="rounded bg-white/10 px-1 font-mono-tech text-[8.5px] text-slate-300">
              DEMO
            </span>
          </div>
          <div className="mt-0.5 font-mono-tech text-xl font-bold tracking-wider text-white">
            {dwellStr}
          </div>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15 text-sky-400">
          <Building2 className="h-5 w-5" />
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-white/5 bg-white/5 p-2.5">
          <div className="text-[9px] uppercase tracking-wider text-slate-400">Occupancy</div>
          <div className="mt-0.5 font-mono-tech text-sm font-bold text-white">
            {zoneNode.occupantCount} / {zoneNode.maxCapacity}
          </div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/5 p-2.5">
          <div className="text-[9px] uppercase tracking-wider text-slate-400">Avg Load</div>
          <div className="mt-0.5 font-mono-tech text-sm font-bold text-sky-300">
            {zoneNode.avgWorkloadPct}%
          </div>
        </div>
        <div className="rounded-xl border border-white/5 bg-white/5 p-2.5">
          <div className="text-[9px] uppercase tracking-wider text-slate-400">Env (DEMO)</div>
          <div className="mt-0.5 font-mono-tech text-xs font-bold text-emerald-400">
            {zoneNode.simulatedTempC}°C
          </div>
          <div className="font-mono-tech text-[9px] text-slate-400">{zoneNode.simulatedCo2Ppm} ppm</div>
        </div>
      </div>

      {/* Occupants List (Live PostgreSQL Employees in this Zone) */}
      <div className="mt-3">
        <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <span className="flex items-center gap-1">
            <Users className="h-3 w-3 text-sky-400" />
            Assigned Staff ({zoneOccupants.length})
          </span>
          <span className="truncate font-normal normal-case text-slate-400">
            {zoneNode.departmentName}
          </span>
        </div>
        {zoneOccupants.length === 0 ? (
          <p className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-2 text-[11px] text-emerald-300">
            Zone is currently open &amp; ready for allocation.
          </p>
        ) : (
          <div className="max-h-32 space-y-1.5 overflow-y-auto pr-0.5">
            {zoneOccupants.map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => selectEntity({ type: 'EMPLOYEE', id: av.id }, true)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/65 px-2.5 py-1.5 text-left transition hover:border-sky-400/45 hover:bg-slate-800/80"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: av.colorHex }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] font-semibold text-white">
                      {av.employee.displayName}
                    </p>
                    <p className="truncate text-[10px] text-slate-400">{av.employee.roleTitle}</p>
                  </div>
                </div>
                <span className="flex shrink-0 items-center gap-1 font-mono-tech text-[11px] font-bold text-slate-200">
                  <User className="h-3 w-3 text-slate-400" />
                  {av.employee.workloadPct}%
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Operational Note */}
      <p className="mt-3 rounded-xl border border-white/5 bg-white/[0.03] p-2.5 text-[11px] leading-relaxed text-slate-300">
        {zoneNode.operationalNote}
      </p>

      {/* Action Buttons */}
      <div className="mt-3.5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            focusSelected();
            pushToast({
              title: `Focusing camera on ${zoneNode.name}`,
              severity: 'INFO',
              category: 'SPATIAL',
              recordInCenter: false,
            });
          }}
          className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/30"
        >
          <Crosshair className="h-3.5 w-3.5" />
          Focus Camera
        </button>

        <button
          type="button"
          onClick={handleZoneAction}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
            zoneNode.status === 'ALERT'
              ? 'border-red-400/40 bg-red-500/20 text-red-200 hover:bg-red-500/30'
              : 'border-emerald-400/35 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
          }`}
        >
          <Check className="h-3.5 w-3.5" />
          {zoneNode.status === 'ALERT'
            ? 'Clear Alert'
            : isReserved
              ? 'Release Booking'
              : zoneNode.status === 'AVAILABLE'
                ? 'Reserve Zone'
                : 'Simulate Dispatch'}
        </button>
      </div>
    </section>
  );
}
