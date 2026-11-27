import { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';

interface HolographicPanelProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  title: string;
  metric: string;
  subtitle?: string;
  accentColor?: string;
  reducedMotion?: boolean;
  onClick?: () => void;
}

/**
 * Floating translucent smoked-glass holographic display framed by brushed aluminum rails.
 */
export function HolographicPanel({
  position,
  rotation = [0, 0, 0],
  title,
  metric,
  subtitle,
  accentColor = '#4ADFFF',
  reducedMotion = false,
  onClick,
}: HolographicPanelProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current) return;
    groupRef.current.position.y =
      position[1] + Math.sin(state.clock.elapsedTime * 1.3 + position[0]) * 0.14;
  });

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
    >
      {/* Smoked Holographic Glass Pane */}
      <mesh>
        <boxGeometry args={[2.3, 1.25, 0.035]} />
        <meshPhysicalMaterial
          color="#0B1930"
          emissive={accentColor}
          emissiveIntensity={0.16}
          metalness={0.12}
          roughness={0.08}
          clearcoat={1.0}
          transparent
          opacity={0.46}
        />
      </mesh>

      {/* Brushed Aluminum Top & Bottom Architectural Rails */}
      <mesh position={[0, 0.65, 0]}>
        <boxGeometry args={[2.42, 0.055, 0.075]} />
        <meshPhysicalMaterial color="#B8C7DB" metalness={0.94} roughness={0.2} envMapIntensity={1.6} />
      </mesh>
      <mesh position={[0, -0.65, 0]}>
        <boxGeometry args={[2.42, 0.055, 0.075]} />
        <meshPhysicalMaterial color="#B8C7DB" metalness={0.94} roughness={0.2} envMapIntensity={1.6} />
      </mesh>

      {/* Thin Emissive Top Edge Strip */}
      <mesh position={[0, 0.68, 0.03]}>
        <boxGeometry args={[1.4, 0.018, 0.02]} />
        <meshBasicMaterial color={accentColor} toneMapped={false} />
      </mesh>

      <Html
        position={[0, 0, 0.05]}
        transform
        distanceFactor={8.5}
        style={{ pointerEvents: 'none' }}
      >
        <div className="w-44 rounded-lg px-2.5 py-2 text-left select-none">
          <p className="font-mono-tech text-[9px] uppercase tracking-[0.12em] text-[#94A3B8]">
            {title}
          </p>
          <p className="mt-0.5 font-mono-tech text-lg font-bold" style={{ color: accentColor }}>
            {metric}
          </p>
          {subtitle && <p className="text-[9px] text-[#CBD5E8]">{subtitle}</p>}
        </div>
      </Html>
    </group>
  );
}
