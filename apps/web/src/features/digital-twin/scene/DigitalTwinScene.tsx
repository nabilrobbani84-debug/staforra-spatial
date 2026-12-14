import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import type { ResolvedRenderTier } from '@staffora/shared';
import { useDigitalTwinStore } from '../stores/digitalTwinStore';
import type { DigitalTwinBuildingModel, FloorIndex } from '../types/digitalTwin.types';
import { EXPLODE_GAP, FLOOR_HEIGHT } from '../types/digitalTwin.types';
import {
  createArchitecturalMaterials,
  disposeArchitecturalMaterials,
} from './architecturalMaterials';
import { ArchitecturalFloors } from './ArchitecturalFloors';
import { DigitalTwinAvatars } from './DigitalTwinAvatars';
import { DigitalTwinCameraRig } from './DigitalTwinCameraRig';
import {
  SpatialMarkersProjector,
  type MarkerProjectionHandle,
} from './SpatialMarkersOverlay';
import { SpatialZonesLayer } from './SpatialZonesLayer';
import { TrackingPathsLayer } from './TrackingPathsLayer';

interface DigitalTwinSceneProps {
  readonly model: DigitalTwinBuildingModel;
  readonly resolvedTier: ResolvedRenderTier;
  readonly reducedMotion: boolean;
  readonly markerHandle: MarkerProjectionHandle;
}

export function DigitalTwinScene({
  model,
  resolvedTier,
  reducedMotion,
  markerHandle,
}: DigitalTwinSceneProps) {
  const activeFloor = useDigitalTwinStore((s) => s.activeFloor);
  const explodeFactor = useDigitalTwinStore((s) => s.explodeFactor);
  const showAvatars = useDigitalTwinStore((s) => s.layers.avatars);
  const showHeatmap = useDigitalTwinStore((s) => s.layers.heatmap);

  const floorGroupRefs = useRef<(THREE.Group | null)[]>([null, null, null]);
  const avatarWorldPosRef = useRef<Map<string, THREE.Vector3>>(new Map());
  const currentExplodeRef = useRef(explodeFactor);

  // Shared disposable architectural materials
  const mats = useMemo(() => createArchitecturalMaterials(), []);
  useEffect(() => {
    return () => {
      disposeArchitecturalMaterials(mats);
    };
  }, [mats]);

  // Subtle architectural blueprint ground grid beneath Level 1
  const gridHelper = useMemo(() => {
    const grid = new THREE.GridHelper(48, 36, 0x38bdf8, 0x1e293b);
    grid.position.y = -0.35;
    const mat = grid.material as THREE.Material;
    mat.opacity = 0.22;
    mat.transparent = true;
    return grid;
  }, []);

  useEffect(() => {
    return () => {
      gridHelper.geometry.dispose();
      const mat = gridHelper.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
    };
  }, [gridHelper]);

  // Smooth Exploded Floors vertical interpolation (all floor children move atomically!)
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (reducedMotion) {
      currentExplodeRef.current = explodeFactor;
    } else {
      currentExplodeRef.current +=
        (explodeFactor - currentExplodeRef.current) * Math.min(1, dt * 7.5);
    }

    const spacing = FLOOR_HEIGHT + currentExplodeRef.current * EXPLODE_GAP;
    for (let i = 0; i < 3; i++) {
      const fg = floorGroupRefs.current[i];
      if (fg) {
        fg.position.y = i * spacing;
      }
    }
  });

  const isHighQuality = resolvedTier === 'HIGH' || resolvedTier === 'ULTRA';
  const shadowMapSize = isHighQuality ? 2048 : 1024;

  const renderFloorOverlay = (floor: FloorIndex) => {
    const heatmapConfig = model.heatmaps.find((h) => h.floor === floor);
    return (
      <>
        <SpatialZonesLayer
          floor={floor}
          zones={model.zones}
          heatmapConfig={heatmapConfig}
          heatmapVisible={showHeatmap}
          reducedMotion={reducedMotion}
        />
        <DigitalTwinAvatars
          floor={floor}
          avatars={model.avatars}
          visible={showAvatars}
          reducedMotion={reducedMotion}
          avatarWorldPosRef={avatarWorldPosRef}
        />
      </>
    );
  };

  return (
    <>
      <fogExp2 attach="fog" args={['#101a28', 0.011]} />

      {/* Studio Architectural Reflections (Crisp glass & satin aluminum mullions) */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={1.65}
          color="#f1f7ff"
          position={[0, 18, 6]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[28, 12, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.35}
          color="#7dd3fc"
          position={[20, 10, -14]}
          rotation={[0, -Math.PI * 0.75, 0]}
          scale={[14, 7, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#e2e8f0"
          position={[-18, 8, 16]}
          rotation={[0, Math.PI * 0.25, 0]}
          scale={[14, 6, 1]}
        />
      </Environment>

      {/* Studio Architectural Lighting matching reference silhouette clarity */}
      <hemisphereLight args={['#f1f7ff', '#334155', 1.05]} position={[0, 30, 0]} />
      <directionalLight
        position={[-18, 28, 16]}
        intensity={1.45}
        color="#ffffff"
        castShadow
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-near={4}
        shadow-camera-far={78}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />
      {/* Cool cyan-slate rim light for crisp structural edges */}
      <directionalLight position={[22, 16, -18]} intensity={0.72} color="#7dd3fc" />
      {/* Subtle front interior fill so cutaway interiors stay readable */}
      <directionalLight position={[10, 8, 22]} intensity={0.44} color="#e2e8f0" />

      {/* Blueprint Ground Reference Grid */}
      <primitive object={gridHelper} />

      {/* 3-Floor Architectural Cutaway Building + Per-Floor Zones, Heatmaps & Avatars */}
      <ArchitecturalFloors
        mats={mats}
        activeFloor={activeFloor}
        floorGroupRefs={floorGroupRefs}
        renderFloorOverlay={renderFloorOverlay}
      />

      {/* Multi-Floor Tracking Paths, Allocation Conduits & 3D Selection Beacon */}
      <TrackingPathsLayer
        paths={model.paths}
        conduits={model.conduits}
        model={model}
        activeFloor={activeFloor}
        floorGroupRefs={floorGroupRefs}
        avatarWorldPosRef={avatarWorldPosRef}
        reducedMotion={reducedMotion}
      />

      {/* 2D Marker Projection Loop */}
      <SpatialMarkersProjector
        model={model}
        activeFloor={activeFloor}
        floorGroupRefs={floorGroupRefs}
        handle={markerHandle}
        reducedMotion={reducedMotion}
      />

      {/* Authoritative Single Camera Controller */}
      <DigitalTwinCameraRig
        model={model}
        activeFloor={activeFloor}
        floorGroupRefs={floorGroupRefs}
        avatarWorldPosRef={avatarWorldPosRef}
        reducedMotion={reducedMotion}
      />

      {/* Selective High-Threshold Bloom so bright monitors/beacons glow softly without washing out white walls */}
      {isHighQuality && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={0.28}
            luminanceThreshold={0.96}
            luminanceSmoothing={0.22}
            mipmapBlur
          />
        </EffectComposer>
      )}
    </>
  );
}
