import { useRef } from 'react';
import * as THREE from 'three';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { getVisualStateColor } from '@/services/workforce/workforceClassifier';
import { EmployeeAvatar, type AvatarAnimationState } from '@/features/spatial/components3d/EmployeeAvatar';
import {
  matchesWorkforceFilters,
  useWorkforceStore,
  type UniverseColorMode,
} from '@/stores/workforceStore';
import type {
  LayoutDepartmentNode,
  LayoutEmployeeNode,
  LayoutTeamNode,
} from '../utils/universeLayout';

interface ArticulatedWorkforceAvatarsProps {
  employees: readonly LayoutEmployeeNode[];
  departmentMap: ReadonlyMap<string, LayoutDepartmentNode>;
  teamMap: ReadonlyMap<string, LayoutTeamNode>;
  reducedMotion: boolean;
}

const TEMP_VEC3 = new THREE.Vector3();

function resolveAvatarAccent(
  node: LayoutEmployeeNode,
  deptAccent: string,
  colorMode: UniverseColorMode,
): string {
  const { employee } = node;
  switch (colorMode) {
    case 'WORKLOAD':
      return getVisualStateColor(employee.visualState);
    case 'DEPARTMENT':
      return deptAccent;
    case 'SKILL':
      return employee.primarySkill.colorHex;
    case 'AVAILABILITY':
      switch (employee.availabilityStatus) {
        case 'AVAILABLE':
          return '#4ADFFF';
        case 'PARTIAL':
          return '#32D6A1';
        case 'LIMITED':
          return '#FFBF69';
        case 'ON_LEAVE':
          return '#94A3B8';
        case 'UNAVAILABLE':
          return '#FF647C';
      }
  }
}

/**
 * Renders full-body articulated 3D executive humanoids (or Blender rigged GLBs when exported)
 * for live organizational workforce populations (<= 80 employees) with smooth camera focus
 * on click and real-time workload/skill/availability synchronization.
 */
export function ArticulatedWorkforceAvatars({
  employees,
  departmentMap,
  teamMap,
  reducedMotion,
}: ArticulatedWorkforceAvatarsProps) {
  const { camera, size } = useThree();
  const lastTooltipTs = useRef(0);

  const colorMode = useWorkforceStore((s) => s.colorMode);
  const filters = useWorkforceStore((s) => s.filters);
  const selection = useWorkforceStore((s) => s.selection);
  const hoveredEmployeeId = useWorkforceStore((s) => s.hoveredEmployeeId);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);
  const setHoveredEmployeeId = useWorkforceStore((s) => s.setHoveredEmployeeId);
  const setTooltip = useWorkforceStore((s) => s.setTooltip);

  const emitTooltip = (node: LayoutEmployeeNode) => {
    const { employee, position } = node;
    TEMP_VEC3.set(position.x, 1.95, position.z).project(camera);
    const screenX = ((TEMP_VEC3.x + 1) / 2) * size.width;
    const screenY = ((-TEMP_VEC3.y + 1) / 2) * size.height;
    const deptName = departmentMap.get(employee.departmentId)?.department.name ?? 'Department';

    setTooltip({
      employeeId: employee.id,
      displayName: employee.displayName,
      employeeCode: employee.employeeCode,
      roleTitle: employee.roleTitle,
      departmentName: deptName,
      primarySkillName: employee.primarySkill.name,
      primarySkillProficiency: employee.primarySkill.proficiency,
      workloadPct: employee.workloadPct,
      availabilityStatus: employee.availabilityStatus,
      visualState: employee.visualState,
      screenX,
      screenY,
    });
  };

  return (
    <group name="articulated-workforce-avatars">
      {employees.map((node) => {
        const { employee, position } = node;
        const deptNode = departmentMap.get(employee.departmentId);
        const teamNode = teamMap.get(employee.teamId);
        const deptAccent = deptNode?.department.accentColor ?? '#4ADFFF';
        const isMatch = matchesWorkforceFilters(
          employee,
          filters,
          deptNode?.department.name,
          teamNode?.team.name,
        );
        const isSelected = selection?.type === 'EMPLOYEE' && selection.id === employee.id;
        const isHovered = hoveredEmployeeId === employee.id;

        // Face subtly toward organization center
        const facingAngle = Math.atan2(-position.x, -position.z);

        const animState: AvatarAnimationState = isSelected
          ? 'Selection'
          : isHovered
            ? 'Greeting'
            : employee.workloadPct >= 60
              ? 'Working'
              : 'Idle';

        return (
          <EmployeeAvatar
            key={employee.id}
            employeeId={employee.id}
            position={[position.x, 0.02, position.z]}
            rotationY={facingAngle}
            scale={isSelected ? 0.96 : isMatch ? 0.84 : 0.62}
            accentColor={resolveAvatarAccent(node, deptAccent, colorMode)}
            skillColor={employee.primarySkill.colorHex}
            utilizationPct={employee.workloadPct}
            animationState={animState}
            selected={isSelected}
            hovered={isHovered}
            dimmed={!isMatch}
            overallocated={employee.visualState === 'OVERALLOCATED'}
            reducedMotion={reducedMotion}
            onPointerOver={(e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation();
              const now = performance.now();
              if (hoveredEmployeeId !== employee.id || now - lastTooltipTs.current > 36) {
                lastTooltipTs.current = now;
                setHoveredEmployeeId(employee.id);
                document.body.style.cursor = 'pointer';
                emitTooltip(node);
              }
            }}
            onPointerOut={() => {
              setHoveredEmployeeId(null);
              setTooltip(null);
              document.body.style.cursor = 'auto';
            }}
            onClick={(e: ThreeEvent<MouseEvent>) => {
              e.stopPropagation();
              // Single click smoothly focuses camera on avatar AND opens detail panel!
              selectEntity({ type: 'EMPLOYEE', id: employee.id }, true);
            }}
            onDoubleClick={(e: ThreeEvent<MouseEvent>) => {
              e.stopPropagation();
              selectEntity({ type: 'EMPLOYEE', id: employee.id }, true);
            }}
          />
        );
      })}
    </group>
  );
}
