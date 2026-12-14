import { useEffect, useRef, type ComponentRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import gsap from 'gsap';
import { useDigitalTwinStore } from '../stores/digitalTwinStore';
import type {
  CameraPresetId,
  DigitalTwinBuildingModel,
  FloorFilter,
} from '../types/digitalTwin.types';
import { EXPLODE_GAP, FLOOR_HEIGHT } from '../types/digitalTwin.types';

export const DIGITAL_TWIN_CAMERA_PRESETS: Record<
  Exclude<CameraPresetId, 'FREE'>,
  { readonly pos: readonly [number, number, number]; readonly target: readonly [number, number, number] }
> = {
  ISOMETRIC: { pos: [21.5, 17.5, 22.0], target: [0.0, 3.2, 0.2] },
  TOP: { pos: [0.1, 35.5, 3.8], target: [0.0, 2.5, -0.5] },
  SIDE: { pos: [0.6, 6.4, 29.5], target: [0.0, 3.6, 0.0] },
  FRONT: { pos: [-22.5, 11.0, 17.5], target: [0.0, 3.4, 0.0] },
};

interface DigitalTwinCameraRigProps {
  readonly model: DigitalTwinBuildingModel;
  readonly activeFloor: FloorFilter;
  readonly floorGroupRefs: React.MutableRefObject<(THREE.Group | null)[]>;
  readonly avatarWorldPosRef: React.MutableRefObject<Map<string, THREE.Vector3>>;
  readonly reducedMotion: boolean;
}

export function DigitalTwinCameraRig({
  model,
  activeFloor,
  floorGroupRefs,
  avatarWorldPosRef,
  reducedMotion,
}: DigitalTwinCameraRigProps) {
  const { camera } = useThree();
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  const cameraPreset = useDigitalTwinStore((s) => s.cameraPreset);
  const cameraRequestNonce = useDigitalTwinStore((s) => s.cameraRequestNonce);
  const focusRequest = useDigitalTwinStore((s) => s.focusRequest);
  const autoOrbit = useDigitalTwinStore((s) => s.autoOrbit);
  const explodeFactor = useDigitalTwinStore((s) => s.explodeFactor);
  const setAutoOrbit = useDigitalTwinStore((s) => s.setAutoOrbit);
  const setCameraPresetSilent = useDigitalTwinStore((s) => s.setCameraPresetSilent);
  const markInteracted = useDigitalTwinStore((s) => s.markInteracted);

  const animateTo = (
    endPos: readonly [number, number, number],
    endTarget: readonly [number, number, number],
    durationSec = 0.85,
  ) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    tweenRef.current?.kill();

    if (reducedMotion) {
      camera.position.set(endPos[0], endPos[1], endPos[2]);
      ctrl.target.set(endTarget[0], endTarget[1], endTarget[2]);
      ctrl.update();
      return;
    }

    const proxy = {
      px: camera.position.x,
      py: camera.position.y,
      pz: camera.position.z,
      tx: ctrl.target.x,
      ty: ctrl.target.y,
      tz: ctrl.target.z,
    };

    tweenRef.current = gsap.to(proxy, {
      px: endPos[0],
      py: endPos[1],
      pz: endPos[2],
      tx: endTarget[0],
      ty: endTarget[1],
      tz: endTarget[2],
      duration: durationSec,
      ease: 'power3.out',
      onUpdate: () => {
        camera.position.set(proxy.px, proxy.py, proxy.pz);
        ctrl.target.set(proxy.tx, proxy.ty, proxy.tz);
        ctrl.update();
      },
      onComplete: () => {
        tweenRef.current = null;
      },
    });
  };

  // Camera Preset requests
  useEffect(() => {
    if (cameraRequestNonce === 0) return;
    if (cameraPreset === 'FREE') {
      tweenRef.current?.kill();
      tweenRef.current = null;
      return;
    }
    const preset = DIGITAL_TWIN_CAMERA_PRESETS[cameraPreset];
    if (!preset) return;
    const explodeLift = explodeFactor * EXPLODE_GAP * 0.7;
    animateTo(
      [preset.pos[0], preset.pos[1] + explodeLift, preset.pos[2]],
      [preset.target[0], preset.target[1] + explodeLift * 0.65, preset.target[2]],
      0.85,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraRequestNonce]);

  // Smooth framing when isolating a single floor
  const prevFloorRef = useRef<FloorFilter>('ALL');
  useEffect(() => {
    if (prevFloorRef.current === activeFloor) return;
    prevFloorRef.current = activeFloor;

    const ctrl = controlsRef.current;
    if (!ctrl) return;

    if (activeFloor === 'ALL') {
      const preset = DIGITAL_TWIN_CAMERA_PRESETS.ISOMETRIC;
      const lift = explodeFactor * EXPLODE_GAP * 0.7;
      animateTo(
        [preset.pos[0], preset.pos[1] + lift, preset.pos[2]],
        [preset.target[0], preset.target[1] + lift * 0.65, preset.target[2]],
        0.75,
      );
      return;
    }

    const floorY =
      floorGroupRefs.current[activeFloor]?.position.y ??
      activeFloor * (FLOOR_HEIGHT + explodeFactor * EXPLODE_GAP);

    animateTo([18.5, floorY + 13.5, 18.8], [0, floorY + 0.9, 0.2], 0.78);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFloor]);

  // Focus Selected Employee or Zone
  useEffect(() => {
    if (!focusRequest) return;
    const { target } = focusRequest;
    let wx = 0;
    let wy = 1.2;
    let wz = 0;

    if (target.type === 'EMPLOYEE') {
      const av = model.avatarById.get(target.id);
      if (!av) return;
      const liveWorld = avatarWorldPosRef.current.get(av.id);
      if (liveWorld) {
        wx = liveWorld.x;
        wy = liveWorld.y + 0.9;
        wz = liveWorld.z;
      } else {
        const fy = floorGroupRefs.current[av.floor]?.position.y ?? av.floor * FLOOR_HEIGHT;
        wx = av.x;
        wy = fy + 0.9;
        wz = av.z;
      }
      animateTo([wx + 8.8, wy + 6.8, wz + 9.4], [wx, wy, wz], 0.82);
    } else {
      const zn = model.zoneById.get(target.id);
      if (!zn) return;
      const fy = floorGroupRefs.current[zn.floor]?.position.y ?? zn.floor * FLOOR_HEIGHT;
      wx = zn.x;
      wy = fy + 0.8;
      wz = zn.z;
      animateTo([wx + 10.2, wy + 8.2, wz + 11.0], [wx, wy, wz], 0.82);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.nonce]);

  useEffect(() => {
    return () => {
      tweenRef.current?.kill();
    };
  }, []);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[0.0, 3.2, 0.2]}
      enableDamping
      dampingFactor={0.068}
      minDistance={9.5}
      maxDistance={58}
      maxPolarAngle={Math.PI / 2 - 0.04}
      autoRotate={autoOrbit && !reducedMotion}
      autoRotateSpeed={0.65}
      onStart={() => {
        // Yield authority cleanly to manual user drag/zoom without conflict
        if (tweenRef.current) {
          tweenRef.current.kill();
          tweenRef.current = null;
        }
        if (autoOrbit) {
          setAutoOrbit(false);
        }
        if (cameraPreset !== 'FREE') {
          setCameraPresetSilent('FREE');
        }
        markInteracted();
      }}
    />
  );
}
