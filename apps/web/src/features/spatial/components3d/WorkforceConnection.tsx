import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export interface ConnectionArcDescriptor {
  start: [number, number, number];
  end: [number, number, number];
  color: string;
}

interface WorkforceConnectionProps {
  arcs: readonly ConnectionArcDescriptor[];
  opacity?: number;
  reducedMotion?: boolean;
}

const TEMP_OBJ = new THREE.Object3D();
const TEMP_COL = new THREE.Color();

/**
 * Curved 3D quadratic Bézier energy conduits with GPU-instanced traveling light pulses
 * linking employees to their allocated projects & headquarters.
 */
export function WorkforceConnection({
  arcs,
  opacity = 0.52,
  reducedMotion = false,
}: WorkforceConnectionProps) {
  const pulsesRef = useRef<THREE.InstancedMesh>(null);

  const { lineGeometry, curves } = useMemo(() => {
    const segments = 16;
    const positions = new Float32Array(arcs.length * segments * 2 * 3);
    const colors = new Float32Array(arcs.length * segments * 2 * 3);
    const builtCurves: Array<{ curve: THREE.QuadraticBezierCurve3; color: string; offset: number }> = [];

    let idx = 0;
    arcs.forEach((arc, arcIdx) => {
      const s = new THREE.Vector3(...arc.start);
      const e = new THREE.Vector3(...arc.end);
      const mid = s.clone().add(e).multiplyScalar(0.5);
      mid.y += Math.max(1.8, s.distanceTo(e) * 0.22);

      const curve = new THREE.QuadraticBezierCurve3(s, mid, e);
      builtCurves.push({ curve, color: arc.color, offset: (arcIdx * 0.173) % 1 });
      const pts = curve.getPoints(segments);
      TEMP_COL.set(arc.color);

      for (let i = 0; i < segments; i++) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        positions[idx] = a.x;
        positions[idx + 1] = a.y;
        positions[idx + 2] = a.z;
        colors[idx] = TEMP_COL.r;
        colors[idx + 1] = TEMP_COL.g;
        colors[idx + 2] = TEMP_COL.b;
        idx += 3;

        positions[idx] = b.x;
        positions[idx + 1] = b.y;
        positions[idx + 2] = b.z;
        colors[idx] = TEMP_COL.r;
        colors[idx + 1] = TEMP_COL.g;
        colors[idx + 2] = TEMP_COL.b;
        idx += 3;
      }
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return { lineGeometry: geo, curves: builtCurves };
  }, [arcs]);

  const pulseGeo = useMemo(() => new THREE.SphereGeometry(0.085, 8, 8), []);
  const pulseMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      lineGeometry.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
    };
  }, [lineGeometry, pulseGeo, pulseMat]);

  useEffect(() => {
    const mesh = pulsesRef.current;
    if (!mesh) return;
    curves.forEach((c, i) => {
      TEMP_COL.set(c.color);
      mesh.setColorAt(i, TEMP_COL);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [curves]);

  useFrame((state) => {
    const mesh = pulsesRef.current;
    if (!mesh || curves.length === 0) return;
    const t = reducedMotion ? 0.5 : state.clock.elapsedTime * 0.28;
    for (let i = 0; i < curves.length; i++) {
      const item = curves[i]!;
      const u = (t + item.offset) % 1;
      const pt = item.curve.getPoint(u);
      TEMP_OBJ.position.copy(pt);
      const scale = Math.sin(u * Math.PI) * 1.15;
      TEMP_OBJ.scale.setScalar(Math.max(0.25, scale));
      TEMP_OBJ.updateMatrix();
      mesh.setMatrixAt(i, TEMP_OBJ.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  if (arcs.length === 0) return null;

  return (
    <group name="workforce-connections">
      <lineSegments geometry={lineGeometry}>
        <lineBasicMaterial vertexColors transparent opacity={opacity} depthWrite={false} />
      </lineSegments>
      <instancedMesh
        ref={pulsesRef}
        key={`pulses-${curves.length}`}
        args={[pulseGeo, pulseMat, curves.length]}
      />
    </group>
  );
}
