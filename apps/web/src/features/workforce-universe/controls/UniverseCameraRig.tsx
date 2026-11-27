import { useEffect, useRef, type ComponentRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type gsap from 'gsap';
import { runCameraTransition } from '@/lib/motion/gsapUtils';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { useWorkforceStore } from '@/stores/workforceStore';
import { computeCameraPoseForLevel, type WorkforceUniverseLayout } from '../utils/universeLayout';

interface UniverseCameraRigProps {
  layout: WorkforceUniverseLayout;
}

const MAX_PAN_RADIUS = 46;

export function UniverseCameraRig({ layout }: UniverseCameraRigProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const activeTweenRef = useRef<gsap.core.Timeline | null>(null);
  const { camera, gl } = useThree();
  const cameraCommand = useWorkforceStore((s) => s.cameraCommand);
  const reducedMotion = useReducedMotionPreference();

  // Interrupt automated flights immediately when user takes control
  useEffect(() => {
    const domEl = gl.domElement;
    const cancelFlight = () => {
      if (activeTweenRef.current) {
        activeTweenRef.current.kill();
        activeTweenRef.current = null;
      }
    };
    domEl.addEventListener('pointerdown', cancelFlight, { passive: true });
    domEl.addEventListener('wheel', cancelFlight, { passive: true });
    return () => {
      domEl.removeEventListener('pointerdown', cancelFlight);
      domEl.removeEventListener('wheel', cancelFlight);
      cancelFlight();
    };
  }, [gl]);

  // Execute smooth hierarchical GSAP camera transitions (Org -> Dept -> Team -> Employee)
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (activeTweenRef.current) {
      activeTweenRef.current.kill();
      activeTweenRef.current = null;
    }

    const pose = computeCameraPoseForLevel(cameraCommand.level, cameraCommand.entityId, layout);

    activeTweenRef.current = runCameraTransition(
      camera.position,
      controls.target,
      pose.position,
      pose.target,
      {
        duration: cameraCommand.nonce === 0 ? 0 : 0.82,
        ease: 'power3.inOut',
        reducedMotion,
        onUpdate: () => {
          controls.update();
        },
        onComplete: () => {
          activeTweenRef.current = null;
        },
      },
    );
  }, [camera, cameraCommand, layout, reducedMotion]);

  // Prevent disorienting off-world panning by softly clamping OrbitControls target inside org bounds
  useFrame(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const t = controls.target;
    const distXZ = Math.hypot(t.x, t.z);
    if (distXZ > MAX_PAN_RADIUS) {
      const scale = MAX_PAN_RADIUS / distXZ;
      t.x *= scale;
      t.z *= scale;
    }
    if (t.y < 0) t.y = 0;
    if (t.y > 16) t.y = 16;
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!reducedMotion}
      dampingFactor={0.075}
      rotateSpeed={0.65}
      zoomSpeed={0.82}
      panSpeed={0.72}
      minDistance={5.5}
      maxDistance={98}
      minPolarAngle={0.16}
      maxPolarAngle={Math.PI / 2.12}
    />
  );
}
