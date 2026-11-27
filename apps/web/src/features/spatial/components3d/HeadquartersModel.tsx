import { Suspense, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useBlenderAssetManifest } from '../assets/assetManifest';

interface HeadquartersModelProps {
  position?: [number, number, number];
  scale?: number;
  selected?: boolean;
  reducedMotion?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
}

function BlenderHeadquartersGlb({ url }: { url: string }) {
  const gltf = useGLTF(url);
  const scene = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  return <primitive object={scene} />;
}

/**
 * Futuristic Corporate Headquarters Architectural Spire:
 * Terraced dark titanium command decks, 6 brushed aluminum exoskeleton ribs,
 * tapered hexagonal smoked glass atrium, holographic data conduit,
 * counter-rotating polished metal observation rings & illuminated spire crystal.
 */
function ProceduralHeadquartersSpire({
  selected,
  reducedMotion,
}: {
  selected: boolean;
  reducedMotion: boolean;
}) {
  const outerRingRef = useRef<THREE.Mesh>(null);
  const obsRingRef = useRef<THREE.Mesh>(null);
  const crownRef = useRef<THREE.Mesh>(null);

  const fins = useMemo(() => {
    return Array.from({ length: 6 }, (_, i) => {
      const angle = (i / 6) * Math.PI * 2;
      return {
        angle,
        x: Math.cos(angle) * 1.56,
        z: Math.sin(angle) * 1.56,
      };
    });
  }, []);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    if (outerRingRef.current) outerRingRef.current.rotation.z = t * 0.14;
    if (obsRingRef.current) {
      obsRingRef.current.rotation.z = -t * 0.24;
      obsRingRef.current.rotation.x = Math.PI / 2 + Math.sin(t * 0.65) * 0.06;
    }
    if (crownRef.current) {
      crownRef.current.rotation.y = t * 0.38;
      crownRef.current.position.y = 6.35 + Math.sin(t * 1.5) * 0.14;
    }
  });

  return (
    <group name="procedural-corporate-headquarters">
      {/* 1. Terraced Dark Titanium Plinths */}
      <mesh position={[0, 0.1, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[4.2, 4.55, 0.2, 48]} />
        <meshPhysicalMaterial color="#0C1423" metalness={0.88} roughness={0.28} clearcoat={0.35} envMapIntensity={1.4} />
      </mesh>
      <mesh position={[0, 0.32, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[3.15, 3.45, 0.24, 48]} />
        <meshPhysicalMaterial color="#111C30" metalness={0.86} roughness={0.24} clearcoat={0.4} envMapIntensity={1.45} />
      </mesh>
      <mesh position={[0, 0.54, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[2.15, 2.38, 0.2, 36]} />
        <meshPhysicalMaterial color="#9BB0CA" metalness={0.94} roughness={0.22} clearcoat={0.25} envMapIntensity={1.55} />
      </mesh>

      {/* 2. Recessed Emissive Perimeter Halos */}
      <mesh ref={outerRingRef} position={[0, 0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.12, 4.28, 64]} />
        <meshBasicMaterial color={selected ? '#4ADFFF' : '#8B7CFF'} transparent opacity={0.85} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.45, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[3.1, 0.032, 12, 64]} />
        <meshBasicMaterial color="#4ADFFF" toneMapped={false} />
      </mesh>

      {/* 3. Tapered Hexagonal Smoked Architectural Glass Atrium */}
      <mesh position={[0, 3.15, 0]} castShadow>
        <cylinderGeometry args={[0.88, 1.55, 5.1, 6]} />
        <meshPhysicalMaterial
          color="#0B1930"
          metalness={0.14}
          roughness={0.07}
          clearcoat={1.0}
          clearcoatRoughness={0.05}
          reflectivity={0.95}
          envMapIntensity={2.0}
          transparent
          opacity={0.56}
        />
      </mesh>

      {/* 4. Internal Translucent Holographic Data Conduit Column */}
      <mesh position={[0, 3.15, 0]}>
        <cylinderGeometry args={[0.26, 0.42, 4.85, 24]} />
        <meshBasicMaterial color="#4ADFFF" transparent opacity={0.24} depthWrite={false} toneMapped={false} />
      </mesh>

      {/* 5. 6 Brushed Aluminum Exoskeleton Structural Ribs */}
      {fins.map((f, idx) => (
        <mesh
          key={idx}
          position={[f.x, 3.05, f.z]}
          rotation={[0, -f.angle, 0.11]}
          castShadow
        >
          <boxGeometry args={[0.13, 5.3, 0.34]} />
          <meshPhysicalMaterial
            color="#B8C7DB"
            metalness={0.94}
            roughness={0.2}
            clearcoat={0.3}
            envMapIntensity={1.65}
          />
        </mesh>
      ))}

      {/* 6. Polished Metal Observation Gimbal Ring */}
      <mesh ref={obsRingRef} position={[0, 4.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.05, 0.075, 16, 64]} />
        <meshPhysicalMaterial
          color="#DCE7F5"
          metalness={0.98}
          roughness={0.08}
          clearcoat={0.55}
          envMapIntensity={1.8}
        />
      </mesh>

      {/* 7. Illuminated Architectural Spire Crown Crystal */}
      <mesh ref={crownRef} position={[0, 6.35, 0]} scale={[0.82, 1.35, 0.82]}>
        <octahedronGeometry args={[0.76, 0]} />
        <meshPhysicalMaterial
          color="#8B7CFF"
          emissive="#8B7CFF"
          emissiveIntensity={1.15}
          metalness={0.78}
          roughness={0.14}
          clearcoat={0.8}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

export function HeadquartersModel({
  position = [0, 0, 0],
  scale = 1,
  selected = false,
  reducedMotion = false,
  onClick,
  onDoubleClick,
}: HeadquartersModelProps) {
  const manifest = useBlenderAssetManifest();
  const hqEntry = manifest.assets.headquarters;
  const useRealGlb = manifest.exported && hqEntry?.available;

  return (
    <group
      position={position}
      scale={scale}
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
      onDoubleClick={(e) => {
        if (!onDoubleClick) return;
        e.stopPropagation();
        onDoubleClick();
      }}
    >
      {useRealGlb ? (
        <Suspense fallback={<ProceduralHeadquartersSpire selected={selected} reducedMotion={reducedMotion} />}>
          <BlenderHeadquartersGlb url={hqEntry.url} />
        </Suspense>
      ) : (
        <ProceduralHeadquartersSpire selected={selected} reducedMotion={reducedMotion} />
      )}
    </group>
  );
}
