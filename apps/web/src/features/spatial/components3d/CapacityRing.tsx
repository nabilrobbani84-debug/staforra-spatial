import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface CapacityRingProps {
  utilizationPct: number;
  colorHex: string;
  radius?: number;
  selected?: boolean;
  hovered?: boolean;
  reducedMotion?: boolean;
  position?: [number, number, number];
}

/**
 * Beveled dark-titanium housing ring + dynamic emissive capacity fill arc
 * driven directly by live employee utilization percentage.
 */
export function CapacityRing({
  utilizationPct,
  colorHex,
  radius = 0.62,
  selected = false,
  hovered = false,
  reducedMotion = false,
  position = [0, 0.04, 0],
}: CapacityRingProps) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const clampedFraction = Math.min(1, Math.max(0.05, utilizationPct / 100));
  const arcAngle = clampedFraction * Math.PI * 2;
  const isOverloaded = utilizationPct > 100;

  const arcGeo = useMemo(
    () => new THREE.RingGeometry(radius - 0.11, radius - 0.025, 48, 1, 0, arcAngle),
    [radius, arcAngle],
  );

  useFrame((state) => {
    if (reducedMotion || !pulseRef.current) return;
    if (isOverloaded || selected || hovered) {
      const t = state.clock.elapsedTime;
      const freq = isOverloaded ? 3.8 : 2.2;
      const scale = 1 + Math.sin(t * freq) * 0.045;
      pulseRef.current.scale.set(scale, scale, 1);
    } else {
      pulseRef.current.scale.set(1, 1, 1);
    }
  });

  return (
    <group position={position} name="capacity-ring">
      {/* Dark Titanium Architectural Housing Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius, 0.028, 12, 48]} />
        <meshPhysicalMaterial
          color="#101B2E"
          metalness={0.88}
          roughness={0.26}
          clearcoat={0.4}
          envMapIntensity={1.4}
        />
      </mesh>

      {/* Recessed Track */}
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius - 0.11, radius - 0.025, 48]} />
        <meshBasicMaterial color="#18263E" transparent opacity={0.55} side={THREE.DoubleSide} />
      </mesh>

      {/* Dynamic Emissive Capacity Progress Arc */}
      <mesh
        ref={pulseRef}
        position={[0, 0.016, 0]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        geometry={arcGeo}
      >
        <meshBasicMaterial
          color={colorHex}
          transparent
          opacity={selected ? 1 : hovered ? 0.94 : 0.85}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
