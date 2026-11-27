import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { useBlenderAssetManifest } from '../assets/assetManifest';
import { CapacityRing } from './CapacityRing';

export type AvatarAnimationState = 'Idle' | 'Walking' | 'Working' | 'Greeting' | 'Selection';

export interface EmployeeAvatarProps {
  employeeId: string;
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
  accentColor: string;
  skillColor?: string;
  utilizationPct: number;
  variant?: 'male' | 'female';
  animationState?: AvatarAnimationState;
  selected?: boolean;
  hovered?: boolean;
  dimmed?: boolean;
  overallocated?: boolean;
  reducedMotion?: boolean;
  showCapacityRing?: boolean;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  onDoubleClick?: (e: ThreeEvent<MouseEvent>) => void;
  onPointerOver?: (e: ThreeEvent<PointerEvent>) => void;
  onPointerOut?: (e: ThreeEvent<PointerEvent>) => void;
}

/**
 * Loads real Blender-exported rigged GLB character + drives its NLA animation clips
 * (`Idle`, `Walking`, `Working`, `Greeting`, `Selection`) through THREE.AnimationMixer.
 */
function BlenderGlbAvatar({
  url,
  animationState,
  reducedMotion,
}: {
  url: string;
  animationState: AvatarAnimationState;
  reducedMotion: boolean;
}) {
  const gltf = useGLTF(url);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);

  const clonedScene = useMemo(() => {
    const clone = gltf.scene.clone(true);
    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return clone;
  }, [gltf.scene]);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(clonedScene);
    mixerRef.current = mixer;
    return () => {
      mixer.stopAllAction();
      mixerRef.current = null;
    };
  }, [clonedScene]);

  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || gltf.animations.length === 0) return;

    const clip =
      gltf.animations.find((a) => a.name.toLowerCase() === animationState.toLowerCase()) ??
      gltf.animations[0];
    if (!clip) return;

    const nextAction = mixer.clipAction(clip);
    if (activeActionRef.current && activeActionRef.current !== nextAction) {
      activeActionRef.current.fadeOut(0.28);
    }
    nextAction.reset().fadeIn(0.28).play();
    activeActionRef.current = nextAction;
  }, [animationState, gltf.animations]);

  useFrame((_, delta) => {
    if (!reducedMotion && mixerRef.current) {
      mixerRef.current.update(Math.min(delta, 0.05));
    }
  });

  return <primitive object={clonedScene} />;
}

/**
 * High-Craft Articulated PBR Executive Humanoid Avatar (Temporary Procedural Fallback
 * active when Blender GLBs have not yet been exported). Matches exact proportions,
 * executive business attire, and all 5 named animation states.
 */
function ProceduralExecutiveAvatar({
  employeeId,
  accentColor,
  skillColor,
  variant,
  animationState,
  selected,
  dimmed,
  reducedMotion,
}: {
  employeeId: string;
  accentColor: string;
  skillColor: string;
  variant: 'male' | 'female';
  animationState: AvatarAnimationState;
  selected: boolean;
  dimmed: boolean;
  reducedMotion: boolean;
}) {
  const chestRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftForearmRef = useRef<THREE.Group>(null);
  const rightForearmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  // Deterministic subtle executive wardrobe & skin tone diversity from employeeId
  const hash = useMemo(() => {
    let h = 0;
    for (let i = 0; i < employeeId.length; i++) h = (h * 31 + employeeId.charCodeAt(i)) >>> 0;
    return h;
  }, [employeeId]);

  const phaseOffset = (hash % 628) / 100;
  const suitColors = ['#10192B', '#182438', '#151C2E', '#1D2538'];
  const skinColors = ['#D2A68C', '#B8896D', '#E0B9A0', '#8F6249'];
  const hairColors = ['#111520', '#231D1A', '#3B2F27', '#1C2230'];

  const suitHex = dimmed ? '#121A2B' : suitColors[hash % suitColors.length]!;
  const skinHex = dimmed ? '#475569' : skinColors[(hash >> 2) % skinColors.length]!;
  const hairHex = hairColors[(hash >> 4) % hairColors.length]!;
  const shoulderW = variant === 'female' ? 0.20 : 0.235;
  const waistW = variant === 'female' ? 0.145 : 0.175;

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime + phaseOffset;

    if (chestRef.current) {
      const breath = Math.sin(t * 1.8) * 0.015;
      chestRef.current.position.y = 1.12 + (animationState === 'Selection' ? 0.03 + Math.sin(t * 3) * 0.015 : breath);
      chestRef.current.rotation.x = animationState === 'Working' ? 0.1 : Math.sin(t * 1.5) * 0.02;
    }

    if (headRef.current) {
      headRef.current.rotation.y =
        animationState === 'Greeting'
          ? Math.sin(t * 3.2) * 0.12
          : animationState === 'Working'
            ? Math.sin(t * 1.2) * 0.08
            : Math.sin(t * 0.85) * 0.14;
      headRef.current.rotation.x = animationState === 'Working' ? 0.16 : Math.sin(t * 1.4) * 0.03;
    }

    if (leftArmRef.current && rightArmRef.current && leftForearmRef.current && rightForearmRef.current) {
      if (animationState === 'Walking') {
        const stride = Math.sin(t * 4.4) * 0.42;
        leftArmRef.current.rotation.set(stride, 0, 0.06);
        rightArmRef.current.rotation.set(-stride, 0, -0.06);
        leftForearmRef.current.rotation.set(-0.22, 0, 0);
        rightForearmRef.current.rotation.set(-0.22, 0, 0);
      } else if (animationState === 'Working') {
        leftArmRef.current.rotation.set(-0.62, 0, -0.14);
        rightArmRef.current.rotation.set(-0.62, 0, 0.14);
        leftForearmRef.current.rotation.set(-0.75 + Math.sin(t * 5.2) * 0.08, 0, 0.18);
        rightForearmRef.current.rotation.set(-0.75 + Math.cos(t * 5.2) * 0.08, 0, -0.18);
      } else if (animationState === 'Greeting') {
        leftArmRef.current.rotation.set(0.08, 0, 0.08);
        leftForearmRef.current.rotation.set(-0.15, 0, 0);
        rightArmRef.current.rotation.set(-2.05, 0, -0.35);
        rightForearmRef.current.rotation.set(-0.35, 0, Math.sin(t * 6.5) * 0.28);
      } else if (animationState === 'Selection') {
        leftArmRef.current.rotation.set(-0.18, 0, 0.16);
        rightArmRef.current.rotation.set(-0.18, 0, -0.16);
        leftForearmRef.current.rotation.set(-0.28, 0, 0);
        rightForearmRef.current.rotation.set(-0.28, 0, 0);
      } else {
        // Idle executive stance
        leftArmRef.current.rotation.set(0.05 + Math.sin(t * 1.4) * 0.03, 0, 0.08);
        rightArmRef.current.rotation.set(0.05 - Math.sin(t * 1.4) * 0.03, 0, -0.08);
        leftForearmRef.current.rotation.set(-0.16, 0, 0);
        rightForearmRef.current.rotation.set(-0.16, 0, 0);
      }
    }

    if (leftLegRef.current && rightLegRef.current) {
      if (animationState === 'Walking') {
        const stride = Math.sin(t * 4.4) * 0.45;
        leftLegRef.current.rotation.x = -stride;
        rightLegRef.current.rotation.x = stride;
      } else {
        leftLegRef.current.rotation.x = 0;
        rightLegRef.current.rotation.x = 0;
      }
    }
  });

  const opacity = dimmed ? 0.32 : 1;
  const transparent = dimmed;

  return (
    <group name={`procedural-avatar-${employeeId}`}>
      {/* Legs & Shoes */}
      <group ref={leftLegRef} position={[0.1, 0.88, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <cylinderGeometry args={[0.068, 0.056, 0.44, 14]} />
          <meshPhysicalMaterial color="#0D1422" metalness={0.22} roughness={0.55} transparent={transparent} opacity={opacity} />
        </mesh>
        <mesh position={[0, -0.62, 0]} castShadow>
          <cylinderGeometry args={[0.054, 0.045, 0.42, 14]} />
          <meshPhysicalMaterial color="#0D1422" metalness={0.22} roughness={0.55} transparent={transparent} opacity={opacity} />
        </mesh>
        <mesh position={[0, -0.84, 0.035]} castShadow>
          <boxGeometry args={[0.09, 0.065, 0.17]} />
          <meshPhysicalMaterial color="#1E293B" metalness={0.75} roughness={0.22} transparent={transparent} opacity={opacity} />
        </mesh>
      </group>

      <group ref={rightLegRef} position={[-0.1, 0.88, 0]}>
        <mesh position={[0, -0.22, 0]} castShadow>
          <cylinderGeometry args={[0.068, 0.056, 0.44, 14]} />
          <meshPhysicalMaterial color="#0D1422" metalness={0.22} roughness={0.55} transparent={transparent} opacity={opacity} />
        </mesh>
        <mesh position={[0, -0.62, 0]} castShadow>
          <cylinderGeometry args={[0.054, 0.045, 0.42, 14]} />
          <meshPhysicalMaterial color="#0D1422" metalness={0.22} roughness={0.55} transparent={transparent} opacity={opacity} />
        </mesh>
        <mesh position={[0, -0.84, 0.035]} castShadow>
          <boxGeometry args={[0.09, 0.065, 0.17]} />
          <meshPhysicalMaterial color="#1E293B" metalness={0.75} roughness={0.22} transparent={transparent} opacity={opacity} />
        </mesh>
      </group>

      {/* Pelvis / Waist */}
      <mesh position={[0, 0.94, 0]} castShadow>
        <cylinderGeometry args={[waistW, waistW * 1.08, 0.2, 16]} />
        <meshPhysicalMaterial color={suitHex} metalness={0.14} roughness={0.58} transparent={transparent} opacity={opacity} />
      </mesh>

      {/* Upper Body Group (Torso + Arms + Head) */}
      <group ref={chestRef} position={[0, 1.12, 0]}>
        {/* Tailored Executive Jacket */}
        <mesh position={[0, 0.16, 0]} scale={[1.05, 1, 0.68]} castShadow>
          <cylinderGeometry args={[shoulderW, waistW, 0.44, 20]} />
          <meshPhysicalMaterial
            color={suitHex}
            metalness={0.18}
            roughness={0.48}
            clearcoat={selected ? 0.45 : 0.15}
            transparent={transparent}
            opacity={opacity}
          />
        </mesh>

        {/* Crisp Executive Shirt & Collar V */}
        <mesh position={[0, 0.21, 0.11]} castShadow>
          <boxGeometry args={[0.11, 0.28, 0.05]} />
          <meshStandardMaterial color="#E6EEF9" roughness={0.5} transparent={transparent} opacity={opacity} />
        </mesh>

        {/* Brushed Aluminum Shoulder Trim / Executive Lapel Accent */}
        <mesh position={[0, 0.35, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.12, 0.014, 10, 24]} />
          <meshPhysicalMaterial
            color={accentColor}
            emissive={accentColor}
            emissiveIntensity={selected ? 1.4 : 0.65}
            roughness={0.2}
            metalness={0.7}
            toneMapped={false}
          />
        </mesh>

        {/* Holographic Chest Telemetry ID Badge */}
        <mesh position={[0.095, 0.24, 0.145]}>
          <boxGeometry args={[0.062, 0.036, 0.012]} />
          <meshBasicMaterial color={skillColor} toneMapped={false} />
        </mesh>

        {/* Left Articulated Arm */}
        <group ref={leftArmRef} position={[shoulderW + 0.035, 0.32, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.044, 0.28, 12]} />
            <meshPhysicalMaterial color={suitHex} metalness={0.16} roughness={0.52} transparent={transparent} opacity={opacity} />
          </mesh>
          <group ref={leftForearmRef} position={[0, -0.28, 0]}>
            <mesh position={[0, -0.12, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.036, 0.24, 12]} />
              <meshPhysicalMaterial color={suitHex} metalness={0.16} roughness={0.52} transparent={transparent} opacity={opacity} />
            </mesh>
            <mesh position={[0, -0.26, 0]}>
              <sphereGeometry args={[0.038, 12, 10]} />
              <meshStandardMaterial color={skinHex} roughness={0.48} transparent={transparent} opacity={opacity} />
            </mesh>
          </group>
        </group>

        {/* Right Articulated Arm */}
        <group ref={rightArmRef} position={[-(shoulderW + 0.035), 0.32, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.044, 0.28, 12]} />
            <meshPhysicalMaterial color={suitHex} metalness={0.16} roughness={0.52} transparent={transparent} opacity={opacity} />
          </mesh>
          <group ref={rightForearmRef} position={[0, -0.28, 0]}>
            <mesh position={[0, -0.12, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.036, 0.24, 12]} />
              <meshPhysicalMaterial color={suitHex} metalness={0.16} roughness={0.52} transparent={transparent} opacity={opacity} />
            </mesh>
            <mesh position={[0, -0.26, 0]}>
              <sphereGeometry args={[0.038, 12, 10]} />
              <meshStandardMaterial color={skinHex} roughness={0.48} transparent={transparent} opacity={opacity} />
            </mesh>
          </group>
        </group>

        {/* Neck & Sculpted Head */}
        <group ref={headRef} position={[0, 0.42, 0]}>
          <mesh position={[0, 0.03, 0]}>
            <cylinderGeometry args={[0.046, 0.052, 0.1, 12]} />
            <meshStandardMaterial color={skinHex} roughness={0.48} transparent={transparent} opacity={opacity} />
          </mesh>
          <mesh position={[0, 0.16, 0]} scale={[0.92, 1.08, 0.96]} castShadow>
            <sphereGeometry args={[0.112, 20, 16]} />
            <meshStandardMaterial color={skinHex} roughness={0.44} transparent={transparent} opacity={opacity} />
          </mesh>
          {/* Styled Hair Cap */}
          <mesh
            position={[0, 0.20, -0.015]}
            scale={variant === 'female' ? [0.98, 1.08, 1.04] : [0.96, 0.82, 0.98]}
          >
            <sphereGeometry args={[0.118, 18, 12]} />
            <meshPhysicalMaterial color={hairHex} roughness={0.35} metalness={0.1} transparent={transparent} opacity={opacity} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export function EmployeeAvatar({
  employeeId,
  position = [0, 0, 0],
  rotationY = 0,
  scale = 1,
  accentColor,
  skillColor = '#4ADFFF',
  utilizationPct,
  variant,
  animationState = 'Idle',
  selected = false,
  hovered = false,
  dimmed = false,
  overallocated = false,
  reducedMotion = false,
  showCapacityRing = true,
  onClick,
  onDoubleClick,
  onPointerOver,
  onPointerOut,
}: EmployeeAvatarProps) {
  const manifest = useBlenderAssetManifest();

  const resolvedVariant: 'male' | 'female' = useMemo(() => {
    if (variant) return variant;
    let sum = 0;
    for (let i = 0; i < employeeId.length; i++) sum += employeeId.charCodeAt(i);
    return sum % 2 === 0 ? 'female' : 'male';
  }, [employeeId, variant]);

  const glbEntry =
    resolvedVariant === 'female' ? manifest.assets.employeeFemale : manifest.assets.employeeMale;
  const useRealGlb = manifest.exported && glbEntry?.available;
  const effectiveAnim: AvatarAnimationState = selected ? 'Selection' : animationState;

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      scale={scale}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onPointerOver={onPointerOver}
      onPointerOut={onPointerOut}
    >
      {/* Subtle Dark Titanium Pedestal Disc */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <cylinderGeometry args={[0.42, 0.48, 0.04, 24]} />
        <meshPhysicalMaterial
          color="#0F1829"
          metalness={0.86}
          roughness={0.28}
          clearcoat={0.35}
        />
      </mesh>

      {showCapacityRing && (
        <CapacityRing
          utilizationPct={utilizationPct}
          colorHex={accentColor}
          radius={0.58}
          selected={selected}
          hovered={hovered}
          reducedMotion={reducedMotion}
          position={[0, 0.042, 0]}
        />
      )}

      {/* Overallocated Status Diamond Beacon */}
      {overallocated && !dimmed && (
        <mesh position={[0, 2.08, 0]}>
          <octahedronGeometry args={[0.12, 0]} />
          <meshStandardMaterial
            color="#FF647C"
            emissive="#FF647C"
            emissiveIntensity={1.6}
            toneMapped={false}
          />
        </mesh>
      )}

      {/* Selection Focus Vertical Aura Ring */}
      {(selected || hovered) && (
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.64, 0.72, 32]} />
          <meshBasicMaterial
            color={selected ? '#4ADFFF' : '#8B7CFF'}
            transparent
            opacity={0.92}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
      )}

      {useRealGlb ? (
        <Suspense
          fallback={
            <ProceduralExecutiveAvatar
              employeeId={employeeId}
              accentColor={accentColor}
              skillColor={skillColor}
              variant={resolvedVariant}
              animationState={effectiveAnim}
              selected={selected}
              dimmed={dimmed}
              reducedMotion={reducedMotion}
            />
          }
        >
          <BlenderGlbAvatar
            url={glbEntry.url}
            animationState={effectiveAnim}
            reducedMotion={reducedMotion}
          />
        </Suspense>
      ) : (
        <ProceduralExecutiveAvatar
          employeeId={employeeId}
          accentColor={accentColor}
          skillColor={skillColor}
          variant={resolvedVariant}
          animationState={effectiveAnim}
          selected={selected}
          dimmed={dimmed}
          reducedMotion={reducedMotion}
        />
      )}
    </group>
  );
}
