import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import type {
  SpatialHubDescriptor,
  SpatialLinkDescriptor,
  SpatialNodeDescriptor,
} from '@staffora/shared';
import { useSpatialStore } from '../hooks/useSpatialStore';

interface ProjectHubConstellationProps {
  hubs: readonly SpatialHubDescriptor[];
  nodes: readonly SpatialNodeDescriptor[];
  links: readonly SpatialLinkDescriptor[];
  reducedMotion: boolean;
  onSelectHub?: (hub: SpatialHubDescriptor) => void;
}

export function ProjectHubConstellation({
  hubs,
  nodes,
  links,
  reducedMotion,
  onSelectHub,
}: ProjectHubConstellationProps) {
  const hubsGroupRef = useRef<THREE.Group>(null);
  const selectedEntity = useSpatialStore((s) => s.selectedEntity);
  const hoveredEntity = useSpatialStore((s) => s.hoveredEntity);
  const setSelectedEntity = useSpatialStore((s) => s.setSelectedEntity);
  const requestCameraFocus = useSpatialStore((s) => s.requestCameraFocus);

  const nodeMap = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const hubMap = useMemo(() => new Map(hubs.map((h) => [h.id, h])), [hubs]);

  // Show dynamic batched Bézier splines for active selection/hover, or compact overview preview
  const splineGeometry = useMemo(() => {
    const focusId = selectedEntity?.id ?? hoveredEntity?.id ?? null;
    const focusType = selectedEntity?.type ?? hoveredEntity?.type ?? null;

    let visibleLinks: readonly SpatialLinkDescriptor[];
    if (focusType === 'NODE' && focusId) {
      visibleLinks = links.filter((l) => l.sourceNodeId === focusId);
    } else if (focusType === 'HUB' && focusId) {
      visibleLinks = links.filter((l) => l.targetHubId === focusId).slice(0, 36);
    } else {
      visibleLinks = links.slice(0, 24);
    }

    const segmentsPerCurve = 14;
    const positions = new Float32Array(visibleLinks.length * segmentsPerCurve * 2 * 3);
    const colors = new Float32Array(visibleLinks.length * segmentsPerCurve * 2 * 3);
    const tempColor = new THREE.Color();

    let offset = 0;
    for (const link of visibleLinks) {
      const node = nodeMap.get(link.sourceNodeId);
      const hub = hubMap.get(link.targetHubId);
      if (!node || !hub) continue;

      const start = new THREE.Vector3(node.position.x, 1.2, node.position.z);
      const end = new THREE.Vector3(hub.position.x, hub.position.y, hub.position.z);
      const mid = start
        .clone()
        .add(end)
        .multiplyScalar(0.5);
      mid.y += 3.2;

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const pts = curve.getPoints(segmentsPerCurve);
      tempColor.set(link.color);

      for (let s = 0; s < segmentsPerCurve; s++) {
        const a = pts[s]!;
        const b = pts[s + 1]!;
        positions[offset] = a.x;
        positions[offset + 1] = a.y;
        positions[offset + 2] = a.z;
        colors[offset] = tempColor.r;
        colors[offset + 1] = tempColor.g;
        colors[offset + 2] = tempColor.b;
        offset += 3;

        positions[offset] = b.x;
        positions[offset + 1] = b.y;
        positions[offset + 2] = b.z;
        colors[offset] = tempColor.r;
        colors[offset + 1] = tempColor.g;
        colors[offset + 2] = tempColor.b;
        offset += 3;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions.subarray(0, offset), 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors.subarray(0, offset), 3));
    return geometry;
  }, [links, nodeMap, hubMap, selectedEntity, hoveredEntity]);

  useEffect(() => {
    return () => {
      splineGeometry.dispose();
    };
  }, [splineGeometry]);

  useFrame((state) => {
    if (reducedMotion || !hubsGroupRef.current) return;
    const t = state.clock.elapsedTime;
    hubsGroupRef.current.children.forEach((child, idx) => {
      child.rotation.y = t * (0.28 + idx * 0.06);
    });
  });

  return (
    <group name="project-hub-constellation">
      <lineSegments geometry={splineGeometry}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={selectedEntity ? 0.68 : 0.24}
          depthWrite={false}
        />
      </lineSegments>

      <group ref={hubsGroupRef}>
        {hubs.map((hub) => {
          const isSelected = selectedEntity?.type === 'HUB' && selectedEntity.id === hub.id;
          return (
            <group
              key={hub.id}
              position={[hub.position.x, hub.position.y, hub.position.z]}
              onClick={(event) => {
                event.stopPropagation();
                setSelectedEntity({ type: 'HUB', id: hub.id });
                requestCameraFocus(hub.position, { x: 8, y: 4.5, z: 10 });
                onSelectHub?.(hub);
              }}
            >
              <mesh>
                <octahedronGeometry args={[isSelected ? 1.12 : 0.92, 0]} />
                <meshStandardMaterial
                  color={hub.accentColor}
                  emissive={hub.accentColor}
                  emissiveIntensity={isSelected ? 1.25 : 0.65}
                  roughness={0.22}
                  metalness={0.6}
                  toneMapped={false}
                />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <ringGeometry args={[1.38, 1.54, 48]} />
                <meshBasicMaterial
                  color={hub.accentColor}
                  transparent
                  opacity={isSelected ? 0.95 : 0.45}
                  side={THREE.DoubleSide}
                  toneMapped={false}
                />
              </mesh>
            </group>
          );
        })}
      </group>
    </group>
  );
}
