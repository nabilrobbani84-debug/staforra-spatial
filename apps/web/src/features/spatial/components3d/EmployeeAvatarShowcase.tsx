import { Suspense, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Box, Play } from 'lucide-react';
import { Badge, OrbitalSpinner } from '@/components/ui';
import { useReducedMotionPreference } from '@/lib/motion/useReducedMotionPreference';
import { useBlenderAssetManifest } from '../assets/assetManifest';
import { EmployeeAvatar, type AvatarAnimationState } from './EmployeeAvatar';

const ANIMATION_STATES: readonly AvatarAnimationState[] = [
  'Idle',
  'Working',
  'Walking',
  'Greeting',
  'Selection',
];

interface EmployeeAvatarShowcaseProps {
  employeeId: string;
  fullName: string;
  positionTitle: string;
  utilizationPct: number;
  accentColor: string;
  skillColor?: string;
}

export function EmployeeAvatarShowcase({
  employeeId,
  fullName,
  positionTitle,
  utilizationPct,
  accentColor,
  skillColor = '#4ADFFF',
}: EmployeeAvatarShowcaseProps) {
  const [animState, setAnimState] = useState<AvatarAnimationState>('Idle');
  const reducedMotion = useReducedMotionPreference();
  const manifest = useBlenderAssetManifest();
  const isOver = utilizationPct > 100;

  return (
    <div className="glass-card rounded-[var(--radius-lg)] overflow-hidden border border-white/[0.09] flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-2.5 bg-[#0D1422]/85">
        <div className="flex items-center gap-2 min-w-0">
          <Box className="h-4 w-4 text-[#4ADFFF] shrink-0" />
          <span className="truncate text-xs font-semibold text-[#F4F7FC]">
            3D Identity Avatar — {fullName}
          </span>
        </div>
        <Badge variant={manifest.exported ? 'success' : 'cyan'} dot>
          {manifest.exported ? 'Blender GLB Rig' : 'PBR Articulated Rig'}
        </Badge>
      </div>

      <div className="relative h-[300px] sm:h-[340px] w-full bg-[#080C15]">
        <Suspense
          fallback={
            <div className="flex h-full items-center justify-center">
              <OrbitalSpinner label="Loading 3D Employee Avatar…" />
            </div>
          }
        >
          <Canvas
            dpr={[1, 2]}
            shadows
            camera={{ position: [0, 1.55, 3.35], fov: 36 }}
            gl={{
              antialias: true,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.12,
            }}
          >
            <color attach="background" args={['#080C15']} />
            <Environment resolution={128} frames={1}>
              <Lightformer form="rect" intensity={2.6} color="#E6F2FF" position={[0, 6, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 4, 1]} />
              <Lightformer form="rect" intensity={2.4} color="#4ADFFF" position={[5, 2, 3]} rotation={[0, -Math.PI / 3, 0]} scale={[4, 4, 1]} />
              <Lightformer form="rect" intensity={2.1} color="#8B7CFF" position={[-5, 2, -2]} rotation={[0, (Math.PI * 2) / 3, 0]} scale={[4, 4, 1]} />
            </Environment>

            <ambientLight intensity={0.42} />
            <directionalLight position={[4, 7, 5]} intensity={1.9} castShadow color="#F0F7FF" />
            <directionalLight position={[-4, 3, -4]} intensity={1.1} color="#8B7CFF" />

            {/* Studio Architectural Showcase Platform */}
            <mesh position={[0, -0.08, 0]} receiveShadow>
              <cylinderGeometry args={[1.25, 1.4, 0.16, 48]} />
              <meshPhysicalMaterial color="#0D1525" metalness={0.86} roughness={0.28} clearcoat={0.4} />
            </mesh>
            <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[1.26, 0.024, 12, 48]} />
              <meshPhysicalMaterial color="#B8C7DB" metalness={0.95} roughness={0.18} />
            </mesh>

            <ContactShadows position={[0, 0.01, 0]} opacity={0.5} scale={4.5} blur={2} far={3} />

            <EmployeeAvatar
              employeeId={employeeId}
              position={[0, 0.02, 0]}
              scale={1.08}
              accentColor={isOver ? '#FF647C' : accentColor}
              skillColor={skillColor}
              utilizationPct={utilizationPct}
              animationState={animState}
              selected={animState === 'Selection'}
              overallocated={isOver}
              reducedMotion={reducedMotion}
            />

            <OrbitControls
              enablePan={false}
              minDistance={2.1}
              maxDistance={5.2}
              target={[0, 1.02, 0]}
              minPolarAngle={Math.PI / 6}
              maxPolarAngle={Math.PI / 2.05}
              autoRotate={!reducedMotion && animState === 'Idle'}
              autoRotateSpeed={0.65}
            />
          </Canvas>
        </Suspense>

        <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1">
          <span className="glass-panel rounded-md px-2 py-0.5 font-mono-tech text-[10px] text-[#94A3B8]">
            {positionTitle}
          </span>
          <span className="glass-panel rounded-md px-2 py-0.5 font-mono-tech text-[10px] text-[#4ADFFF]">
            LOAD: {utilizationPct}% • CLIP: {animState.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Animation Clip Selector (Drives AnimationMixer or Procedural Rig) */}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.08] bg-[#0D1422]/90 px-3 py-2.5">
        <span className="inline-flex items-center gap-1 pr-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
          <Play className="h-3 w-3 text-[#4ADFFF]" />
          Clip
        </span>
        {ANIMATION_STATES.map((clip) => (
          <button
            key={clip}
            type="button"
            onClick={() => setAnimState(clip)}
            className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
              animState === clip
                ? 'bg-[#4ADFFF]/18 text-[#8CEBFF] border border-[#4ADFFF]/45'
                : 'bg-white/[0.03] text-[#94A3B8] border border-white/[0.08] hover:text-[#F4F7FC] hover:bg-white/[0.07]'
            }`}
          >
            {clip}
          </button>
        ))}
      </div>
    </div>
  );
}
