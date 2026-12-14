import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useDigitalTwinStore } from '../stores/digitalTwinStore';
import type {
  DigitalTwinBuildingModel,
  DwellClockAnchor,
  FloorFilter,
  SpatialZoneNode,
} from '../types/digitalTwin.types';
import { FLOOR_HEIGHT } from '../types/digitalTwin.types';

export interface MarkerProjectionHandle {
  readonly clockEls: Map<string, HTMLDivElement>;
  readonly clockMinHands: Map<string, SVGLineElement>;
  readonly clockHourHands: Map<string, SVGLineElement>;
  readonly zoneEls: Map<string, HTMLDivElement>;
  readonly verifiedEl: { current: HTMLDivElement | null };
}

/**
 * Runs inside R3F Canvas to project 3D coordinates into the DOM overlay layer
 * at 60 FPS with ZERO React state updates per frame.
 */
export function SpatialMarkersProjector({
  model,
  activeFloor,
  floorGroupRefs,
  handle,
  reducedMotion,
}: {
  readonly model: DigitalTwinBuildingModel;
  readonly activeFloor: FloorFilter;
  readonly floorGroupRefs: React.MutableRefObject<(THREE.Group | null)[]>;
  readonly handle: MarkerProjectionHandle;
  readonly reducedMotion: boolean;
}) {
  const { camera, size } = useThree();
  const showClocks = useDigitalTwinStore((s) => s.layers.dwellClocks);
  const showLabels = useDigitalTwinStore((s) => s.layers.zoneLabels);
  const isPlaying = useDigitalTwinStore((s) => s.isPlaying);
  const tempVec = useMemo(() => new THREE.Vector3(), []);
  const worldVec = useMemo(() => new THREE.Vector3(), []);
  const simElapsedRef = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (isPlaying && !reducedMotion) {
      simElapsedRef.current += dt;
    }
    const elapsed = simElapsedRef.current;
    const width = size.width;
    const height = size.height;

    const projectToEl = (
      el: HTMLDivElement | null | undefined,
      floorIdx: number,
      lx: number,
      ly: number,
      lz: number,
      isVisible: boolean,
      declutterByDist = false,
    ) => {
      if (!el) return;
      if (!isVisible || (activeFloor !== 'ALL' && activeFloor !== floorIdx)) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      const floorY = floorGroupRefs.current[floorIdx]?.position.y ?? floorIdx * FLOOR_HEIGHT;
      worldVec.set(lx, floorY + ly, lz);
      const dist = camera.position.distanceTo(worldVec);
      tempVec.copy(worldVec).project(camera);

      if (tempVec.z > 1 || tempVec.z < -1) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }

      const sx = (tempVec.x * 0.5 + 0.5) * width;
      const sy = (-tempVec.y * 0.5 + 0.5) * height;

      // Subtle distance-based decluttering for architectural readability
      const opacity = declutterByDist
        ? dist > 52
          ? 0.45
          : dist > 44
            ? 0.78
            : 1
        : 1;

      el.style.opacity = String(opacity);
      el.style.pointerEvents = 'auto';
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    };

    // 1. Project Ticking Red Dwell Clocks
    model.clocks.forEach((clk, idx) => {
      const el = handle.clockEls.get(clk.id);
      projectToEl(el, clk.floor, clk.x, clk.y, clk.z, showClocks, false);
      if (showClocks && isPlaying && !reducedMotion) {
        const phase = idx * 42;
        const minAngle = (elapsed * 28 + phase) % 360;
        const hourAngle = (elapsed * 3.5 + phase * 0.4) % 360;
        handle.clockMinHands
          .get(clk.id)
          ?.setAttribute('transform', `rotate(${minAngle.toFixed(1)} 12 12)`);
        handle.clockHourHands
          .get(clk.id)
          ?.setAttribute('transform', `rotate(${hourAngle.toFixed(1)} 12 12)`);
      }
    });

    // 2. Project Architectural Zone Callout Pins
    model.zones.forEach((zone) => {
      const el = handle.zoneEls.get(zone.id);
      projectToEl(
        el,
        zone.floor,
        zone.labelOffset[0],
        zone.labelOffset[1],
        zone.labelOffset[2],
        showLabels,
        true,
      );
    });

    // 3. Project Floating Emerald Verified Badge
    const verifiedZone = model.zones.find((z) => z.isVerifiedPad);
    if (verifiedZone) {
      projectToEl(
        handle.verifiedEl.current,
        verifiedZone.floor,
        verifiedZone.x,
        1.35,
        verifiedZone.z,
        showLabels,
        false,
      );
    }
  });

  return null;
}

/**
 * High-DPI DOM Overlay rendering Ticking Red Clocks, Verified Badge & Dashed Architectural Callout Pins
 */
export function SpatialMarkersDomLayer({
  model,
  handle,
}: {
  readonly model: DigitalTwinBuildingModel;
  readonly handle: MarkerProjectionHandle;
}) {
  const selectEntity = useDigitalTwinStore((s) => s.selectEntity);
  const selected = useDigitalTwinStore((s) => s.selected);
  const verifiedZone = model.zones.find((z) => z.isVerifiedPad);

  // Cleanup stale map keys if zones/clocks change
  useEffect(() => {
    const validClocks = new Set(model.clocks.map((c) => c.id));
    for (const k of handle.clockEls.keys()) {
      if (!validClocks.has(k)) {
        handle.clockEls.delete(k);
        handle.clockMinHands.delete(k);
        handle.clockHourHands.delete(k);
      }
    }
  }, [model.clocks, handle]);

  const handleClockClick = (clk: DwellClockAnchor) => {
    selectEntity(
      clk.targetType === 'EMPLOYEE'
        ? { type: 'EMPLOYEE', id: clk.targetId }
        : { type: 'ZONE', id: clk.targetId },
      false,
    );
  };

  const handleZoneClick = (zone: SpatialZoneNode) => {
    selectEntity({ type: 'ZONE', id: zone.id }, false);
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none"
      aria-label="3D Spatial Markers Layer"
    >
      {/* A. Red Animated Dwell-Time Clocks */}
      {model.clocks.map((clk) => (
        <div
          key={clk.id}
          ref={(el) => {
            if (el) handle.clockEls.set(clk.id, el);
            else handle.clockEls.delete(clk.id);
          }}
          style={{ opacity: 0 }}
          onClick={(e) => {
            e.stopPropagation();
            handleClockClick(clk);
          }}
          title={`${clk.label} (DEMO Dwell Timer)`}
          className="absolute left-0 top-0 -ml-[17px] -mt-[17px] cursor-pointer transition-opacity duration-200 will-change-transform"
        >
          <div className="digital-twin-clock-disc flex h-[34px] w-[34px] items-center justify-center rounded-full border-[2.5px] border-red-500 bg-white/95 shadow-[0_0_0_3px_rgba(239,68,68,0.22),0_6px_16px_rgba(0,0,0,0.35)] transition-transform hover:scale-115">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="9.5" stroke="#ef4444" strokeWidth="1.2" strokeOpacity="0.25" />
              <line
                ref={(el) => {
                  if (el) handle.clockHourHands.set(clk.id, el);
                  else handle.clockHourHands.delete(clk.id);
                }}
                x1="12"
                y1="12"
                x2="12"
                y2="7.2"
                stroke="#dc2626"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <line
                ref={(el) => {
                  if (el) handle.clockMinHands.set(clk.id, el);
                  else handle.clockMinHands.delete(clk.id);
                }}
                x1="12"
                y1="12"
                x2="16.2"
                y2="12"
                stroke="#ef4444"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <circle cx="12" cy="12" r="1.4" fill="#dc2626" />
            </svg>
          </div>
        </div>
      ))}

      {/* B. Floating Emerald Verified Checkmark Badge */}
      {verifiedZone && (
        <div
          ref={(el) => {
            handle.verifiedEl.current = el;
          }}
          style={{ opacity: 0 }}
          onClick={(e) => {
            e.stopPropagation();
            handleZoneClick(verifiedZone);
          }}
          title="Verified Ready Desk — Click to Inspect"
          className="absolute left-0 top-0 -ml-[16px] -mt-[16px] cursor-pointer transition-opacity duration-200 will-change-transform"
        >
          <div className="digital-twin-verified-badge flex h-8 w-8 items-center justify-center rounded-full border-2 border-emerald-100 bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-[0_0_18px_rgba(34,197,94,0.65),0_6px_14px_rgba(0,0,0,0.35)] transition-transform hover:scale-115">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
        </div>
      )}

      {/* C. Architectural Zone Callout Pins with Dashed Leader Stems */}
      {model.zones.map((zone) => {
        const isSelected = selected?.type === 'ZONE' && selected.id === zone.id;
        const dotClass =
          zone.status === 'AVAILABLE'
            ? 'bg-emerald-400'
            : zone.status === 'ALERT'
              ? 'bg-red-400'
              : zone.status === 'HIGH_LOAD'
                ? 'bg-amber-400'
                : 'bg-sky-400';
        const stemColor =
          zone.status === 'AVAILABLE'
            ? 'rgba(34, 197, 94, 0.92)'
            : zone.status === 'ALERT'
              ? 'rgba(239, 68, 68, 0.92)'
              : zone.status === 'HIGH_LOAD'
                ? 'rgba(245, 158, 11, 0.92)'
                : 'rgba(56, 189, 248, 0.9)';

        return (
          <div
            key={zone.id}
            ref={(el) => {
              if (el) handle.zoneEls.set(zone.id, el);
              else handle.zoneEls.delete(zone.id);
            }}
            style={{ opacity: 0 }}
            onClick={(e) => {
              e.stopPropagation();
              handleZoneClick(zone);
            }}
            className="group absolute left-0 top-0 cursor-pointer transition-opacity duration-200 will-change-transform"
          >
            <div className="flex -translate-x-1/2 -translate-y-full flex-col items-center">
              <div
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10.5px] font-semibold tracking-wide backdrop-blur-md shadow-[0_6px_18px_rgba(0,0,0,0.38)] transition-all ${
                  isSelected
                    ? 'border-sky-400/80 bg-sky-500/28 text-white scale-105'
                    : 'border-slate-400/25 bg-[#0b131f]/80 text-slate-100 group-hover:border-sky-400/65 group-hover:bg-sky-500/20'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
                <span>{zone.name}</span>
                <span className="font-mono-tech text-[9.5px] text-slate-300/85">
                  {zone.occupantCount}/{zone.maxCapacity}
                </span>
              </div>
              <div
                className="h-7 w-[1.5px]"
                style={{
                  backgroundImage: `linear-gradient(to bottom, ${stemColor} 50%, transparent 50%)`,
                  backgroundSize: '2px 6px',
                }}
              />
              <div className={`h-1.5 w-1.5 rounded-full ${dotClass} shadow-[0_0_8px_currentColor]`} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
