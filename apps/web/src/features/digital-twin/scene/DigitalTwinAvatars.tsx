import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useDigitalTwinStore } from '../stores/digitalTwinStore';
import type { FloorIndex, SpatialAvatarNode } from '../types/digitalTwin.types';

interface AvatarAnimRig {
  root: THREE.Group | null;
  body: THREE.Group | null;
  leftArm: THREE.Mesh | null;
  rightArm: THREE.Mesh | null;
  leftLeg: THREE.Mesh | null;
  rightLeg: THREE.Mesh | null;
  pulseRing: THREE.Mesh | null;
  pulseMat: THREE.MeshBasicMaterial | null;
  walkSegment: number;
  walkProgress: number;
}

interface DigitalTwinAvatarsProps {
  readonly floor: FloorIndex;
  readonly avatars: readonly SpatialAvatarNode[];
  readonly visible: boolean;
  readonly reducedMotion: boolean;
  readonly avatarWorldPosRef: React.MutableRefObject<Map<string, THREE.Vector3>>;
}

export function DigitalTwinAvatars({
  floor,
  avatars,
  visible,
  reducedMotion,
  avatarWorldPosRef,
}: DigitalTwinAvatarsProps) {
  const isPlaying = useDigitalTwinStore((s) => s.isPlaying);
  const selected = useDigitalTwinStore((s) => s.selected);
  const hovered = useDigitalTwinStore((s) => s.hovered);
  const selectEntity = useDigitalTwinStore((s) => s.selectEntity);
  const setHovered = useDigitalTwinStore((s) => s.setHovered);

  const floorAvatars = useMemo(
    () => avatars.filter((a) => a.floor === floor),
    [avatars, floor],
  );

  const rigsRef = useRef<Map<string, AvatarAnimRig>>(new Map());
  const simElapsedRef = useRef(0);
  const tempWorldPos = useMemo(() => new THREE.Vector3(), []);

  // Shared geometries across all avatars on this floor (disposed on unmount)
  const sharedGeos = useMemo(() => {
    return {
      head: new THREE.SphereGeometry(0.19, 16, 16),
      torso: new THREE.CylinderGeometry(0.24, 0.17, 0.64, 14),
      shoulders: new THREE.SphereGeometry(0.24, 14, 10),
      arm: new THREE.CapsuleGeometry(0.065, 0.44, 6, 10),
      leg: new THREE.CapsuleGeometry(0.075, 0.56, 6, 10),
      innerRing: new THREE.RingGeometry(0.32, 0.42, 32),
      pulseRing: new THREE.RingGeometry(0.45, 0.54, 32),
      hitbox: new THREE.CylinderGeometry(0.55, 0.55, 2.0, 12),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(sharedGeos).forEach((g) => g.dispose());
    };
  }, [sharedGeos]);

  // Synchronize rig map entries
  useEffect(() => {
    const map = rigsRef.current;
    const validIds = new Set(floorAvatars.map((a) => a.id));
    for (const key of map.keys()) {
      if (!validIds.has(key)) map.delete(key);
    }
    floorAvatars.forEach((av) => {
      if (!map.has(av.id)) {
        map.set(av.id, {
          root: null,
          body: null,
          leftArm: null,
          rightArm: null,
          leftLeg: null,
          rightLeg: null,
          pulseRing: null,
          pulseMat: null,
          walkSegment: 0,
          walkProgress: (av.phase * 0.37) % 1,
        });
      }
    });
  }, [floorAvatars]);

  useFrame((_, delta) => {
    if (!visible) return;
    const dt = Math.min(delta, 0.05);
    if (isPlaying && !reducedMotion) {
      simElapsedRef.current += dt;
    }
    const elapsed = simElapsedRef.current;

    for (const av of floorAvatars) {
      const rig = rigsRef.current.get(av.id);
      if (!rig || !rig.root || !rig.body) continue;

      // Pulsing holographic anchor ring
      if (rig.pulseRing && rig.pulseMat) {
        if (reducedMotion) {
          rig.pulseRing.scale.set(1.1, 1.1, 1);
          rig.pulseMat.opacity = 0.42;
        } else {
          const pulsePhase = (elapsed * 0.92 + av.phase) % 1;
          const ringScale = 0.88 + pulsePhase * 0.85;
          rig.pulseRing.scale.set(ringScale, ringScale, 1);
          rig.pulseMat.opacity = (1 - pulsePhase) * 0.65;
        }
      }

      // Smooth walking along floor-synced corridor waypoints
      if (av.waypoints && av.waypoints.length >= 2 && isPlaying && !reducedMotion) {
        const curPt = av.waypoints[rig.walkSegment]!;
        const nxtIdx = (rig.walkSegment + 1) % av.waypoints.length;
        const nxtPt = av.waypoints[nxtIdx]!;
        const dx = nxtPt.x - curPt.x;
        const dz = nxtPt.z - curPt.z;
        const dist = Math.hypot(dx, dz) || 1;
        rig.walkProgress += (av.walkSpeed * dt) / dist;

        if (rig.walkProgress >= 1) {
          rig.walkProgress = 0;
          rig.walkSegment = nxtIdx;
        }

        const px = curPt.x + dx * rig.walkProgress;
        const pz = curPt.z + dz * rig.walkProgress;
        rig.root.position.set(px, 0, pz);

        const targetRot = Math.atan2(dx, dz);
        let diff = targetRot - rig.body.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rig.body.rotation.y += diff * Math.min(1, dt * 8);

        const stride = Math.sin(elapsed * 7.0 + av.phase);
        if (rig.leftLeg) rig.leftLeg.rotation.x = stride * 0.4;
        if (rig.rightLeg) rig.rightLeg.rotation.x = -stride * 0.4;
        if (rig.leftArm) rig.leftArm.rotation.x = -stride * 0.32;
        if (rig.rightArm) rig.rightArm.rotation.x = stride * 0.32;
        rig.body.position.y = Math.abs(stride) * 0.04;
      } else {
        // Stationary breathing presence
        rig.body.position.y = reducedMotion ? 0 : Math.sin(elapsed * 2.1 + av.phase) * 0.022;
        if (rig.leftLeg) rig.leftLeg.rotation.x *= 0.88;
        if (rig.rightLeg) rig.rightLeg.rotation.x *= 0.88;
        if (rig.leftArm) rig.leftArm.rotation.x *= 0.88;
        if (rig.rightArm) rig.rightArm.rotation.x *= 0.88;
      }

      // Publish live world coordinate for Selection Beacon & Focus Camera
      rig.root.getWorldPosition(tempWorldPos);
      const stored = avatarWorldPosRef.current.get(av.id);
      if (stored) {
        stored.copy(tempWorldPos);
      } else {
        avatarWorldPosRef.current.set(av.id, tempWorldPos.clone());
      }
    }
  });

  if (!visible) return null;

  return (
    <group>
      {floorAvatars.map((av) => {
        const isSelected = selected?.type === 'EMPLOYEE' && selected.id === av.id;
        const isHovered = hovered?.type === 'EMPLOYEE' && hovered.id === av.id;
        const emissiveIntensity = isSelected ? 0.85 : isHovered ? 0.68 : av.status === 'ALERT' ? 0.55 : 0.4;
        const bodyScale = isSelected ? 1.07 : isHovered ? 1.04 : 1.0;

        const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setHovered({ type: 'EMPLOYEE', id: av.id });
          document.body.style.cursor = 'pointer';
        };
        const handlePointerOut = (e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setHovered(null);
          document.body.style.cursor = 'auto';
        };
        const handleClick = (e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta > 6) return; // Ignore orbit drag releases
          selectEntity({ type: 'EMPLOYEE', id: av.id }, false);
        };

        return (
          <group
            key={av.id}
            position={[av.x, 0, av.z]}
            ref={(el) => {
              const r = rigsRef.current.get(av.id);
              if (r) r.root = el;
            }}
          >
            <group
              scale={bodyScale}
              rotation={[0, av.facingY, 0]}
              ref={(el) => {
                const r = rigsRef.current.get(av.id);
                if (r) r.body = el;
              }}
            >
              {/* Head */}
              <mesh position={[0, 1.66, 0]} geometry={sharedGeos.head} castShadow>
                <meshStandardMaterial
                  color={av.colorHex}
                  emissive={av.colorHex}
                  emissiveIntensity={emissiveIntensity}
                  roughness={0.24}
                  metalness={0.16}
                />
              </mesh>
              {/* Torso */}
              <mesh position={[0, 1.14, 0]} geometry={sharedGeos.torso} castShadow>
                <meshStandardMaterial
                  color={av.colorHex}
                  emissive={av.colorHex}
                  emissiveIntensity={emissiveIntensity}
                  roughness={0.26}
                  metalness={0.16}
                />
              </mesh>
              {/* Rounded Shoulders */}
              <mesh
                position={[0, 1.42, 0]}
                scale={[1.08, 0.45, 0.72]}
                geometry={sharedGeos.shoulders}
              >
                <meshStandardMaterial
                  color={av.colorHex}
                  emissive={av.colorHex}
                  emissiveIntensity={emissiveIntensity}
                  roughness={0.25}
                  metalness={0.15}
                />
              </mesh>
              {/* Arms */}
              <mesh
                position={[-0.29, 1.12, 0]}
                geometry={sharedGeos.arm}
                castShadow
                ref={(el) => {
                  const r = rigsRef.current.get(av.id);
                  if (r) r.leftArm = el;
                }}
              >
                <meshStandardMaterial
                  color={av.colorHex}
                  emissive={av.colorHex}
                  emissiveIntensity={emissiveIntensity}
                  roughness={0.26}
                  metalness={0.14}
                />
              </mesh>
              <mesh
                position={[0.29, 1.12, 0]}
                geometry={sharedGeos.arm}
                castShadow
                ref={(el) => {
                  const r = rigsRef.current.get(av.id);
                  if (r) r.rightArm = el;
                }}
              >
                <meshStandardMaterial
                  color={av.colorHex}
                  emissive={av.colorHex}
                  emissiveIntensity={emissiveIntensity}
                  roughness={0.26}
                  metalness={0.14}
                />
              </mesh>
              {/* Legs */}
              <mesh
                position={[-0.11, 0.42, 0]}
                geometry={sharedGeos.leg}
                castShadow
                ref={(el) => {
                  const r = rigsRef.current.get(av.id);
                  if (r) r.leftLeg = el;
                }}
              >
                <meshStandardMaterial
                  color={av.colorHex}
                  emissive={av.colorHex}
                  emissiveIntensity={emissiveIntensity * 0.85}
                  roughness={0.3}
                  metalness={0.15}
                />
              </mesh>
              <mesh
                position={[0.11, 0.42, 0]}
                geometry={sharedGeos.leg}
                castShadow
                ref={(el) => {
                  const r = rigsRef.current.get(av.id);
                  if (r) r.rightLeg = el;
                }}
              >
                <meshStandardMaterial
                  color={av.colorHex}
                  emissive={av.colorHex}
                  emissiveIntensity={emissiveIntensity * 0.85}
                  roughness={0.3}
                  metalness={0.15}
                />
              </mesh>
            </group>

            {/* Holographic Floor Anchor Ring */}
            <mesh
              position={[0, 0.032, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={sharedGeos.innerRing}
            >
              <meshBasicMaterial
                color={av.ringColorHex}
                transparent
                opacity={isSelected || isHovered ? 0.95 : 0.72}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Pulsing Outer Ring */}
            <mesh
              position={[0, 0.036, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              geometry={sharedGeos.pulseRing}
              ref={(el) => {
                const r = rigsRef.current.get(av.id);
                if (r) r.pulseRing = el;
              }}
            >
              <meshBasicMaterial
                color={av.ringColorHex}
                transparent
                opacity={0.55}
                side={THREE.DoubleSide}
                ref={(mat) => {
                  const r = rigsRef.current.get(av.id);
                  if (r) r.pulseMat = mat;
                }}
              />
            </mesh>

            {/* Generous Invisible Raycast Hitbox */}
            <mesh
              position={[0, 1.0, 0]}
              geometry={sharedGeos.hitbox}
              onPointerOver={handlePointerOver}
              onPointerOut={handlePointerOut}
              onClick={handleClick}
            >
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
