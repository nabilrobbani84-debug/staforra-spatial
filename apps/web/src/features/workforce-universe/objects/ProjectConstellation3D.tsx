import { useMemo } from 'react';
import { ProjectNode } from '@/features/spatial/components3d/ProjectNode';
import {
  WorkforceConnection,
  type ConnectionArcDescriptor,
} from '@/features/spatial/components3d/WorkforceConnection';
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
  const selection = useWorkforceStore((s) => s.selection);
  const hoveredEmployeeId = useWorkforceStore((s) => s.hoveredEmployeeId);
  const isolatedDepartmentId = useWorkforceStore((s) => s.filters.isolatedDepartmentId);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);

  const arcs = useMemo<ConnectionArcDescriptor[]>(() => {
    const list: ConnectionArcDescriptor[] = [];

    for (const empNode of employees) {
      const { employee, position } = empNode;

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
        const targetDept =
          isolatedDepartmentId ?? (selection?.type === 'DEPARTMENT' ? selection.id : null);
        include = employee.departmentId === targetDept;
      } else {
        include = list.length < 36;
      }

      if (!include) continue;

      for (const alloc of employee.allocations) {
        if (selection?.type === 'PROJECT' && alloc.projectId !== selection.id) continue;
        const projNode = projectMap.get(alloc.projectId);
        if (!projNode) continue;
        list.push({
          start: [position.x, 1.45, position.z],
          end: [projNode.position.x, projNode.position.y, projNode.position.z],
          color: projNode.project.accentColor,
        });
        if (list.length >= 140) break;
      }
      if (list.length >= 140) break;
    }

    return list;
  }, [employees, projectMap, selection, hoveredEmployeeId, isolatedDepartmentId]);

  const isFocused = Boolean(selection || hoveredEmployeeId);

  return (
    <group name="project-constellation">
      <WorkforceConnection
        arcs={arcs}
        opacity={isFocused ? 0.72 : 0.26}
        reducedMotion={reducedMotion}
      />

      {projects.map((projNode) => {
        const { project, position, allocatedEmployeeCount } = projNode;
        const isSelected = selection?.type === 'PROJECT' && selection.id === project.id;

        return (
          <ProjectNode
            key={project.id}
            code={project.code}
            name={project.name}
            accentColor={project.accentColor}
            position={[position.x, position.y, position.z]}
            allocatedEmployeeCount={allocatedEmployeeCount}
            readinessPct={project.readinessPct}
            selected={isSelected}
            showLabel={showLabels}
            reducedMotion={reducedMotion}
            onClick={() => selectEntity({ type: 'PROJECT', id: project.id }, false)}
          />
        );
      })}
    </group>
  );
}
