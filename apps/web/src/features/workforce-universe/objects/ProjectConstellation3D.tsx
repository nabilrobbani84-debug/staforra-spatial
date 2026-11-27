import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type {
  LayoutEmployeeNode,
  LayoutProjectNode,
} from '../utils/universeLayout';
import { useWorkforceStore } from '@/stores/workforceStore';

interface ProjectConstellation3DProps {
  projects: readonly LayoutProjectNode[];
  employees: readonly LayoutEmployeeNode[];
  projectMap: ReadonlyMap<string, LayoutProjectNode>;
  reducedMotion: boolean;
  showLabels: boolean;
}

export function ProjectConstellation3D({
  projects,
  employees,
  projectMap,
  reducedMotion,
  showLabels,
}: ProjectConstellation3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const selection = useWorkforceStore((s) => s.selection);
  const hoveredEmployeeId = useWorkforceStore((s) => s.hoveredEmployeeId);
  const isolatedDepartmentId = useWorkforceStore((s) => s.filters.isolatedDepartmentId);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);

  // Build batched quadratic Bézier arcs linking allocated employees to their active Project Hubs
  const arcsGeometry = useMemo(() => {
    const pairs: { start: THREE.Vector3; end: THREE.Vector3; color: string }[] = [];

    for (const empNode of employees) {
      const { employee, position, avatarHeight } = empNode;

      let include = false;
      if (selection?.type === 'EMPLOYEE') {
        include = employee.id === selection.id;
      } else if (hoveredEmployeeId) {
        include = employee.id === hoveredEmployeeId;
      } else if (selection?.type === 'PROJECT') {
        include = employee.allocations.some((a) => a.projectId === selection.id);
      } else if (selection?.type === 'TEAM') {
        include = employee.teamId === selection.id;
      } else if (selection?.type === 'DEPARTMENT' || isolatedDepartmentId) {
        const targetDept = isolatedDepartmentId ?? (selection?.type === 'DEPARTMENT' ? selection.id : null);
        include = employee.departmentId === targetDept;
      } else {
        // Overview mode: cap visible background arcs for crisp readability
        include = pairs.length < 36;
      }

      if (!include) continue;

      for (const alloc of employee.allocations) {
        if (selection?.type === 'PROJECT' && alloc.projectId !== selection.id) continue;
        const projNode = projectMap.get(alloc.projectId);
        if (!projNode) continue;
        pairs.push({
          start: new THREE.Vector3(position.x, avatarHeight + 0.35, position.z),
          end: new THREE.Vector3(projNode.position.x, projNode.position.y, projNode.position.z),
          color: projNode.project.accentColor,
        });
        if (pairs.length >= 160) break;
      }
      if (pairs.length >= 160) break;
    }

    const segments = 14;
    const positions = new Float32Array(pairs.length * segments * 2 * 3);
    const colors = new Float32Array(pairs.length * segments * 2 * 3);
    const tempCol = new THREE.Color();

    let offset = 0;
    for (const pair of pairs) {
      const mid = pair.start.clone().add(pair.end).multiplyScalar(0.5);
      mid.y += 2.8;
      const curve = new THREE.QuadraticBezierCurve3(pair.start, mid, pair.end);
      const pts = curve.getPoints(segments);
      tempCol.set(pair.color);

      for (let i = 0; i < segments; i++) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        positions[offset] = a.x;
        positions[offset + 1] = a.y;
        positions[offset + 2] = a.z;
        colors[offset] = tempCol.r;
        colors[offset + 1] = tempCol.g;
        colors[offset + 2] = tempCol.b;
        offset += 3;

        positions[offset] = b.x;
        positions[offset + 1] = b.y;
        positions[offset + 2] = b.z;
        colors[offset] = tempCol.r;
        colors[offset + 1] = tempCol.g;
        colors[offset + 2] = tempCol.b;
        offset += 3;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions.subarray(0, offset), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors.subarray(0, offset), 3));
    return geo;
  }, [employees, projectMap, selection, hoveredEmployeeId, isolatedDepartmentId]);

  useEffect(() => {
    return () => {
      arcsGeometry.dispose();
    };
  }, [arcsGeometry]);

  useFrame((state) => {
    if (reducedMotion || !groupRef.current) return;
    const t = state.clock.elapsedTime;
    groupRef.current.children.forEach((child, idx) => {
      child.rotation.y = t * (0.24 + idx * 0.05);
    });
  });

  const isFocused = Boolean(selection || hoveredEmployeeId);

  return (
    <group name="project-constellation">
      <lineSegments geometry={arcsGeometry}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={isFocused ? 0.72 : 0.2}
          depthWrite={false}
        />
      </lineSegments>

      <group ref={groupRef}>
        {projects.map((projNode) => {
          const { project, position, allocatedEmployeeCount } = projNode;
          const isSelected = selection?.type === 'PROJECT' && selection.id === project.id;

          return (
            <group
              key={project.id}
              position={[position.x, position.y, position.z]}
              onClick={(e) => {
                e.stopPropagation();
                selectEntity({ type: 'PROJECT', id: project.id }, false);
              }}
            >
              <mesh>
                <octahedronGeometry args={[isSelected ? 1.15 : 0.88, 0]} />
                <meshStandardMaterial
                  color={project.accentColor}
                  emissive={project.accentColor}
                  emissiveIntensity={isSelected ? 1.35 : 0.7}
                  roughness={0.2}
                  metalness={0.62}
                  toneMapped={false}
                />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1.3, 1.48, 40]} />
                <meshBasicMaterial
                  color={project.accentColor}
                  transparent
                  opacity={isSelected ? 0.96 : 0.44}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                />
              </mesh>
              {showLabels && (
                <Html
                  position={[0, 1.45, 0]}
                  center
                  distanceFactor={42}
                  zIndexRange={[8, 0]}
                  style={{ pointerEvents: 'none' }}
                >
                  <div className="glass-panel whitespace-nowrap rounded px-1.5 py-0.5 font-mono-tech text-[9px] text-[#CBD5E8]">
                    <span style={{ color: project.accentColor }}>{project.code}</span>
                    <span className="ml-1 text-[#63708A]">({allocatedEmployeeCount})</span>
                  </div>
                </Html>
              )}
            </group>
          );
        })}
      </group>
    </group>
  );
}
