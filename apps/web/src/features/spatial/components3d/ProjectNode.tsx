import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CanvasBadgeSprite } from './CanvasBadgeSprite';

interface ProjectNodeProps {
  code: string;
  name: string;
  accentColor: string;
  position: [number, number, number];
  allocatedEmployeeCount: number;
  readinessPct?: number;
  selected?: boolean;
  showLabel?: boolean;
  reducedMotion?: boolean;
  onClick?: () => void;
}

/**
 * Floating architectural Project Node with emissive faceted core encased in
 * dual counter-rotating brushed aluminum gimbal rings.
 */
export function ProjectNode({
  code,
  accentColor,
  position,
  allocatedEmployeeCount,
  selected = false,
  showLabel = true,
  reducedMotion = false,
  onClick,
}: ProjectNodeProps) {
  const coreRef = useRef<THREE.Mesh>(null);
  const gimbalARef = useRef<THREE.Mesh>(null);
  const gimbalBRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    if (coreRef.current) {
      coreRef.current.rotation.y = t * 0.45;
      coreRef.current.position.y = Math.sin(t * 1.4 + position[0]) * 0.12;
    }
    if (gimbalARef.current) gimbalARef.current.rotation.z = t * 0.38;
    if (gimbalBRef.current) gimbalBRef.current.rotation.x = -t * 0.32;
  });

  return (
    <group
      position={position}
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
    >
      {/* Faceted Emissive Core */}
      <mesh ref={coreRef}>
        <octahedronGeometry args={[selected ? 0.98 : 0.74, 0]} />
        <meshPhysicalMaterial
          color={accentColor}
          emissive={accentColor}
          emissiveIntensity={selected ? 1.45 : 0.85}
          metalness={0.76}
          roughness={0.14}
          clearcoat={0.75}
          toneMapped={false}
        />
      </mesh>

      {/* Primary Brushed Aluminum Gimbal Ring */}
      <mesh ref={gimbalARef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.18, 0.032, 12, 48]} />
        <meshPhysicalMaterial
          color="#C2D0E2"
          metalness={0.95}
          roughness={0.18}
          envMapIntensity={1.6}
        />
      </mesh>

      {/* Tilted Secondary Accent Gimbal Ring */}
      <mesh ref={gimbalBRef} rotation={[Math.PI / 3, Math.PI / 5, 0]}>
        <torusGeometry args={[1.34, 0.022, 10, 48]} />
        <meshBasicMaterial
          color={accentColor}
          transparent
          opacity={selected ? 0.96 : 0.5}
          toneMapped={false}
        />
      </mesh>

      {showLabel && (
        <CanvasBadgeSprite
          position={[0, 1.65, 0]}
          label={code}
          subLabel={`${allocatedEmployeeCount} assigned`}
          accentColor={accentColor}
          scale={[2.6, 0.65, 1]}
        />
      )}
    </group>
  );
}
