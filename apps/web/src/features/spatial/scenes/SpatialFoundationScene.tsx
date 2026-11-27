import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import type { ResolvedRenderTier, SpatialSceneDataset } from '@staffora/shared';
import { SpatialCameraRig } from '../controls/SpatialCameraRig';
import { useSpatialStore } from '../hooks/useSpatialStore';
import { DepartmentSectors } from '../objects/DepartmentSectors';
import { InstancedNodeField } from '../objects/InstancedNodeField';
import { ProjectHubConstellation } from '../objects/ProjectHubConstellation';
import { SpatialHorizonGrid } from '../objects/SpatialHorizonGrid';
import type { SpatialInteractionCallbacks } from '../types/spatial.types';
import { SpatialEnvironmentRig } from './SpatialEnvironmentRig';

interface SpatialFoundationSceneProps {
  dataset: SpatialSceneDataset;
  resolvedTier: ResolvedRenderTier;
  reducedMotion: boolean;
  callbacks?: SpatialInteractionCallbacks;
}

function PerformanceTelemetryProbe({
  activeNodes,
  resolvedTier,
}: {
  activeNodes: number;
  resolvedTier: ResolvedRenderTier;
}) {
  const { gl } = useThree();
  const updateMetrics = useSpatialStore((s) => s.updateMetrics);
  const frameCountRef = useRef(0);
  const accumTimeRef = useRef(0);

  useFrame((_, delta) => {
    frameCountRef.current += 1;
    accumTimeRef.current += delta;

    // Report telemetry every 750ms — zero per-frame React re-renders
    if (accumTimeRef.current >= 0.75) {
      const fps = Math.round(frameCountRef.current / accumTimeRef.current);
      updateMetrics({
        fps: Math.min(240, Math.max(1, fps)),
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        activeNodes,
        resolvedTier,
        dpr: Number(gl.getPixelRatio().toFixed(2)),
      });
      frameCountRef.current = 0;
      accumTimeRef.current = 0;
    }
  });

  return null;
}

export function SpatialFoundationScene({
  dataset,
  resolvedTier,
  reducedMotion,
  callbacks,
}: SpatialFoundationSceneProps) {
  const lightingPreset = useSpatialStore((s) => s.lightingPreset);
  const qualityTier = useSpatialStore((s) => s.qualityTier);
  const setAutoResolvedTier = useSpatialStore((s) => s.setAutoResolvedTier);
  const setSelectedEntity = useSpatialStore((s) => s.setSelectedEntity);

  const handleDecline = () => {
    if (qualityTier !== 'AUTO') return;
    if (resolvedTier === 'ULTRA') setAutoResolvedTier('HIGH');
    else if (resolvedTier === 'HIGH') setAutoResolvedTier('MEDIUM');
    else if (resolvedTier === 'MEDIUM') setAutoResolvedTier('LOW');
  };

  return (
    <>
      <PerformanceMonitor onDecline={handleDecline} flipflops={2} />
      <PerformanceTelemetryProbe activeNodes={dataset.nodes.length} resolvedTier={resolvedTier} />

      <SpatialEnvironmentRig
        lightingPreset={lightingPreset}
        resolvedTier={resolvedTier}
        reducedMotion={reducedMotion}
      />

      <SpatialCameraRig />

      {/* Background click clears selection */}
      <mesh
        visible={false}
        position={[0, -0.1, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={() => {
          setSelectedEntity(null);
          callbacks?.onClearSelection?.();
        }}
      >
        <planeGeometry args={[240, 240]} />
        <meshBasicMaterial />
      </mesh>

      <SpatialHorizonGrid reducedMotion={reducedMotion} />

      <DepartmentSectors
        clusters={dataset.clusters}
        onSelectCluster={callbacks?.onSelectCluster}
      />

      <InstancedNodeField
        nodes={dataset.nodes}
        clusters={dataset.clusters}
        reducedMotion={reducedMotion}
        onSelectNode={callbacks?.onSelectNode}
      />

      <ProjectHubConstellation
        hubs={dataset.hubs}
        nodes={dataset.nodes}
        links={dataset.links}
        reducedMotion={reducedMotion}
        onSelectHub={callbacks?.onSelectHub}
      />
    </>
  );
}
