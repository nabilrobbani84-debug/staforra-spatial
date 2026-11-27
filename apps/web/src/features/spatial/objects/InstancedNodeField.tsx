import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import type { SpatialClusterDescriptor, SpatialNodeDescriptor } from '@staffora/shared';
import { useSpatialStore } from '../hooks/useSpatialStore';
import {
  createCapacityRingMaterial,
  createConflictBeaconMaterial,
  createNodeCoreMaterial,
} from '../materials/materialLibrary';
import { getBandColor, projectNodeColor } from '../utils/capabilities';

interface InstancedNodeFieldProps {
  nodes: readonly SpatialNodeDescriptor[];
  clusters: readonly SpatialClusterDescriptor[];
  reducedMotion: boolean;
  onSelectNode?: (node: SpatialNodeDescriptor) => void;
}

const TEMP_OBJ = new THREE.Object3D();
const TEMP_COLOR = new THREE.Color();
const TEMP_VEC3 = new THREE.Vector3();

export function InstancedNodeField({
  nodes,
  clusters,
  reducedMotion,
  onSelectNode,
}: InstancedNodeFieldProps) {
  const monolithRef = useRef<THREE.InstancedMesh>(null);
  const ringRef = useRef<THREE.InstancedMesh>(null);
  const beaconRef = useRef<THREE.InstancedMesh>(null);
  const hoverRingRef = useRef<THREE.Mesh>(null);
  const selectRingRef = useRef<THREE.Mesh>(null);

  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const lastTooltipAt = useRef<number>(0);

  const { camera, size } = useThree();
  const activeLens = useSpatialStore((s) => s.activeLens);
  const filterClusterId = useSpatialStore((s) => s.filterClusterId);
  const filterConflictsOnly = useSpatialStore((s) => s.filterConflictsOnly);
  const searchQuery = useSpatialStore((s) => s.searchQuery);
  const selectedEntity = useSpatialStore((s) => s.selectedEntity);
  const hoveredEntity = useSpatialStore((s) => s.hoveredEntity);

  const setSelectedEntity = useSpatialStore((s) => s.setSelectedEntity);
  const setHoveredEntity = useSpatialStore((s) => s.setHoveredEntity);
  const setTooltip = useSpatialStore((s) => s.setTooltip);
  const requestCameraFocus = useSpatialStore((s) => s.requestCameraFocus);

  const clusterMap = useMemo(() => new Map(clusters.map((c) => [c.id, c])), [clusters]);

  // Geometries & materials with strict lifecycle cleanup
  const monolithGeometry = useMemo(() => new THREE.CylinderGeometry(0.24, 0.3, 1, 6), []);
  const ringGeometry = useMemo(() => new THREE.PlaneGeometry(1.18, 1.18), []);
  const beaconGeometry = useMemo(() => new THREE.OctahedronGeometry(0.18, 0), []);

  const monolithMaterial = useMemo(() => createNodeCoreMaterial(), []);
  const ringMaterial = useMemo(() => createCapacityRingMaterial(reducedMotion), []);
  const beaconMaterial = useMemo(() => createConflictBeaconMaterial(), []);

  useEffect(() => {
    ringMaterial.uniforms.uMotionFactor!.value = reducedMotion ? 0 : 1;
  }, [ringMaterial, reducedMotion]);

  useEffect(() => {
    return () => {
      monolithGeometry.dispose();
      ringGeometry.dispose();
      beaconGeometry.dispose();
      monolithMaterial.dispose();
      ringMaterial.dispose();
      beaconMaterial.dispose();
    };
  }, [
    monolithGeometry,
    ringGeometry,
    beaconGeometry,
    monolithMaterial,
    ringMaterial,
    beaconMaterial,
  ]);

  // Compute filter match flags & conflict subset
  const { matchFlags, conflictIndices } = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const flags = new Uint8Array(nodes.length);
    const conflicts: number[] = [];

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i]!;
      const cluster = clusterMap.get(node.clusterId);
      const matchesCluster = !filterClusterId || node.clusterId === filterClusterId;
      const matchesConflict = !filterConflictsOnly || node.conflictSeverity !== 'NONE';
      const matchesSearch =
        query.length === 0 ||
        node.label.toLowerCase().includes(query) ||
        node.code.toLowerCase().includes(query) ||
        node.primaryTag.toLowerCase().includes(query) ||
        (cluster?.label.toLowerCase().includes(query) ?? false);

      const isMatch = matchesCluster && matchesConflict && matchesSearch;
      flags[i] = isMatch ? 1 : 0;

      if (node.conflictSeverity === 'CRITICAL' || node.conflictSeverity === 'HIGH') {
        conflicts.push(i);
      }
    }

    return { matchFlags: flags, conflictIndices: conflicts };
  }, [nodes, clusterMap, filterClusterId, filterConflictsOnly, searchQuery]);

  // Populate pooled InstancedMesh transforms + per-instance GLSL attributes
  useEffect(() => {
    const monolithMesh = monolithRef.current;
    const ringMesh = ringRef.current;
    const beaconMesh = beaconRef.current;
    if (!monolithMesh || !ringMesh) return;

    const count = nodes.length;
    const ringColors = new Float32Array(count * 3);
    const fillRatios = new Float32Array(count);
    const dimAlphas = new Float32Array(count);
    const pulseSpeeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const node = nodes[i]!;
      const cluster = clusterMap.get(node.clusterId);
      const isMatch = matchFlags[i] === 1;

      // Height encodes utilization (0.45..2.35 units)
      const height = 0.45 + Math.min(1.5, node.utilizationPct / 100) * 1.25;

      TEMP_OBJ.position.set(node.position.x, height / 2, node.position.z);
      TEMP_OBJ.rotation.set(0, (i * 0.618) % (Math.PI * 2), 0);
      const scaleXZ = isMatch ? 1 : 0.68;
      TEMP_OBJ.scale.set(scaleXZ, isMatch ? height : height * 0.55, scaleXZ);
      TEMP_OBJ.updateMatrix();
      monolithMesh.setMatrixAt(i, TEMP_OBJ.matrix);

      const hexColor = projectNodeColor(node, cluster, activeLens);
      TEMP_COLOR.set(hexColor);
      if (!isMatch) {
        TEMP_COLOR.lerp(new THREE.Color('#182135'), 0.78);
      }
      monolithMesh.setColorAt(i, TEMP_COLOR);

      // Ground capacity halo ring
      TEMP_OBJ.position.set(node.position.x, 0.035, node.position.z);
      TEMP_OBJ.rotation.set(-Math.PI / 2, 0, 0);
      const ringScale = isMatch ? 1 : 0.72;
      TEMP_OBJ.scale.set(ringScale, ringScale, 1);
      TEMP_OBJ.updateMatrix();
      ringMesh.setMatrixAt(i, TEMP_OBJ.matrix);

      const ringColor = new THREE.Color(getBandColor(node.statusBand));
      ringColors[i * 3] = ringColor.r;
      ringColors[i * 3 + 1] = ringColor.g;
      ringColors[i * 3 + 2] = ringColor.b;
      fillRatios[i] = Math.min(1, node.utilizationPct / 100);
      dimAlphas[i] = isMatch ? 1.0 : 0.18;
      pulseSpeeds[i] =
        node.conflictSeverity === 'CRITICAL' ? 4.8 : node.conflictSeverity === 'HIGH' ? 2.6 : 0;
    }

    monolithMesh.instanceMatrix.needsUpdate = true;
    if (monolithMesh.instanceColor) {
      monolithMesh.instanceColor.needsUpdate = true;
    }
    monolithMesh.computeBoundingSphere();

    ringMesh.instanceMatrix.needsUpdate = true;
    ringGeometry.setAttribute('aRingColor', new THREE.InstancedBufferAttribute(ringColors, 3));
    ringGeometry.setAttribute('aFillRatio', new THREE.InstancedBufferAttribute(fillRatios, 1));
    ringGeometry.setAttribute('aDimAlpha', new THREE.InstancedBufferAttribute(dimAlphas, 1));
    ringGeometry.setAttribute('aPulseSpeed', new THREE.InstancedBufferAttribute(pulseSpeeds, 1));
    ringMesh.computeBoundingSphere();

    // Conflict beacons
    if (beaconMesh) {
      for (let c = 0; c < conflictIndices.length; c++) {
        const nodeIdx = conflictIndices[c]!;
        const node = nodes[nodeIdx]!;
        const isMatch = matchFlags[nodeIdx] === 1;
        const height = 0.45 + Math.min(1.5, node.utilizationPct / 100) * 1.25;
        TEMP_OBJ.position.set(node.position.x, height + 0.55, node.position.z);
        TEMP_OBJ.rotation.set(0, c * 0.5, 0);
        const s = isMatch ? (node.conflictSeverity === 'CRITICAL' ? 1.2 : 0.88) : 0.35;
        TEMP_OBJ.scale.set(s, s, s);
        TEMP_OBJ.updateMatrix();
        beaconMesh.setMatrixAt(c, TEMP_OBJ.matrix);
      }
      beaconMesh.instanceMatrix.needsUpdate = true;
      beaconMesh.computeBoundingSphere();
    }
  }, [nodes, clusterMap, activeLens, matchFlags, conflictIndices, ringGeometry]);

  // Imperative animation for GLSL pulse & hover/selection rings (zero React setState in useFrame)
  useFrame((state, delta) => {
    if (!reducedMotion && ringMaterial.uniforms.uTime) {
      ringMaterial.uniforms.uTime.value += Math.min(delta, 0.05);
    }

    const elapsed = state.clock.elapsedTime;

    if (hoverRingRef.current) {
      const hoveredNode =
        hoveredEntity?.type === 'NODE' ? nodes.find((n) => n.id === hoveredEntity.id) : undefined;
      if (hoveredNode) {
        hoverRingRef.current.visible = true;
        hoverRingRef.current.position.set(hoveredNode.position.x, 0.07, hoveredNode.position.z);
        const s = reducedMotion ? 1.05 : 1.04 + Math.sin(elapsed * 4.5) * 0.06;
        hoverRingRef.current.scale.set(s, s, 1);
      } else {
        hoverRingRef.current.visible = false;
      }
    }

    if (selectRingRef.current) {
      const selectedNode =
        selectedEntity?.type === 'NODE' ? nodes.find((n) => n.id === selectedEntity.id) : undefined;
      if (selectedNode) {
        selectRingRef.current.visible = true;
        selectRingRef.current.position.set(selectedNode.position.x, 0.09, selectedNode.position.z);
        if (!reducedMotion) {
          selectRingRef.current.rotation.z = elapsed * 0.9;
        }
      } else {
        selectRingRef.current.visible = false;
      }
    }
  });

  const projectNodeToTooltip = (node: SpatialNodeDescriptor) => {
    const height = 0.45 + Math.min(1.5, node.utilizationPct / 100) * 1.25;
    TEMP_VEC3.set(node.position.x, height + 0.45, node.position.z).project(camera);
    const screenX = ((TEMP_VEC3.x + 1) / 2) * size.width;
    const screenY = ((-TEMP_VEC3.y + 1) / 2) * size.height;
    const cluster = clusterMap.get(node.clusterId);

    setTooltip({
      entityType: 'NODE',
      id: node.id,
      title: `${node.code} — ${node.label}`,
      subtitle: `${cluster?.label ?? node.clusterId} • ${node.primaryTag}`,
      badgeLabel: node.statusBand,
      badgeColor: getBandColor(node.statusBand),
      metricLabel: 'Load Ratio',
      metricValue: `${node.utilizationPct}%`,
      screenX,
      screenY,
    });
  };

  const handlePointerMove = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    if (event.instanceId === undefined) return;
    const node = nodes[event.instanceId];
    if (!node) return;

    const now = performance.now();
    if (hoveredEntity?.id !== node.id || now - lastTooltipAt.current > 32) {
      lastTooltipAt.current = now;
      if (hoveredEntity?.id !== node.id) {
        setHoveredEntity({ type: 'NODE', id: node.id });
        document.body.style.cursor = 'pointer';
      }
      projectNodeToTooltip(node);
    }
  };

  const handlePointerOut = () => {
    setHoveredEntity(null);
    setTooltip(null);
    document.body.style.cursor = 'auto';
  };

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    pointerDownPos.current = { x: event.clientX, y: event.clientY };
  };

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (pointerDownPos.current) {
      const dx = event.clientX - pointerDownPos.current.x;
      const dy = event.clientY - pointerDownPos.current.y;
      if (Math.hypot(dx, dy) > 5) return; // Ignore orbit drag release
    }
    if (event.instanceId === undefined) return;
    const node = nodes[event.instanceId];
    if (!node) return;

    setSelectedEntity({ type: 'NODE', id: node.id });
    requestCameraFocus(
      { x: node.position.x, y: 1.0, z: node.position.z },
      { x: 5.5, y: 5.2, z: 7.4 },
    );
    onSelectNode?.(node);
  };

  return (
    <group name="instanced-node-field">
      {/* Pooled Node Monoliths (1 Draw Call) */}
      <instancedMesh
        ref={monolithRef}
        key={`monoliths-${nodes.length}`}
        args={[monolithGeometry, monolithMaterial, nodes.length]}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
      />

      {/* Pooled Custom GLSL Radial Capacity Rings (1 Draw Call) */}
      <instancedMesh
        ref={ringRef}
        key={`rings-${nodes.length}`}
        args={[ringGeometry, ringMaterial, nodes.length]}
      />

      {/* Pooled Conflict Alert Beacons (1 Draw Call) */}
      {conflictIndices.length > 0 && (
        <instancedMesh
          ref={beaconRef}
          key={`beacons-${conflictIndices.length}`}
          args={[beaconGeometry, beaconMaterial, conflictIndices.length]}
        />
      )}

      {/* Imperative Hover Halo */}
      <mesh ref={hoverRingRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.66, 0.78, 32]} />
        <meshBasicMaterial color="#25D9E8" transparent opacity={0.85} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>

      {/* Imperative Selection Reticle */}
      <mesh ref={selectRingRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, 0.94, 6]} />
        <meshBasicMaterial color="#7867FF" transparent opacity={0.95} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}
