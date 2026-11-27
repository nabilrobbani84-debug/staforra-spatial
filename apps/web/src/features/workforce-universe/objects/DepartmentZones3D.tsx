import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { DepartmentCluster } from '@/features/spatial/components3d/DepartmentCluster';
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

  useEffect(() => () => teamLinksGeometry.dispose(), [teamLinksGeometry]);

  return (
    <group name="department-and-team-zones">
      <lineSegments geometry={teamLinksGeometry}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={selection?.type === 'TEAM' ? 0.65 : 0.2}
          depthWrite={false}
        />
      </lineSegments>

      {departments.map((deptNode) => {
        const { department, center, radius, employeeCount, avgWorkloadPct } = deptNode;
        const isSelected = selection?.type === 'DEPARTMENT' && selection.id === department.id;
        const isDimmed = activeDeptFilter !== null && activeDeptFilter !== department.id;

        return (
          <DepartmentCluster
            key={department.id}
            id={department.id}
            code={department.code}
            name={department.name}
            accentColor={department.accentColor}
            center={[center.x, 0, center.z]}
            radius={radius}
            employeeCount={employeeCount}
            avgWorkloadPct={avgWorkloadPct}
            selected={isSelected}
            dimmed={isDimmed}
            showLabel={showLabels}
            onClick={() => selectEntity({ type: 'DEPARTMENT', id: department.id }, true)}
            onDoubleClick={() =>
              isolateDepartment(isolatedDepartmentId === department.id ? null : department.id)
            }
          />
        );
      })}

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
              <ringGeometry args={[radius - 0.055, radius, 40]} />
              <meshBasicMaterial
                color={team.accentColor}
                transparent
                opacity={isDimmed ? 0.06 : isSelected ? 0.95 : 0.34}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
