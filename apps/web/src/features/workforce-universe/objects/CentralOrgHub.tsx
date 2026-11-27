import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { HeadquartersModel } from '@/features/spatial/components3d/HeadquartersModel';
import type { LayoutDepartmentNode } from '../utils/universeLayout';
import { useWorkforceStore } from '@/stores/workforceStore';

interface CentralOrgHubProps {
  departments: readonly LayoutDepartmentNode[];
  reducedMotion: boolean;
}

export function CentralOrgHub({ departments, reducedMotion }: CentralOrgHubProps) {
  const selection = useWorkforceStore((s) => s.selection);
  const isolatedDepartmentId = useWorkforceStore((s) => s.filters.isolatedDepartmentId);
  const returnToOrgOverview = useWorkforceStore((s) => s.returnToOrgOverview);
  const selectEntity = useWorkforceStore((s) => s.selectEntity);

  const conduitGeometry = useMemo(() => {
    const positions = new Float32Array(departments.length * 2 * 3);
    const colors = new Float32Array(departments.length * 2 * 3);
    const hubCol = new THREE.Color('#4ADFFF');
    const deptCol = new THREE.Color();

    departments.forEach((dept, idx) => {
      const base = idx * 6;
      const dist = Math.hypot(dept.center.x, dept.center.z) || 1;
      const nx = dept.center.x / dist;
      const nz = dept.center.z / dist;

      const startX = nx * 4.45;
      const startZ = nz * 4.45;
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

  useEffect(() => () => conduitGeometry.dispose(), [conduitGeometry]);

  return (
    <group name="central-org-hub">
      <lineSegments geometry={conduitGeometry}>
        <lineBasicMaterial vertexColors transparent opacity={0.58} depthWrite={false} />
      </lineSegments>

      <HeadquartersModel
        position={[0, 0, 0]}
        scale={0.92}
        selected={selection?.type === 'ORG_HUB'}
        reducedMotion={reducedMotion}
        onClick={() => selectEntity({ type: 'ORG_HUB', id: 'org-hub' }, false)}
        onDoubleClick={() => returnToOrgOverview()}
      />
    </group>
  );
}
