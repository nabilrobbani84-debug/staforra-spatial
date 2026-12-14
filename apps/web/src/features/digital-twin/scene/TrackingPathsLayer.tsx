import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useDigitalTwinStore } from '../stores/digitalTwinStore';
import type {
  AllocationConduit3D,
  DigitalTwinBuildingModel,
  FloorFilter,
  TrajectoryNodeAnchor,
  TrajectoryPathDef,
} from '../types/digitalTwin.types';
import { FLOOR_HEIGHT } from '../types/digitalTwin.types';
import { STATUS_COLORS } from '../adapters/spatialBuildingAdapter';

const DOTS_PER_PATH = 34;

function sampleMultiFloorPath(
  nodes: readonly TrajectoryNodeAnchor[],
  t: number,
  floorYs: readonly number[],
  outVec: THREE.Vector3,
  ptsScratch: THREE.Vector3[],
): THREE.Vector3 {
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i]!;
    ptsScratch[i]!.set(n.x, (floorYs[n.floor] ?? n.floor * FLOOR_HEIGHT) + n.y, n.z);
  }

  let totalLen = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    totalLen += ptsScratch[i]!.distanceTo(ptsScratch[i + 1]!);
  }
  const targetDist = Math.max(0, Math.min(1, t)) * totalLen;
  let acc = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    const segLen = ptsScratch[i]!.distanceTo(ptsScratch[i + 1]!);
    if (acc + segLen >= targetDist || i === nodes.length - 2) {
      const localT = segLen > 0.0001 ? (targetDist - acc) / segLen : 0;
      return outVec.lerpVectors(ptsScratch[i]!, ptsScratch[i + 1]!, localT);
    }
    acc += segLen;
  }
  return outVec.copy(ptsScratch[0]!);
}

interface TrackingPathsLayerProps {
  readonly paths: readonly TrajectoryPathDef[];
  readonly conduits: readonly AllocationConduit3D[];
  readonly model: DigitalTwinBuildingModel;
  readonly activeFloor: FloorFilter;
  readonly floorGroupRefs: React.MutableRefObject<(THREE.Group | null)[]>;
  readonly avatarWorldPosRef: React.MutableRefObject<Map<string, THREE.Vector3>>;
  readonly reducedMotion: boolean;
}

export function TrackingPathsLayer({
  paths,
  conduits,
  model,
  activeFloor,
  floorGroupRefs,
  avatarWorldPosRef,
  reducedMotion,
}: TrackingPathsLayerProps) {
  const showPaths = useDigitalTwinStore((s) => s.layers.trackingPaths);
  const showAllocations = useDigitalTwinStore((s) => s.layers.allocations);
  const isPlaying = useDigitalTwinStore((s) => s.isPlaying);
  const selected = useDigitalTwinStore((s) => s.selected);

  const simElapsedRef = useRef(0);
  const dotInstancedRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const pulseGroupRefs = useRef<(THREE.Group | null)[][]>([]);
  const conduitMeshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const conduitPulseRefs = useRef<(THREE.Mesh | null)[]>([]);
  const selectionBeaconRef = useRef<THREE.Group>(null);
  const selectionOuterMatRef = useRef<THREE.MeshBasicMaterial>(null);

  const dummyObj = useMemo(() => new THREE.Object3D(), []);
  const sampleOut = useMemo(() => new THREE.Vector3(), []);
  const ptsScratch = useMemo(() => Array.from({ length: 12 }, () => new THREE.Vector3()), []);
  const floorYs = useMemo(() => [0, FLOOR_HEIGHT, FLOOR_HEIGHT * 2], []);

  const sharedGeos = useMemo(
    () => ({
      dot: new THREE.SphereGeometry(0.068, 8, 8),
      pulseCore: new THREE.SphereGeometry(0.145, 12, 12),
      pulseHalo: new THREE.SphereGeometry(0.24, 12, 12),
      conduitBead: new THREE.SphereGeometry(0.11, 10, 10),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      Object.values(sharedGeos).forEach((g) => g.dispose());
    };
  }, [sharedGeos]);

  // Precompute static line geometries for allocation conduits (updated dynamically on explode)
  const conduitCurves = useMemo(() => {
    return conduits.map((c) => {
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(...c.startLocal),
        new THREE.Vector3(0, 2, 0),
        new THREE.Vector3(...c.endLocal),
      );
      const pts = curve.getPoints(24);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      return { conduit: c, curve, geo };
    });
  }, [conduits]);

  useEffect(() => {
    return () => {
      conduitCurves.forEach((cc) => cc.geo.dispose());
    };
  }, [conduitCurves]);

  const lastExplodeYRef = useRef(-1);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (isPlaying && !reducedMotion) {
      simElapsedRef.current += dt;
    }
    const elapsed = simElapsedRef.current;

    for (let i = 0; i < 3; i++) {
      floorYs[i] = floorGroupRefs.current[i]?.position.y ?? i * FLOOR_HEIGHT;
    }

    // 1. Update Dotted Multi-Floor Trajectory Paths & Traveling Light Beads
    if (showPaths) {
      paths.forEach((p, pIdx) => {
        const inst = dotInstancedRefs.current[pIdx];
        if (inst) {
          const march = reducedMotion ? 0 : (elapsed * 0.04) % (1 / DOTS_PER_PATH);
          for (let i = 0; i < DOTS_PER_PATH; i++) {
            const t = (i / DOTS_PER_PATH + march) % 1;
            sampleMultiFloorPath(p.nodes, t, floorYs, sampleOut, ptsScratch);
            dummyObj.position.copy(sampleOut);
            dummyObj.scale.setScalar(1);
            dummyObj.updateMatrix();
            inst.setMatrixAt(i, dummyObj.matrix);
          }
          inst.instanceMatrix.needsUpdate = true;
        }

        const pGroups = pulseGroupRefs.current[pIdx];
        if (pGroups) {
          for (let k = 0; k < 2; k++) {
            const pg = pGroups[k];
            if (!pg) continue;
            const offset = k * 0.5 + pIdx * 0.17;
            const t = (elapsed * p.speed + offset) % 1;
            sampleMultiFloorPath(p.nodes, t, floorYs, sampleOut, ptsScratch);
            pg.position.copy(sampleOut);
          }
        }
      });
    }

    // 2. Update 3D Resource Allocation Conduits (synced live to floor Y offsets)
    if (showAllocations) {
      const yKey = Math.round((floorYs[1] ?? 0) * 100);
      const needsGeomSync = yKey !== lastExplodeYRef.current;
      if (needsGeomSync) lastExplodeYRef.current = yKey;

      conduitCurves.forEach((item, idx) => {
        const { conduit, curve, geo } = item;
        const y1 = (floorYs[conduit.startFloor] ?? 0) + conduit.startLocal[1];
        const y2 = (floorYs[conduit.endFloor] ?? 0) + conduit.endLocal[1];

        curve.v0.set(conduit.startLocal[0], y1, conduit.startLocal[2]);
        curve.v2.set(conduit.endLocal[0], y2, conduit.endLocal[2]);
        const archLift = 1.65 + Math.abs(conduit.endFloor - conduit.startFloor) * 0.55;
        curve.v1.set(
          (curve.v0.x + curve.v2.x) * 0.5,
          Math.max(y1, y2) + archLift,
          (curve.v0.z + curve.v2.z) * 0.5,
        );

        if (needsGeomSync) {
          const posAttr = geo.attributes.position as THREE.BufferAttribute;
          const pts = curve.getPoints(24);
          for (let i = 0; i < pts.length; i++) {
            posAttr.setXYZ(i, pts[i]!.x, pts[i]!.y, pts[i]!.z);
          }
          posAttr.needsUpdate = true;
        }

        const pulseMesh = conduitPulseRefs.current[idx];
        if (pulseMesh) {
          const t = reducedMotion ? 0.5 : (elapsed * 0.24 + idx * 0.13) % 1;
          curve.getPoint(t, sampleOut);
          pulseMesh.position.copy(sampleOut);
        }
      });
    }

    // 3. Update 3D Selection Beacon Ring (tracks moving avatars + exploded floor heights live!)
    const beacon = selectionBeaconRef.current;
    if (beacon) {
      if (!selected) {
        beacon.visible = false;
      } else if (selected.type === 'EMPLOYEE') {
        const av = model.avatarById.get(selected.id);
        const visibleOnFloor = av && (activeFloor === 'ALL' || activeFloor === av.floor);
        if (av && visibleOnFloor) {
          const liveWorld = avatarWorldPosRef.current.get(av.id);
          const bx = liveWorld ? liveWorld.x : av.x;
          const by = liveWorld ? liveWorld.y + 0.06 : (floorYs[av.floor] ?? 0) + 0.06;
          const bz = liveWorld ? liveWorld.z : av.z;
          beacon.visible = true;
          beacon.position.set(bx, by, bz);
          beacon.scale.setScalar(0.95);
          beacon.rotation.y = reducedMotion ? 0 : elapsed * 1.45;
          if (selectionOuterMatRef.current) {
            selectionOuterMatRef.current.color.set(STATUS_COLORS[av.status].ring);
          }
        } else {
          beacon.visible = false;
        }
      } else {
        const zn = model.zoneById.get(selected.id);
        const visibleOnFloor = zn && (activeFloor === 'ALL' || activeFloor === zn.floor);
        if (zn && visibleOnFloor) {
          beacon.visible = true;
          beacon.position.set(zn.x, (floorYs[zn.floor] ?? 0) + 0.075, zn.z);
          beacon.scale.setScalar(1.85);
          beacon.rotation.y = reducedMotion ? 0 : elapsed * 1.1;
          if (selectionOuterMatRef.current) {
            selectionOuterMatRef.current.color.set(STATUS_COLORS[zn.status].ring);
          }
        } else {
          beacon.visible = false;
        }
      }
    }
  });

  return (
    <group>
      {/* Layer 1: Multi-Floor Dotted Trajectory Paths */}
      {showPaths &&
        paths.map((p, pIdx) => {
          const pathVisible =
            activeFloor === 'ALL' || p.nodes.some((n) => n.floor === activeFloor);
          if (!pathVisible) return null;
          return (
            <group key={p.id}>
              <instancedMesh
                ref={(el) => {
                  dotInstancedRefs.current[pIdx] = el;
                }}
                args={[sharedGeos.dot, undefined, DOTS_PER_PATH]}
                frustumCulled={false}
              >
                <meshBasicMaterial color={p.colorHex} transparent opacity={0.86} />
              </instancedMesh>

              {[0, 1].map((k) => (
                <group
                  key={k}
                  ref={(el) => {
                    if (!pulseGroupRefs.current[pIdx]) pulseGroupRefs.current[pIdx] = [];
                    pulseGroupRefs.current[pIdx]![k] = el;
                  }}
                >
                  <mesh geometry={sharedGeos.pulseCore}>
                    <meshBasicMaterial color="#ffffff" transparent opacity={0.98} />
                  </mesh>
                  <mesh geometry={sharedGeos.pulseHalo}>
                    <meshBasicMaterial color={p.colorHex} transparent opacity={0.42} />
                  </mesh>
                </group>
              ))}
            </group>
          );
        })}

      {/* Layer 6: Resource Allocation Conduits linking Live PostgreSQL Employees & Projects */}
      {showAllocations &&
        conduitCurves.map((item, idx) => {
          const { conduit, geo } = item;
          const matchesFloor =
            activeFloor === 'ALL' ||
            conduit.startFloor === activeFloor ||
            conduit.endFloor === activeFloor;
          if (!matchesFloor) return null;

          const isHighlighted =
            selected?.type === 'EMPLOYEE' && selected.id === conduit.employeeId;

          return (
            <group key={conduit.id}>
              <lineSegments
                ref={(el) => {
                  conduitMeshRefs.current[idx] = el as unknown as THREE.Mesh | null;
                }}
                geometry={geo}
              >
                <lineBasicMaterial
                  color={conduit.colorHex}
                  transparent
                  opacity={isHighlighted ? 0.92 : 0.34}
                />
              </lineSegments>
              <mesh
                ref={(el) => {
                  conduitPulseRefs.current[idx] = el;
                }}
                geometry={sharedGeos.conduitBead}
              >
                <meshBasicMaterial
                  color={conduit.colorHex}
                  transparent
                  opacity={isHighlighted ? 1 : 0.72}
                />
              </mesh>
            </group>
          );
        })}

      {/* Pulsing Rotating 3D Selection Beacon Ring */}
      <group ref={selectionBeaconRef} visible={false}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.85, 1.04, 40]} />
          <meshBasicMaterial
            ref={selectionOuterMatRef}
            color="#38bdf8"
            transparent
            opacity={0.92}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.65, 40]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.78} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}
