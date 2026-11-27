import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface ParticleSystemProps {
  count?: number;
  radius?: number;
  height?: number;
  color?: string;
  reducedMotion?: boolean;
}

/**
 * Lightweight GPU-friendly rising telemetry particle stream & spatial dust field.
 */
export function ParticleSystem({
  count = 140,
  radius = 28,
  height = 16,
  color = '#4ADFFF',
  reducedMotion = false,
}: ParticleSystemProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry, speeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const spds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Deterministic Halton-like distribution
      const angle = (i * 2.3999632) % (Math.PI * 2);
      const r = Math.sqrt(((i * 0.6180339) % 1)) * radius;
      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = ((i * 0.381966) % 1) * height + 0.5;
      positions[i * 3 + 2] = Math.sin(angle) * r;
      spds[i] = 0.25 + ((i * 17) % 10) * 0.045;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { geometry: geo, speeds: spds };
  }, [count, radius, height]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame((_, delta) => {
    if (reducedMotion || !pointsRef.current) return;
    const dt = Math.min(delta, 0.05);
    const pos = geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < count; i++) {
      let y = arr[i * 3 + 1]! + speeds[i]! * dt;
      if (y > height + 0.5) y = 0.5;
      arr[i * 3 + 1] = y;
    }
    pos.needsUpdate = true;
    pointsRef.current.rotation.y += dt * 0.025;
  });

  return (
    <points ref={pointsRef} geometry={geometry} name="spatial-particle-system">
      <pointsMaterial
        color={color}
        size={0.14}
        transparent
        opacity={0.45}
        sizeAttenuation
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
