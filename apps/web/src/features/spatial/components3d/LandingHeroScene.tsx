import { Suspense, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { OrbitalSpinner } from '@/components/ui';
import { SpatialHorizonGrid } from '../objects/SpatialHorizonGrid';
import { DepartmentCluster } from './DepartmentCluster';
import { EmployeeAvatar } from './EmployeeAvatar';
import { HeadquartersModel } from './HeadquartersModel';
import { HolographicPanel } from './HolographicPanel';
import { ParticleSystem } from './ParticleSystem';
import { ProjectNode } from './ProjectNode';
import { WorkforceConnection, type ConnectionArcDescriptor } from './WorkforceConnection';

export interface HeroHotspot {
  id: string;
  label: string;
  metric: string;
  detail: string;
  position: [number, number, number];
  accent: string;
}

const HERO_HOTSPOTS: readonly HeroHotspot[] = [
  {
    id: 'hq-core',
    label: 'Executive Command Spire',
    metric: '100% Live Sync',
    detail: 'Central PostgreSQL + Socket.IO digital twin core broadcasting real-time org capacity.',
    position: [0, 5.2, 0],
    accent: '#8B7CFF',
  },
  {
    id: 'dept-eng',
    label: 'Platform Engineering Deck',
    metric: '78% Utilized',
    detail: 'Modular architectural department cluster with articulated avatars and skill verification.',
    position: [7.6, 1.8, 3.2],
    accent: '#4ADFFF',
  },
  {
    id: 'proj-orion',
    label: 'PRJ-ORION Constellation',
    metric: '92% Readiness',
    detail: '6-point validated resource allocation conduits with instant conflict detection.',
    position: [-5.8, 6.4, 2.2],
    accent: '#32D6A1',
  },
];

function CinematicHeroCamera({
  scrollProgress,
  reducedMotion,
}: {
  scrollProgress: number;
  reducedMotion: boolean;
}) {
  const { camera, pointer } = useThree();
  const targetPos = useRef(new THREE.Vector3(14.5, 9.5, 16.5));
  const lookAtVec = useRef(new THREE.Vector3(0, 2.2, 0));

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = Math.max(0, Math.min(1, scrollProgress));

    // Cinematic camera dolly + orbital sweep driven by landing scroll progress
    const angle = 0.72 + p * 0.95 + (reducedMotion ? 0 : pointer.x * 0.14);
    const radius = 19.5 - p * 5.2;
    const elev = 9.2 - p * 3.1 + (reducedMotion ? 0 : pointer.y * 0.75);

    targetPos.current.set(Math.cos(angle) * radius, elev, Math.sin(angle) * radius);
    lookAtVec.current.set(0, 2.35 - p * 0.55, 0);

    camera.position.lerp(targetPos.current, reducedMotion ? 1 : 1 - Math.exp(-dt * 3.4));
    camera.lookAt(lookAtVec.current);
  });

  return null;
}

function HeroMiniatureWorld({
  scrollProgress,
  reducedMotion,
}: {
  scrollProgress: number;
  reducedMotion: boolean;
}) {
  const arcs: ConnectionArcDescriptor[] = useMemo(
    () => [
      { start: [6.8, 1.4, 2.5], end: [-5.6, 5.6, 2.1], color: '#4ADFFF' },
      { start: [8.1, 1.4, 3.8], end: [5.4, 5.8, -4.6], color: '#8B7CFF' },
      { start: [-6.8, 1.4, 3.8], end: [-5.6, 5.6, 2.1], color: '#32D6A1' },
      { start: [-0.6, 1.4, -7.8], end: [5.4, 5.8, -4.6], color: '#FFBF69' },
      { start: [1.1, 1.4, -7.4], end: [0, 5.4, 0], color: '#4ADFFF' },
    ],
    [],
  );

  return (
    <>
      <color attach="background" args={['#080C15']} />
      <fogExp2 attach="fog" args={['#080C15', 0.017]} />

      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.6} color="#E6F3FF" position={[0, 14, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[24, 8, 1]} />
        <Lightformer form="rect" intensity={3.0} color="#4ADFFF" position={[16, 6, 10]} rotation={[0, -Math.PI / 3, 0]} scale={[12, 5, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#8B7CFF" position={[-16, 7, -10]} rotation={[0, (Math.PI * 2) / 3, 0]} scale={[14, 6, 1]} />
      </Environment>

      <ambientLight intensity={0.36} />
      <hemisphereLight args={['#C6DEFF', '#090F1E', 0.42]} />
      <directionalLight position={[18, 28, 16]} intensity={2.1} color="#EDF5FF" castShadow />
      <directionalLight position={[-18, 12, -14]} intensity={1.35} color="#8B7CFF" />
      <pointLight position={[0, 11, 0]} intensity={12} distance={36} color="#4ADFFF" />

      <ContactShadows position={[0, 0.01, 0]} opacity={0.46} scale={38} blur={2} far={10} frames={1} />
      <SpatialHorizonGrid reducedMotion={reducedMotion} />
      <ParticleSystem count={120} radius={20} height={13} color="#4ADFFF" reducedMotion={reducedMotion} />

      <CinematicHeroCamera scrollProgress={scrollProgress} reducedMotion={reducedMotion} />

      {/* Central Futuristic Corporate Headquarters Spire */}
      <HeadquartersModel position={[0, 0, 0]} scale={0.95} reducedMotion={reducedMotion} />

      {/* 3 Modular Architectural Department Platforms with Articulated Humanoid Avatars */}
      <DepartmentCluster
        id="hero-eng"
        name="Platform Engineering"
        code="ENG-PLAT"
        accentColor="#4ADFFF"
        center={[7.6, 0, 3.2]}
        radius={3.1}
        employeeCount={12}
        avgWorkloadPct={78}
        showLabel={false}
      />
      <EmployeeAvatar employeeId="hero-e1" position={[6.8, 0.04, 2.5]} rotationY={-0.8} scale={0.78} accentColor="#4ADFFF" skillColor="#4ADFFF" utilizationPct={72} variant="female" animationState="Working" reducedMotion={reducedMotion} />
      <EmployeeAvatar employeeId="hero-e2" position={[8.1, 0.04, 3.8]} rotationY={-1.2} scale={0.78} accentColor="#32D6A1" skillColor="#8B7CFF" utilizationPct={58} variant="male" animationState="Idle" reducedMotion={reducedMotion} />
      <EmployeeAvatar employeeId="hero-e3" position={[8.5, 0.04, 2.1]} rotationY={-2.1} scale={0.78} accentColor="#FF647C" skillColor="#FFBF69" utilizationPct={115} variant="female" overallocated animationState="Selection" reducedMotion={reducedMotion} />

      <DepartmentCluster
        id="hero-ai"
        name="AI & Applied Science"
        code="AI-LAB"
        accentColor="#8B7CFF"
        center={[-6.8, 0, 3.8]}
        radius={2.9}
        employeeCount={8}
        avgWorkloadPct={84}
        showLabel={false}
      />
      <EmployeeAvatar employeeId="hero-e4" position={[-6.8, 0.04, 3.8]} rotationY={0.7} scale={0.78} accentColor="#8B7CFF" skillColor="#4ADFFF" utilizationPct={84} variant="male" animationState="Greeting" reducedMotion={reducedMotion} />
      <EmployeeAvatar employeeId="hero-e5" position={[-5.6, 0.04, 4.7]} rotationY={0.4} scale={0.78} accentColor="#32D6A1" skillColor="#32D6A1" utilizationPct={45} variant="female" animationState="Idle" reducedMotion={reducedMotion} />

      <DepartmentCluster
        id="hero-cloud"
        name="Cloud & Spatial Ops"
        code="CLOUD-OPS"
        accentColor="#32D6A1"
        center={[0.2, 0, -7.8]}
        radius={2.8}
        employeeCount={8}
        avgWorkloadPct={64}
        showLabel={false}
      />
      <EmployeeAvatar employeeId="hero-e6" position={[-0.6, 0.04, -7.8]} rotationY={0.2} scale={0.78} accentColor="#32D6A1" skillColor="#FFBF69" utilizationPct={64} variant="male" animationState="Working" reducedMotion={reducedMotion} />
      <EmployeeAvatar employeeId="hero-e7" position={[1.1, 0.04, -7.4]} rotationY={-0.3} scale={0.78} accentColor="#4ADFFF" skillColor="#4ADFFF" utilizationPct={35} variant="female" animationState="Idle" reducedMotion={reducedMotion} />

      {/* Floating Project Constellations & Holographic Telemetry Panels */}
      <ProjectNode code="PRJ-ORION" name="Orion Spatial Twin" accentColor="#4ADFFF" position={[-5.6, 5.6, 2.1]} allocatedEmployeeCount={6} showLabel={false} reducedMotion={reducedMotion} />
      <ProjectNode code="PRJ-HELIOS" name="Helios Workforce AI" accentColor="#8B7CFF" position={[5.4, 5.8, -4.6]} allocatedEmployeeCount={5} showLabel={false} reducedMotion={reducedMotion} />

      <HolographicPanel
        position={[4.6, 4.4, 4.6]}
        rotation={[0, -0.45, 0]}
        title="ORG UTILIZATION"
        metric="74.8%"
        subtitle="Real-time PostgreSQL ledger"
        accentColor="#4ADFFF"
        reducedMotion={reducedMotion}
      />
      <HolographicPanel
        position={[-4.8, 3.8, -3.2]}
        rotation={[0, 0.55, 0]}
        title="CONFLICT ENGINE"
        metric="6-POINT"
        subtitle="Pre-allocation guardrails"
        accentColor="#8B7CFF"
        reducedMotion={reducedMotion}
      />

      <WorkforceConnection arcs={arcs} opacity={0.55} reducedMotion={reducedMotion} />

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableRotate={false}
      />

      <EffectComposer multisampling={0}>
        <Bloom intensity={0.44} luminanceThreshold={0.84} luminanceSmoothing={0.28} mipmapBlur />
        <Vignette eskil={false} offset={0.25} darkness={0.48} />
      </EffectComposer>
    </>
  );
}

export function LandingHeroScene({
  scrollProgress,
  reducedMotion,
}: {
  scrollProgress: number;
  reducedMotion: boolean;
}) {
  const [activeHotspot, setActiveHotspot] = useState<HeroHotspot | null>(null);

  return (
    <div className="relative h-full w-full">
      <Suspense
        fallback={
          <div className="flex h-full w-full items-center justify-center bg-[#080C15]">
            <OrbitalSpinner label="Initializing Spatial Corporate Headquarters…" />
          </div>
        }
      >
        <Canvas
          dpr={[1, 2]}
          shadows
          camera={{ position: [14.5, 9.5, 16.5], fov: 40, near: 0.2, far: 140 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
        >
          <HeroMiniatureWorld
            scrollProgress={scrollProgress}
            reducedMotion={reducedMotion}
          />
        </Canvas>
      </Suspense>

      {/* Interactive Hotspot Pills (Rendered safely in DOM overlay outside Canvas) */}
      <div className="absolute bottom-3.5 left-3.5 right-3.5 z-20 flex flex-wrap items-center gap-1.5">
        {HERO_HOTSPOTS.map((hs) => {
          const isOpen = activeHotspot?.id === hs.id;
          return (
            <button
              key={hs.id}
              type="button"
              onClick={() => setActiveHotspot(isOpen ? null : hs)}
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium backdrop-blur-md shadow-lg transition-all cursor-pointer ${
                isOpen
                  ? 'border-[#4ADFFF] bg-[#0D1422]/95 text-white'
                  : 'border-white/18 bg-[#0D1422]/80 text-[#CBD5E8] hover:border-[#4ADFFF]/65 hover:text-white'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: hs.accent, boxShadow: `0 0 8px ${hs.accent}` }}
              />
              <span className="whitespace-nowrap">{hs.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Hotspot Detail Overlay */}
      {activeHotspot && (
        <div className="glass-overlay absolute bottom-14 right-3.5 z-20 max-w-xs rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#F4F7FC]">{activeHotspot.label}</span>
            <button
              type="button"
              onClick={() => setActiveHotspot(null)}
              className="text-[11px] text-[#94A3B8] hover:text-[#F4F7FC] cursor-pointer"
            >
              ✕
            </button>
          </div>
          <p className="font-mono-tech text-xs font-semibold" style={{ color: activeHotspot.accent }}>
            {activeHotspot.metric}
          </p>
          <p className="text-[11px] leading-relaxed text-[#94A3B8]">{activeHotspot.detail}</p>
        </div>
      )}
    </div>
  );
}
