import * as React from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import type { ResolvedRenderTier } from '@staffora/shared';
import { getTierRenderConfig } from '@/features/spatial/utils/capabilities';
import { WorkforceUniverseScene } from '../scenes/WorkforceUniverseScene';
import type { WorkforceUniverseLayout } from '../utils/universeLayout';

interface WorkforceCanvasRuntimeProps {
  layout: WorkforceUniverseLayout;
  resolvedTier: ResolvedRenderTier;
  reducedMotion: boolean;
  onContextLost: () => void;
}

export default function WorkforceCanvasRuntime({
  layout,
  resolvedTier,
  reducedMotion,
  onContextLost,
}: WorkforceCanvasRuntimeProps) {
  const tierConfig = React.useMemo(() => getTierRenderConfig(resolvedTier), [resolvedTier]);
  const mountedRef = React.useRef(true);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  return (
    <Canvas
      dpr={tierConfig.dpr}
      camera={{ position: [0, 29, 44], fov: 44, near: 0.25, far: 300 }}
      gl={{
        antialias: tierConfig.antialias,
        powerPreference: 'high-performance',
        alpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onCreated={({ gl }) => {
        const canvas = gl.domElement;
        const handleLost = (event: Event) => {
          event.preventDefault();
          if (mountedRef.current) onContextLost();
        };
        canvas.addEventListener('webglcontextlost', handleLost, false);
      }}
      className="h-full w-full block touch-none"
    >
      <WorkforceUniverseScene
        layout={layout}
        resolvedTier={resolvedTier}
        reducedMotion={reducedMotion}
      />
    </Canvas>
  );
}
