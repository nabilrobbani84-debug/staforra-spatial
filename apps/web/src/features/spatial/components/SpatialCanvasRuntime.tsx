import * as React from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import type { ResolvedRenderTier, SpatialSceneDataset } from '@staffora/shared';
import { SpatialFoundationScene } from '../scenes/SpatialFoundationScene';
import type { SpatialInteractionCallbacks } from '../types/spatial.types';
import { getTierRenderConfig } from '../utils/capabilities';

interface SpatialCanvasRuntimeProps {
  dataset: SpatialSceneDataset;
  resolvedTier: ResolvedRenderTier;
  reducedMotion: boolean;
  onContextLost: () => void;
  callbacks?: SpatialInteractionCallbacks;
}

export default function SpatialCanvasRuntime({
  dataset,
  resolvedTier,
  reducedMotion,
  onContextLost,
  callbacks,
}: SpatialCanvasRuntimeProps) {
  const tierConfig = React.useMemo(() => getTierRenderConfig(resolvedTier), [resolvedTier]);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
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
      camera={{ position: [0, 24, 36], fov: 44, near: 0.25, far: 260 }}
      gl={{
        antialias: tierConfig.antialias,
        powerPreference: 'high-performance',
        alpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.08,
      }}
      onCreated={({ gl }) => {
        const canvas = gl.domElement;
        canvasRef.current = canvas;
        const handleLost = (event: Event) => {
          event.preventDefault();
          // Ignore intentional unmount disposal when switching to 2D mode
          if (mountedRef.current) {
            onContextLost();
          }
        };
        canvas.addEventListener('webglcontextlost', handleLost, false);
      }}
      className="h-full w-full block touch-none"
    >
      <SpatialFoundationScene
        dataset={dataset}
        resolvedTier={resolvedTier}
        reducedMotion={reducedMotion}
        callbacks={callbacks}
      />
    </Canvas>
  );
}
