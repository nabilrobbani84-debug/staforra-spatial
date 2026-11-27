import { useMemo } from 'react';
import * as THREE from 'three';
import type { SpatialClusterDescriptor } from '@staffora/shared';
import { useSpatialStore } from '../hooks/useSpatialStore';

interface DepartmentSectorsProps {
  clusters: readonly SpatialClusterDescriptor[];
  onSelectCluster?: (cluster: SpatialClusterDescriptor) => void;
}

export function DepartmentSectors({ clusters, onSelectCluster }: DepartmentSectorsProps) {
  const selectedEntity = useSpatialStore((s) => s.selectedEntity);
  const filterClusterId = useSpatialStore((s) => s.filterClusterId);
  const setSelectedEntity = useSpatialStore((s) => s.setSelectedEntity);
  const requestCameraFocus = useSpatialStore((s) => s.requestCameraFocus);

  const sectorColors = useMemo(
    () => clusters.map((c) => new THREE.Color(c.accentColor)),
    [clusters],
  );

  return (
    <group name="department-sectors">
      {clusters.map((cluster, idx) => {
        const isSelected =
          selectedEntity?.type === 'CLUSTER' && selectedEntity.id === cluster.id;
        const isFilteredOut = filterClusterId !== null && filterClusterId !== cluster.id;
        const accent = sectorColors[idx] ?? new THREE.Color('#7867FF');

        return (
          <group
            key={cluster.id}
            position={[cluster.center.x, 0, cluster.center.z]}
            onClick={(event) => {
              event.stopPropagation();
              setSelectedEntity({ type: 'CLUSTER', id: cluster.id });
              requestCameraFocus(cluster.center, { x: 8.5, y: 11.5, z: 12.5 });
              onSelectCluster?.(cluster);
            }}
          >
            {/* Dark Obsidian Platform Disc */}
            <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[cluster.radius, 48]} />
              <meshStandardMaterial
                color="#10182B"
                roughness={0.62}
                metalness={0.35}
                transparent
                opacity={isFilteredOut ? 0.22 : isSelected ? 0.85 : 0.62}
              />
            </mesh>

            {/* Luminous Outer Orbital Ring */}
            <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[cluster.radius - 0.12, cluster.radius + 0.04, 64]} />
              <meshBasicMaterial
                color={accent}
                transparent
                opacity={isFilteredOut ? 0.14 : isSelected ? 0.95 : 0.48}
                side={THREE.DoubleSide}
                toneMapped={false}
              />
            </mesh>

            {/* Inner Telemetry Ring */}
            <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[cluster.radius * 0.48, cluster.radius * 0.48 + 0.045, 48]} />
              <meshBasicMaterial
                color={accent}
                transparent
                opacity={isFilteredOut ? 0.07 : 0.22}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
