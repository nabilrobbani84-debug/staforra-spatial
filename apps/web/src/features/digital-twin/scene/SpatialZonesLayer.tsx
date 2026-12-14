import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useDigitalTwinStore } from '../stores/digitalTwinStore';
import type {
  FloorHeatmapConfig,
  FloorIndex,
  SpatialZoneNode,
} from '../types/digitalTwin.types';
import { STATUS_COLORS } from '../adapters/spatialBuildingAdapter';
import { createHeatmapTexture } from './architecturalMaterials';

interface SpatialZonesLayerProps {
  readonly floor: FloorIndex;
  readonly zones: readonly SpatialZoneNode[];
  readonly heatmapConfig?: FloorHeatmapConfig;
  readonly heatmapVisible: boolean;
  readonly reducedMotion: boolean;
}

export function SpatialZonesLayer({
  floor,
  zones,
  heatmapConfig,
  heatmapVisible,
  reducedMotion,
}: SpatialZonesLayerProps) {
  const selected = useDigitalTwinStore((s) => s.selected);
  const hovered = useDigitalTwinStore((s) => s.hovered);
  const selectEntity = useDigitalTwinStore((s) => s.selectEntity);
  const setHovered = useDigitalTwinStore((s) => s.setHovered);
  const dispatchRipples = useDigitalTwinStore((s) => s.dispatchRipples);
  const pruneRipples = useDigitalTwinStore((s) => s.pruneRipples);

  const floorZones = useMemo(() => zones.filter((z) => z.floor === floor), [zones, floor]);
  const floorRipples = useMemo(
    () => dispatchRipples.filter((r) => r.floor === floor),
    [dispatchRipples, floor],
  );

  // Dynamic per-floor CanvasTexture for thermal heatmap (disposed cleanly when spots change or unmount)
  const heatmapTexture = useMemo(() => {
    if (!heatmapConfig) return null;
    return createHeatmapTexture(heatmapConfig.spots);
  }, [heatmapConfig]);

  useEffect(() => {
    return () => {
      heatmapTexture?.dispose();
    };
  }, [heatmapTexture]);

  const heatmapMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const rippleMeshRefs = useRef<Map<string, THREE.Mesh>>(new Map());
  const lastPruneRef = useRef(0);

  useFrame((state) => {
    if (heatmapVisible && heatmapMatRef.current) {
      heatmapMatRef.current.opacity = reducedMotion
        ? 0.74
        : 0.68 + Math.sin(state.clock.elapsedTime * 2.1) * 0.12;
    }

    if (floorRipples.length > 0) {
      const now = performance.now();
      for (const rp of floorRipples) {
        const mesh = rippleMeshRefs.current.get(rp.id);
        if (!mesh) continue;
        const p = Math.min(1, (now - rp.createdAt) / 1450);
        const s = 1 + p * 6.2;
        mesh.scale.set(s, s, 1);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, (1 - p) * 0.85);
      }
      if (now - lastPruneRef.current > 450) {
        lastPruneRef.current = now;
        pruneRipples(now);
      }
    }
  });

  return (
    <group>
      {/* Interactive Zone Hitboxes + Selection / Hover Floor Outlines */}
      {floorZones.map((zone) => {
        const isSelected = selected?.type === 'ZONE' && selected.id === zone.id;
        const isHovered = hovered?.type === 'ZONE' && hovered.id === zone.id;
        const toneColor = STATUS_COLORS[zone.status].ring;

        const handleOver = (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setHovered({ type: 'ZONE', id: zone.id });
          document.body.style.cursor = 'pointer';
        };
        const handleOut = (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setHovered(null);
          document.body.style.cursor = 'auto';
        };
        const handleClick = (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta > 6) return;
          selectEntity({ type: 'ZONE', id: zone.id }, false);
        };

        return (
          <group key={zone.id} position={[zone.x, 0, zone.z]}>
            {/* Subtle Floor Zone Highlight Plane when Selected or Hovered */}
            {(isSelected || isHovered) && (
              <group>
                <mesh position={[0, 0.042, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[zone.width, zone.depth]} />
                  <meshBasicMaterial
                    color={toneColor}
                    transparent
                    opacity={isSelected ? 0.2 : 0.11}
                    depthWrite={false}
                    side={THREE.DoubleSide}
                  />
                </mesh>
                {/* Crisp Perimeter Outline Bars */}
                <mesh position={[0, 0.055, zone.depth / 2]}>
                  <boxGeometry args={[zone.width, 0.03, 0.08]} />
                  <meshBasicMaterial color={toneColor} transparent opacity={isSelected ? 0.92 : 0.6} />
                </mesh>
                <mesh position={[0, 0.055, -zone.depth / 2]}>
                  <boxGeometry args={[zone.width, 0.03, 0.08]} />
                  <meshBasicMaterial color={toneColor} transparent opacity={isSelected ? 0.92 : 0.6} />
                </mesh>
                <mesh position={[zone.width / 2, 0.055, 0]}>
                  <boxGeometry args={[0.08, 0.03, zone.depth]} />
                  <meshBasicMaterial color={toneColor} transparent opacity={isSelected ? 0.92 : 0.6} />
                </mesh>
                <mesh position={[-zone.width / 2, 0.055, 0]}>
                  <boxGeometry args={[0.08, 0.03, zone.depth]} />
                  <meshBasicMaterial color={toneColor} transparent opacity={isSelected ? 0.92 : 0.6} />
                </mesh>
              </group>
            )}

            {/* Invisible Zone Click Volume */}
            <mesh
              position={[0, 0.65, 0]}
              onPointerOver={handleOver}
              onPointerOut={handleOut}
              onClick={handleClick}
            >
              <boxGeometry args={[zone.width, 1.3, zone.depth]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      })}

      {/* Per-Floor Thermal Occupancy Heatmap Overlay */}
      {heatmapConfig && heatmapTexture && (
        <mesh
          visible={heatmapVisible}
          position={[heatmapConfig.x, 0.08, heatmapConfig.z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[heatmapConfig.width, heatmapConfig.depth]} />
          <meshBasicMaterial
            ref={heatmapMatRef}
            map={heatmapTexture}
            transparent
            opacity={0.76}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}

      {/* Expanding Dispatch / Reserve Energy Ripples */}
      {floorRipples.map((rp) => (
        <mesh
          key={rp.id}
          position={[rp.x, 0.09, rp.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          ref={(el) => {
            if (el) rippleMeshRefs.current.set(rp.id, el);
            else rippleMeshRefs.current.delete(rp.id);
          }}
        >
          <ringGeometry args={[0.3, 0.52, 36]} />
          <meshBasicMaterial
            color={rp.colorHex}
            transparent
            opacity={0.9}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
