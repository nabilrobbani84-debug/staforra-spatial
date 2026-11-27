import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type { LayoutDepartmentNode } from '../utils/universeLayout';
import { useWorkforceStore } from '@/stores/workforceStore';

interface CentralOrgHubProps {
  departments: readonly LayoutDepartmentNode[];
  reducedMotion: boolean;
}

export function CentralOrgHub({ departments, reducedMotion }: CentralOrgHubProps) {
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const crystalRef = useRef<THREE.Mesh>(null);

  const selection = useWorkforceStore((s) => s.selection);
  const isolatedDepartmentId = useWorkforceStore((s) => s.filters.isolatedDepartmentId);
  const returnToOrgOverview = useWorkforceStore((s) => s.returnToOrgOverview);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);

  // Radial telemetry conduit spokes linking Central Organizational Hub to every Department Zone
  const conduitGeometry = useMemo(() => {
    const positions = new Float32Array(departments.length * 2 * 3);
    const colors = new Float32Array(departments.length * 2 * 3);
    const hubCol = new THREE.Color('#7867FF');
    const deptCol = new THREE.Color();

    departments.forEach((dept, idx) => {
      const base = idx * 6;
      const dist = Math.hypot(dept.center.x, dept.center.z) || 1;
      const nx = dept.center.x / dist;
      const nz = dept.center.z / dist;

      // Start at hub edge, terminate neatly at department zone edge
      const startX = nx * 4.25;
      const startZ = nz * 4.25;
      const endX = dept.center.x - nx * dept.radius;
      const endZ = dept.center.z - nz * dept.radius;

      positions[base] = startX;
      positions[base + 1] = 0.08;
      positions[base + 2] = startZ;
      positions[base + 3] = endX;
      positions[base + 4] = 0.08;
      positions[base + 5] = endZ;

      deptCol.set(dept.department.accentColor);
      if (isolatedDepartmentId && isolatedDepartmentId !== dept.department.id) {
        deptCol.multiplyScalar(0.22);
      }

      colors[base] = hubCol.r;
      colors[base + 1] = hubCol.g;
      colors[base + 2] = hubCol.b;
      colors[base + 3] = deptCol.r;
      colors[base + 4] = deptCol.g;
      colors[base + 5] = deptCol.b;
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [departments, isolatedDepartmentId]);

  useEffect(() => {
    return () => {
      conduitGeometry.dispose();
    };
  }, [conduitGeometry]);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    if (outerRingRef.current) outerRingRef.current.rotation.z = t * 0.16;
    if (innerRingRef.current) innerRingRef.current.rotation.z = -t * 0.28;
    if (crystalRef.current) {
      crystalRef.current.rotation.y = t * 0.35;
      crystalRef.current.position.y = 3.1 + Math.sin(t * 1.4) * 0.18;
    }
  });

  const isSelected = selection?.type === 'ORG_HUB';

  return (
    <group name="central-org-hub">
      {/* Radial Organizational Conduits */}
      <lineSegments geometry={conduitGeometry}>
        <lineBasicMaterial vertexColors transparent opacity={0.55} depthWrite={false} />
      </lineSegments>

      {/* Clickable Central Organizational Command Hub */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          selectEntity({ type: 'ORG_HUB', id: 'org-hub' }, false);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          returnToOrgOverview();
        }}
      >
        {/* Base Obsidian Platform */}
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[4.1, 4.45, 0.16, 48]} />
          <meshStandardMaterial color="#0F172A" roughness={0.42} metalness={0.58} />
        </mesh>

        {/* Secondary Raised Tier */}
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[2.4, 2.75, 0.22, 36]} />
          <meshStandardMaterial color="#16213A" roughness={0.32} metalness={0.68} />
        </mesh>

        {/* Outer Luminous Orbital Ring */}
        <mesh ref={outerRingRef} position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[4.15, 4.32, 64]} />
          <meshBasicMaterial
            color={isSelected ? '#25D9E8' : '#7867FF'}
            transparent
            opacity={0.85}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>

        {/* Inner Counter-Rotating Cyan Ring */}
        <mesh ref={innerRingRef} position={[0, 0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.8, 2.92, 48]} />
          <meshBasicMaterial
            color="#25D9E8"
            transparent
            opacity={0.65}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>

        {/* Elevated Spatial Spire Crystal */}
        <mesh ref={crystalRef} position={[0, 3.1, 0]}>
          <octahedronGeometry args={[1.25, 0]} />
          <meshStandardMaterial
            color="#7867FF"
            emissive="#7867FF"
            emissiveIntensity={0.85}
            roughness={0.18}
            metalness={0.72}
            toneMapped={false}
          />
        </mesh>

        {/* Subtle Vertical Core Beam */}
        <mesh position={[0, 1.55, 0]}>
          <cylinderGeometry args={[0.14, 0.34, 2.6, 16]} />
          <meshBasicMaterial color="#25D9E8" transparent opacity={0.16} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}
