import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import {
  createCapacityRingMaterial,
  createConflictBeaconMaterial,
  createNodeCoreMaterial,
} from '@/features/spatial/materials/materialLibrary';
import { getVisualStateColor } from '@/services/workforce/workforceClassifier';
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

interface InstancedWorkforceAvatarsProps {
  employees: readonly LayoutEmployeeNode[];
  departmentMap: ReadonlyMap<string, LayoutDepartmentNode>;
  teamMap: ReadonlyMap<string, LayoutTeamNode>;
  reducedMotion: boolean;
}

const TEMP_OBJ = new THREE.Object3D();
const TEMP_COLOR = new THREE.Color();
const TEMP_VEC3 = new THREE.Vector3();

function resolveEmployeePrimaryColor(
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
          return '#25D9E8';
        case 'PARTIAL':
          return '#35C98A';
        case 'LIMITED':
          return '#FFB84D';
        case 'ON_LEAVE':
          return '#94A3B8';
        case 'UNAVAILABLE':
          return '#FF5C75';
      }
  }
}

export function InstancedWorkforceAvatars({
  employees,
  departmentMap,
  teamMap,
  reducedMotion,
}: InstancedWorkforceAvatarsProps) {
  const torsoRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const ringRef = useRef<THREE.InstancedMesh>(null);
  const alertRef = useRef<THREE.InstancedMesh>(null);
  const hoverRingRef = useRef<THREE.Mesh>(null);
  const selectRingRef = useRef<THREE.Mesh>(null);

  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);
  const lastTooltipTs = useRef<number>(0);

  const { camera, size } = useThree();
  const colorMode = useWorkforceStore((s) => s.colorMode);
  const filters = useWorkforceStore((s) => s.filters);
  const selection = useWorkforceStore((s) => s.selection);
  const hoveredEmployeeId = useWorkforceStore((s) => s.hoveredEmployeeId);

  const selectEntity = useWorkforceStore((s) => s.selectEntity);
  const setHoveredEmployeeId = useWorkforceStore((s) => s.setHoveredEmployeeId);
  const setTooltip = useWorkforceStore((s) => s.setTooltip);

  // Shared reusable geometries (disposed cleanly on unmount)
  const torsoGeometry = useMemo(() => new THREE.CylinderGeometry(0.18, 0.31, 1.0, 8), []);
  const headGeometry = useMemo(() => new THREE.IcosahedronGeometry(0.21, 1), []);
  const ringGeometry = useMemo(() => new THREE.PlaneGeometry(1.18, 1.18), []);
  const alertGeometry = useMemo(() => new THREE.OctahedronGeometry(0.15, 0), []);

  const torsoMaterial = useMemo(() => createNodeCoreMaterial(), []);
  const headMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ffffff'),
        roughness: 0.22,
        metalness: 0.45,
        emissive: new THREE.Color('#19223B'),
        emissiveIntensity: 0.42,
      }),
    [],
  );
  const ringMaterial = useMemo(() => createCapacityRingMaterial(reducedMotion), []);
  const alertMaterial = useMemo(() => createConflictBeaconMaterial(), []);

  useEffect(() => {
    ringMaterial.uniforms.uMotionFactor!.value = reducedMotion ? 0 : 1;
  }, [ringMaterial, reducedMotion]);

  useEffect(() => {
    return () => {
      torsoGeometry.dispose();
      headGeometry.dispose();
      ringGeometry.dispose();
      alertGeometry.dispose();
      torsoMaterial.dispose();
      headMaterial.dispose();
      ringMaterial.dispose();
      alertMaterial.dispose();
    };
  }, [
    torsoGeometry,
    headGeometry,
    ringGeometry,
    alertGeometry,
    torsoMaterial,
    headMaterial,
    ringMaterial,
    alertMaterial,
  ]);

  // Evaluate filter flags + alert indices deterministically
  const { matchFlags, alertIndices } = useMemo(() => {
    const flags = new Uint8Array(employees.length);
    const alerts: number[] = [];

    for (let i = 0; i < employees.length; i++) {
      const empNode = employees[i]!;
      const deptName = departmentMap.get(empNode.employee.departmentId)?.department.name;
      const teamName = teamMap.get(empNode.employee.teamId)?.team.name;
      const isMatch = matchesWorkforceFilters(empNode.employee, filters, deptName, teamName);
      flags[i] = isMatch ? 1 : 0;

      if (empNode.employee.visualState === 'OVERALLOCATED') {
        alerts.push(i);
      }
    }

    return { matchFlags: flags, alertIndices: alerts };
  }, [employees, departmentMap, teamMap, filters]);

  // Fast lookup map for imperative selection/hover reticles
  const layoutIndexById = useMemo(() => {
    const map = new Map<string, LayoutEmployeeNode>();
    for (const node of employees) map.set(node.employee.id, node);
    return map;
  }, [employees]);

  // Upload all 4 pooled InstancedMesh transforms & GLSL attributes
  useEffect(() => {
    const torsoMesh = torsoRef.current;
    const headMesh = headRef.current;
    const ringMesh = ringRef.current;
    const alertMesh = alertRef.current;
    if (!torsoMesh || !headMesh || !ringMesh) return;

    const count = employees.length;
    const ringColors = new Float32Array(count * 3);
    const fillRatios = new Float32Array(count);
    const dimAlphas = new Float32Array(count);
    const pulseSpeeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const node = employees[i]!;
      const { employee, position, avatarHeight } = node;
      const deptAccent =
        departmentMap.get(employee.departmentId)?.department.accentColor ?? '#7867FF';
      const isMatch = matchFlags[i] === 1;
      const isSelected = selection?.type === 'EMPLOYEE' && selection.id === employee.id;

      // 1. Avatar Torso/Pedestal
      const torsoH = isMatch ? avatarHeight : avatarHeight * 0.52;
      const torsoXZ = isSelected ? 1.24 : isMatch ? 1.0 : 0.65;
      TEMP_OBJ.position.set(position.x, torsoH / 2 + 0.04, position.z);
      TEMP_OBJ.rotation.set(0, (i * 0.5) % (Math.PI * 2), 0);
      TEMP_OBJ.scale.set(torsoXZ, torsoH, torsoXZ);
      TEMP_OBJ.updateMatrix();
      torsoMesh.setMatrixAt(i, TEMP_OBJ.matrix);

      TEMP_COLOR.set(resolveEmployeePrimaryColor(node, deptAccent, colorMode));
      if (!isMatch) TEMP_COLOR.lerp(new THREE.Color('#172034'), 0.82);
      torsoMesh.setColorAt(i, TEMP_COLOR);

      // 2. Avatar Head/Skill Orb (Color = Primary Skill, Scale = Proficiency 1..5)
      const profScale = 0.78 + employee.primarySkill.proficiency * 0.095;
      const headScale = isSelected ? profScale * 1.2 : isMatch ? profScale : profScale * 0.55;
      TEMP_OBJ.position.set(position.x, torsoH + 0.34, position.z);
      TEMP_OBJ.rotation.set(0, 0, 0);
      TEMP_OBJ.scale.set(headScale, headScale, headScale);
      TEMP_OBJ.updateMatrix();
      headMesh.setMatrixAt(i, TEMP_OBJ.matrix);

      TEMP_COLOR.set(
        employee.onLeave ? '#64748B' : employee.primarySkill.colorHex,
      );
      if (!isMatch) TEMP_COLOR.lerp(new THREE.Color('#172034'), 0.82);
      headMesh.setColorAt(i, TEMP_COLOR);

      // 3. Ground Custom GLSL Workload Ring (Always reflects actual threshold visual color)
      TEMP_OBJ.position.set(position.x, 0.045, position.z);
      TEMP_OBJ.rotation.set(-Math.PI / 2, 0, 0);
      const ringScale = isSelected ? 1.18 : isMatch ? 1.0 : 0.68;
      TEMP_OBJ.scale.set(ringScale, ringScale, 1);
      TEMP_OBJ.updateMatrix();
      ringMesh.setMatrixAt(i, TEMP_OBJ.matrix);

      const stateColor = new THREE.Color(getVisualStateColor(employee.visualState));
      ringColors[i * 3] = stateColor.r;
      ringColors[i * 3 + 1] = stateColor.g;
      ringColors[i * 3 + 2] = stateColor.b;
      fillRatios[i] = Math.min(1, Math.max(0.06, employee.workloadPct / 100));
      dimAlphas[i] = isMatch ? 1.0 : 0.16;
      pulseSpeeds[i] = employee.visualState === 'OVERALLOCATED' ? 4.4 : 0;
    }

    torsoMesh.instanceMatrix.needsUpdate = true;
    if (torsoMesh.instanceColor) torsoMesh.instanceColor.needsUpdate = true;
    torsoMesh.computeBoundingSphere();

    headMesh.instanceMatrix.needsUpdate = true;
    if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
    headMesh.computeBoundingSphere();

    ringMesh.instanceMatrix.needsUpdate = true;
    ringGeometry.setAttribute('aRingColor', new THREE.InstancedBufferAttribute(ringColors, 3));
    ringGeometry.setAttribute('aFillRatio', new THREE.InstancedBufferAttribute(fillRatios, 1));
    ringGeometry.setAttribute('aDimAlpha', new THREE.InstancedBufferAttribute(dimAlphas, 1));
    ringGeometry.setAttribute('aPulseSpeed', new THREE.InstancedBufferAttribute(pulseSpeeds, 1));
    ringMesh.computeBoundingSphere();

    // 4. Overallocated Crimson Alert Beacons
    if (alertMesh) {
      for (let a = 0; a < alertIndices.length; a++) {
        const empIdx = alertIndices[a]!;
        const node = employees[empIdx]!;
        const isMatch = matchFlags[empIdx] === 1;
        const torsoH = isMatch ? node.avatarHeight : node.avatarHeight * 0.52;
        TEMP_OBJ.position.set(node.position.x, torsoH + 0.85, node.position.z);
        TEMP_OBJ.rotation.set(0, a * 0.4, 0);
        const s = isMatch ? 1.05 : 0.32;
        TEMP_OBJ.scale.set(s, s, s);
        TEMP_OBJ.updateMatrix();
        alertMesh.setMatrixAt(a, TEMP_OBJ.matrix);
      }
      alertMesh.instanceMatrix.needsUpdate = true;
      alertMesh.computeBoundingSphere();
    }
  }, [employees, departmentMap, matchFlags, alertIndices, colorMode, selection, ringGeometry]);

  // Imperative frame updates: GLSL clock + distance LOD + hover/selection reticles
  useFrame((state, delta) => {
    if (!reducedMotion && ringMaterial.uniforms.uTime) {
      ringMaterial.uniforms.uTime.value += Math.min(delta, 0.05);
    }

    // Distance-based LOD: hide avatar heads at extreme macro distance to save vertices
    if (headRef.current) {
      const camDist = camera.position.length();
      headRef.current.visible = camDist < 72;
    }

    const elapsed = state.clock.elapsedTime;

    if (hoverRingRef.current) {
      const hovered = hoveredEmployeeId ? layoutIndexById.get(hoveredEmployeeId) : undefined;
      if (hovered) {
        hoverRingRef.current.visible = true;
        hoverRingRef.current.position.set(hovered.position.x, 0.075, hovered.position.z);
        const s = reducedMotion ? 1.04 : 1.04 + Math.sin(elapsed * 4.2) * 0.06;
        hoverRingRef.current.scale.set(s, s, 1);
      } else {
        hoverRingRef.current.visible = false;
      }
    }

    if (selectRingRef.current) {
      const selectedNode =
        selection?.type === 'EMPLOYEE' ? layoutIndexById.get(selection.id) : undefined;
      if (selectedNode) {
        selectRingRef.current.visible = true;
        selectRingRef.current.position.set(selectedNode.position.x, 0.095, selectedNode.position.z);
        if (!reducedMotion) {
          selectRingRef.current.rotation.z = elapsed * 0.85;
        }
      } else {
        selectRingRef.current.visible = false;
      }
    }
  });

  const emitTooltip = (node: LayoutEmployeeNode) => {
    const { employee, position, avatarHeight } = node;
    TEMP_VEC3.set(position.x, avatarHeight + 0.72, position.z).project(camera);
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

  const handlePointerMove = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    if (event.instanceId === undefined) return;
    const node = employees[event.instanceId];
    if (!node) return;

    const now = performance.now();
    if (hoveredEmployeeId !== node.employee.id || now - lastTooltipTs.current > 32) {
      lastTooltipTs.current = now;
      if (hoveredEmployeeId !== node.employee.id) {
        setHoveredEmployeeId(node.employee.id);
        document.body.style.cursor = 'pointer';
      }
      emitTooltip(node);
    }
  };

  const handlePointerOut = () => {
    setHoveredEmployeeId(null);
    setTooltip(null);
    document.body.style.cursor = 'auto';
  };

  const handlePointerDown = (event: ThreeEvent<PointerEvent>) => {
    pointerDownPos.current = { x: event.clientX, y: event.clientY };
  };

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (pointerDownPos.current) {
      const dist = Math.hypot(
        event.clientX - pointerDownPos.current.x,
        event.clientY - pointerDownPos.current.y,
      );
      if (dist > 5) return;
    }
    if (event.instanceId === undefined) return;
    const node = employees[event.instanceId];
    if (!node) return;
    // Single click selects employee & opens synchronized Employee Detail Panel
    selectEntity({ type: 'EMPLOYEE', id: node.employee.id }, false);
  };

  const handleDoubleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.instanceId === undefined) return;
    const node = employees[event.instanceId];
    if (!node) return;
    // Double click selects AND smoothly focuses camera directly on employee
    selectEntity({ type: 'EMPLOYEE', id: node.employee.id }, true);
  };

  return (
    <group name="instanced-workforce-avatars">
      {/* 1. Instanced Avatar Torsos (1 Draw Call) */}
      <instancedMesh
        ref={torsoRef}
        key={`wf-torsos-${employees.length}`}
        args={[torsoGeometry, torsoMaterial, employees.length]}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
      />

      {/* 2. Instanced Avatar Skill/Proficiency Orbs (1 Draw Call) */}
      <instancedMesh
        ref={headRef}
        key={`wf-heads-${employees.length}`}
        args={[headGeometry, headMaterial, employees.length]}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onPointerDown={handlePointerDown}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
      />

      {/* 3. Instanced GLSL Radial Workload & Availability Rings (1 Draw Call) */}
      <instancedMesh
        ref={ringRef}
        key={`wf-rings-${employees.length}`}
        args={[ringGeometry, ringMaterial, employees.length]}
      />

      {/* 4. Instanced Overallocated Beacons (1 Draw Call) */}
      {alertIndices.length > 0 && (
        <instancedMesh
          ref={alertRef}
          key={`wf-alerts-${alertIndices.length}`}
          args={[alertGeometry, alertMaterial, alertIndices.length]}
        />
      )}

      {/* Imperative Hover Halo */}
      <mesh ref={hoverRingRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.66, 0.78, 32]} />
        <meshBasicMaterial
          color="#25D9E8"
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* Imperative Selection Reticle */}
      <mesh ref={selectRingRef} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.78, 0.96, 6]} />
        <meshBasicMaterial
          color="#7867FF"
          transparent
          opacity={0.96}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
