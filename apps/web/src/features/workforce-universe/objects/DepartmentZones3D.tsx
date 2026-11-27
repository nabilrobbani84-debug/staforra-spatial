import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import type {
  LayoutDepartmentNode,
  LayoutTeamLink,
  LayoutTeamNode,
} from '../utils/universeLayout';
import { useWorkforceStore } from '@/stores/workforceStore';

interface DepartmentZones3DProps {
  departments: readonly LayoutDepartmentNode[];
  teams: readonly LayoutTeamNode[];
  teamLinks: readonly LayoutTeamLink[];
  showLabels: boolean;
}

export function DepartmentZones3D({
  departments,
  teams,
  teamLinks,
  showLabels,
}: DepartmentZones3DProps) {
  const selection = useWorkforceStore((s) => s.selection);
  const isolatedDepartmentId = useWorkforceStore((s) => s.filters.isolatedDepartmentId);
  const filterDepartmentId = useWorkforceStore((s) => s.filters.departmentId);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);
  const isolateDepartment = useWorkforceStore((s) => s.isolateDepartment);

  const activeDeptFilter = isolatedDepartmentId ?? filterDepartmentId;

  // Batched inter-team relationship lines (elevated low arcs between teams sharing active projects)
  const teamLinksGeometry = useMemo(() => {
    const selectedTeamId = selection?.type === 'TEAM' ? selection.id : null;
    const selectedDeptId =
      isolatedDepartmentId ??
      (selection?.type === 'DEPARTMENT' ? selection.id : null);

    const visibleLinks = teamLinks.filter((link) => {
      if (selectedTeamId) {
        return link.teamAId === selectedTeamId || link.teamBId === selectedTeamId;
      }
      if (selectedDeptId) {
        const tA = teams.find((t) => t.team.id === link.teamAId);
        const tB = teams.find((t) => t.team.id === link.teamBId);
        return tA?.team.departmentId === selectedDeptId || tB?.team.departmentId === selectedDeptId;
      }
      return true;
    });

    const segments = 10;
    const positions = new Float32Array(visibleLinks.length * segments * 2 * 3);
    const colors = new Float32Array(visibleLinks.length * segments * 2 * 3);
    const tempCol = new THREE.Color();

    let offset = 0;
    for (const link of visibleLinks) {
      const start = new THREE.Vector3(link.from.x, 0.16, link.from.z);
      const end = new THREE.Vector3(link.to.x, 0.16, link.to.z);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      mid.y += 1.65;

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const pts = curve.getPoints(segments);
      tempCol.set(link.color);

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
  }, [teamLinks, teams, selection, isolatedDepartmentId]);

  useEffect(() => {
    return () => {
      teamLinksGeometry.dispose();
    };
  }, [teamLinksGeometry]);

  return (
    <group name="department-and-team-zones">
      {/* Cross-Team Shared Project Relationships */}
      <lineSegments geometry={teamLinksGeometry}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={selection?.type === 'TEAM' ? 0.65 : 0.18}
          depthWrite={false}
        />
      </lineSegments>

      {/* Department Zones */}
      {departments.map((deptNode) => {
        const { department, center, radius, employeeCount, avgWorkloadPct } = deptNode;
        const isSelected =
          selection?.type === 'DEPARTMENT' && selection.id === department.id;
        const isDimmed = activeDeptFilter !== null && activeDeptFilter !== department.id;

        return (
          <group
            key={department.id}
            position={[center.x, 0, center.z]}
            onClick={(e) => {
              e.stopPropagation();
              selectEntity({ type: 'DEPARTMENT', id: department.id }, true);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              isolateDepartment(
                isolatedDepartmentId === department.id ? null : department.id,
              );
            }}
          >
            {/* Obsidian Deck Disc */}
            <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[radius, 56]} />
              <meshStandardMaterial
                color="#0E1526"
                roughness={0.62}
                metalness={0.38}
                transparent
                opacity={isDimmed ? 0.16 : isSelected ? 0.88 : 0.68}
              />
            </mesh>

            {/* Primary Department Perimeter Ring */}
            <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[radius - 0.14, radius + 0.05, 64]} />
              <meshBasicMaterial
                color={department.accentColor}
                transparent
                opacity={isDimmed ? 0.12 : isSelected ? 0.96 : 0.56}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>

            {/* Compact Floating Department Label (capped at 6 departments) */}
            {showLabels && !isDimmed && (
              <Html
                position={[0, 0.35, -radius - 0.9]}
                center
                distanceFactor={38}
                zIndexRange={[10, 0]}
                style={{ pointerEvents: 'none' }}
              >
                <div className="glass-panel whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-medium text-[#F4F6FC] shadow-lg">
                  <span
                    className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle"
                    style={{ backgroundColor: department.accentColor }}
                  />
                  <span className="font-semibold">{department.name}</span>
                  <span className="font-mono-tech ml-1.5 text-[#8D9AB2]">
                    {employeeCount} • {avgWorkloadPct}%
                  </span>
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* Nested Team Cluster Rings */}
      {teams.map((teamNode) => {
        const { team, center, radius } = teamNode;
        const isSelected = selection?.type === 'TEAM' && selection.id === team.id;
        const isDimmed = activeDeptFilter !== null && activeDeptFilter !== team.departmentId;

        return (
          <group
            key={team.id}
            position={[center.x, 0.025, center.z]}
            onClick={(e) => {
              e.stopPropagation();
              selectEntity({ type: 'TEAM', id: team.id }, true);
            }}
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[radius - 0.06, radius, 40]} />
              <meshBasicMaterial
                color={team.accentColor}
                transparent
                opacity={isDimmed ? 0.08 : isSelected ? 0.95 : 0.32}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[radius - 0.07, 32]} />
              <meshBasicMaterial
                color={team.accentColor}
                transparent
                opacity={isDimmed ? 0.01 : isSelected ? 0.14 : 0.04}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
