import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { createHorizonGridMaterial } from '../materials/materialLibrary';

interface SpatialHorizonGridProps {
  reducedMotion: boolean;
}

export function SpatialHorizonGrid({ reducedMotion }: SpatialHorizonGridProps) {
  const material = useMemo(() => createHorizonGridMaterial(reducedMotion), []);

  useEffect(() => {
    material.uniforms.uMotionFactor!.value = reducedMotion ? 0 : 1;
  }, [material, reducedMotion]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  useFrame((_, delta) => {
    if (!reducedMotion && material.uniforms.uTime) {
      material.uniforms.uTime.value += Math.min(delta, 0.05);
    }
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} material={material} receiveShadow={false}>
      <planeGeometry args={[220, 220, 1, 1]} />
    </mesh>
  );
}
