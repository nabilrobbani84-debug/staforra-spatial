import { useEffect, useRef, type ComponentRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type gsap from 'gsap';
import { runCameraTransition } from '@/lib/motion/gsapUtils';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { useSpatialStore } from '../hooks/useSpatialStore';
import type { CameraPresetConfig, CameraPresetId } from '../types/spatial.types';

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPresetConfig> = {
  OVERVIEW: {
    id: 'OVERVIEW',
    label: 'Overview',
    shortcut: '1',
    position: { x: 0, y: 24, z: 36 },
    target: { x: 0, y: 1.5, z: 0 },
    description: 'Full organizational horizon framing all spatial sectors and hubs.',
  },
  TACTICAL_ISO: {
    id: 'TACTICAL_ISO',
    label: 'Tactical Iso',
    shortcut: '2',
    position: { x: 26, y: 20, z: 26 },
    target: { x: 0, y: 1, z: 0 },
    description: '45-degree enterprise isometric perspective for cluster density analysis.',
  },
  ORBITAL_CLOSE: {
    id: 'ORBITAL_CLOSE',
    label: 'Orbital Close',
    shortcut: '3',
    position: { x: 14, y: 9.5, z: 16 },
    target: { x: 2, y: 1.4, z: 1 },
    description: 'Low-altitude tactical angle highlighting capacity rings and beacons.',
  },
  TOP_GRID: {
    id: 'TOP_GRID',
    label: 'Top-Down',
    shortcut: '4',
    position: { x: 0.01, y: 46, z: 6 },
    target: { x: 0, y: 0, z: 0 },
    description: 'Near-orthographic spatial sector blueprint alignment.',
  },
};

export function SpatialCameraRig() {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const activeTweenRef = useRef<gsap.core.Timeline | null>(null);
  const { camera, gl } = useThree();
  const cameraIntent = useSpatialStore((s) => s.cameraIntent);
  const reducedMotion = useReducedMotionPreference();

  // Interrupt automated camera flight immediately on human OrbitControls interaction
  useEffect(() => {
    const domEl = gl.domElement;
    const stopFlight = () => {
      if (activeTweenRef.current) {
        activeTweenRef.current.kill();
        activeTweenRef.current = null;
      }
    };
    domEl.addEventListener('pointerdown', stopFlight, { passive: true });
    domEl.addEventListener('wheel', stopFlight, { passive: true });
    return () => {
      domEl.removeEventListener('pointerdown', stopFlight);
      domEl.removeEventListener('wheel', stopFlight);
      stopFlight();
    };
  }, [gl]);

  // Execute GSAP camera transitions whenever cameraIntent updates
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (activeTweenRef.current) {
      activeTweenRef.current.kill();
      activeTweenRef.current = null;
    }

    let destinationPos = CAMERA_PRESETS.OVERVIEW.position;
    let destinationTarget = CAMERA_PRESETS.OVERVIEW.target;

    if (cameraIntent.kind === 'PRESET' && cameraIntent.presetId) {
      const preset = CAMERA_PRESETS[cameraIntent.presetId];
      destinationPos = preset.position;
      destinationTarget = preset.target;
    } else if (cameraIntent.kind === 'FOCUS_POINT' && cameraIntent.position && cameraIntent.target) {
      destinationPos = cameraIntent.position;
      destinationTarget = cameraIntent.target;
    }

    activeTweenRef.current = runCameraTransition(
      camera.position,
      controls.target,
      destinationPos,
      destinationTarget,
      {
        duration: cameraIntent.nonce === 0 ? 0 : 0.78,
        reducedMotion,
        onUpdate: () => {
          controls.update();
        },
        onComplete: () => {
          activeTweenRef.current = null;
        },
      },
    );
  }, [camera, cameraIntent, reducedMotion]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!reducedMotion}
      dampingFactor={0.075}
      rotateSpeed={0.68}
      zoomSpeed={0.85}
      panSpeed={0.75}
      minDistance={6}
      maxDistance={88}
      minPolarAngle={0.14}
      maxPolarAngle={Math.PI / 2.12}
    />
  );
}
