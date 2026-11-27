import { useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';

interface DepartmentClusterProps {
  id: string;
  name: string;
  code: string;
  accentColor: string;
  center: [number, number, number];
  radius: number;
  employeeCount: number;
  avgWorkloadPct: number;
  selected?: boolean;
  dimmed?: boolean;
  showLabel?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
}

/**
 * Architectural elevated dark titanium department deck with chamfered brushed aluminum rim,
 * recessed emissive perimeter track, and smoked glass architectural perimeter fins.
 */
export function DepartmentCluster({
  name,
  accentColor,
  center,
  radius,
  employeeCount,
  avgWorkloadPct,
  selected = false,
  dimmed = false,
  showLabel = true,
  onClick,
  onDoubleClick,
}: DepartmentClusterProps) {
  const glassFins = useMemo(() => {
    return Array.from({ length: 3 }, (_, i) => {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      return {
        angle: a,
        x: Math.cos(a) * (radius - 0.18),
        z: Math.sin(a) * (radius - 0.18),
      };
    });
  }, [radius]);

  return (
    <group
      position={center}
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
      onDoubleClick={(e) => {
        if (!onDoubleClick) return;
        e.stopPropagation();
        onDoubleClick();
      }}
    >
      {/* Elevated Dark Titanium Architectural Deck */}
      <mesh position={[0, -0.09, 0]} receiveShadow>
        <cylinderGeometry args={[radius, radius + 0.22, 0.18, 48]} />
        <meshPhysicalMaterial
          color="#0D1525"
          metalness={0.82}
          roughness={0.32}
          clearcoat={0.28}
          envMapIntensity={1.25}
          transparent={dimmed}
          opacity={dimmed ? 0.22 : 1}
        />
      </mesh>

      {/* Chamfered Brushed Aluminum Perimeter Bezel */}
      <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius + 0.04, 0.055, 12, 56]} />
        <meshPhysicalMaterial
          color="#9FB1C8"
          metalness={0.94}
          roughness={0.22}
          clearcoat={0.3}
          envMapIntensity={1.5}
          transparent={dimmed}
          opacity={dimmed ? 0.16 : 0.92}
        />
      </mesh>

      {/* Recessed Emissive Accent Perimeter Groove */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius - 0.18, radius - 0.05, 56]} />
        <meshBasicMaterial
          color={accentColor}
          transparent
          opacity={dimmed ? 0.1 : selected ? 0.98 : 0.62}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* 3 Smoked Glass Architectural Edge Fins */}
      {!dimmed &&
        glassFins.map((f, idx) => (
          <mesh key={idx} position={[f.x, 0.42, f.z]} rotation={[0, -f.angle, 0]}>
            <boxGeometry args={[0.05, 0.78, Math.min(1.6, radius * 0.34)]} />
            <meshPhysicalMaterial
              color="#0C1B33"
              metalness={0.12}
              roughness={0.08}
              clearcoat={1}
              envMapIntensity={1.8}
              transparent
              opacity={0.42}
            />
          </mesh>
        ))}

      {/* Crisp Minimalist Floating Department Telemetry Pill */}
      {showLabel && !dimmed && (
        <Html
          position={[0, 0.48, -radius - 0.85]}
          center
          distanceFactor={38}
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="glass-panel whitespace-nowrap rounded-lg px-2.5 py-1 text-[10px] font-medium text-[#F4F7FC] shadow-xl">
            <span
              className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle"
              style={{ backgroundColor: accentColor, boxShadow: `0 0 8px ${accentColor}` }}
            />
            <span className="font-semibold tracking-tight">{name}</span>
            <span className="font-mono-tech ml-2 text-[#94A3B8]">
              {employeeCount}p • {avgWorkloadPct}%
            </span>
          </div>
        </Html>
      )}
    </group>
  );
}
