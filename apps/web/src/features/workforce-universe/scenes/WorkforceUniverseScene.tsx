import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import type { ResolvedRenderTier } from '@staffora/shared';
import { ParticleSystem } from '@/features/spatial/components3d/ParticleSystem';
import { useSpatialStore } from '@/features/spatial/hooks/useSpatialStore';
import { SpatialHorizonGrid } from '@/features/spatial/objects/SpatialHorizonGrid';
import { SpatialEnvironmentRig } from '@/features/spatial/scenes/SpatialEnvironmentRig';
import { useWorkforceStore } from '@/stores/workforceStore';
import { UniverseCameraRig } from '../controls/UniverseCameraRig';
import { ArticulatedWorkforceAvatars } from '../objects/ArticulatedWorkforceAvatars';
import { CentralOrgHub } from '../objects/CentralOrgHub';
import { DepartmentZones3D } from '../objects/DepartmentZones3D';
import { InstancedWorkforceAvatars } from '../objects/InstancedWorkforceAvatars';
import { ProjectConstellation3D } from '../objects/ProjectConstellation3D';
import type { WorkforceUniverseLayout } from '../utils/universeLayout';

interface WorkforceUniverseSceneProps {
  layout: WorkforceUniverseLayout;
  resolvedTier: ResolvedRenderTier;
  reducedMotion: boolean;
}

function UniverseTelemetryProbe({
  activeNodes,
  resolvedTier,
}: {
  activeNodes: number;
  resolvedTier: ResolvedRenderTier;
}) {
  const { gl } = useThree();
  const updateMetrics = useSpatialStore((s) => s.updateMetrics);
  const frames = useRef(0);
  const elapsed = useRef(0);

  useFrame((_, delta) => {
    frames.current += 1;
    elapsed.current += delta;
    if (elapsed.current >= 0.75) {
      const fps = Math.round(frames.current / elapsed.current);
      updateMetrics({
        fps: Math.min(240, Math.max(1, fps)),
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        geometries: gl.info.memory.geometries,
        activeNodes,
        resolvedTier,
        dpr: Number(gl.getPixelRatio().toFixed(2)),
      });
      frames.current = 0;
      elapsed.current = 0;
    }
  });

  return null;
}

export function WorkforceUniverseScene({
  layout,
  resolvedTier,
  reducedMotion,
}: WorkforceUniverseSceneProps) {
  const lightingPreset = useSpatialStore((s) => s.lightingPreset);
  const qualityTier = useSpatialStore((s) => s.qualityTier);
  const setAutoResolvedTier = useSpatialStore((s) => s.setAutoResolvedTier);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);

  const handleDecline = () => {
    if (qualityTier !== 'AUTO') return;
    if (resolvedTier === 'ULTRA') setAutoResolvedTier('HIGH');
    else if (resolvedTier === 'HIGH') setAutoResolvedTier('MEDIUM');
    else if (resolvedTier === 'MEDIUM') setAutoResolvedTier('LOW');
  };

  const showFloatingLabels = resolvedTier !== 'LOW';
  // Automatic hybrid LOD: Full articulated executive humanoid avatars for live enterprise orgs (<= 80),
  // pooled InstancedMesh for 600-1,200 employee stress benchmarks!
  const useArticulatedHumanoids = layout.employees.length <= 80 && resolvedTier !== 'LOW';

  return (
    <>
      <PerformanceMonitor onDecline={handleDecline} flipflops={2} />
      <UniverseTelemetryProbe
        activeNodes={layout.employees.length}
        resolvedTier={resolvedTier}
      />

      <SpatialEnvironmentRig
        lightingPreset={lightingPreset}
        resolvedTier={resolvedTier}
        reducedMotion={reducedMotion}
      />

      <UniverseCameraRig layout={layout} />

      <mesh
        visible={false}
        position={[0, -0.1, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={() => selectEntity(null)}
      >
        <planeGeometry args={[280, 280]} />
        <meshBasicMaterial />
      </mesh>

      <SpatialHorizonGrid reducedMotion={reducedMotion} />

      {resolvedTier !== 'LOW' && (
        <ParticleSystem count={110} radius={32} height={16} color="#4ADFFF" reducedMotion={reducedMotion} />
      )}

      <CentralOrgHub departments={layout.departments} reducedMotion={reducedMotion} />

      <DepartmentZones3D
        departments={layout.departments}
        teams={layout.teams}
        teamLinks={layout.teamLinks}
        showLabels={showFloatingLabels}
      />

      {useArticulatedHumanoids ? (
        <ArticulatedWorkforceAvatars
          employees={layout.employees}
          departmentMap={layout.departmentMap}
          teamMap={layout.teamMap}
          reducedMotion={reducedMotion}
        />
      ) : (
        <InstancedWorkforceAvatars
          employees={layout.employees}
          departmentMap={layout.departmentMap}
          teamMap={layout.teamMap}
          reducedMotion={reducedMotion}
        />
      )}

      <ProjectConstellation3D
        projects={layout.projects}
        employees={layout.employees}
        projectMap={layout.projectMap}
        reducedMotion={reducedMotion}
        showLabels={showFloatingLabels}
      />
    </>
  );
}
