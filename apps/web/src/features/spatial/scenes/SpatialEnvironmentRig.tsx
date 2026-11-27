import { useMemo } from 'react';
import { ContactShadows, Environment, Lightformer, Sparkles } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import type { ResolvedRenderTier } from '@staffora/shared';
import type { LightingPresetId } from '../types/spatial.types';
import { getTierRenderConfig } from '../utils/capabilities';

interface SpatialEnvironmentRigProps {
  lightingPreset: LightingPresetId;
  resolvedTier: ResolvedRenderTier;
  reducedMotion: boolean;
  contactShadowsScale?: number;
}

const LIGHTING_CONFIGS: Record<
  LightingPresetId,
  {
    bg: string;
    fogColor: string;
    ambientIntensity: number;
    keyColor: string;
    keyIntensity: number;
    rimColor: string;
    rimIntensity: number;
    fillColor: string;
    fillIntensity: number;
    bloomIntensity: number;
  }
> = {
  OBSIDIAN_CORE: {
    bg: '#080C15',
    fogColor: '#0A101E',
    ambientIntensity: 0.34,
    keyColor: '#E8F2FF',
    keyIntensity: 1.95,
    rimColor: '#8B7CFF',
    rimIntensity: 1.35,
    fillColor: '#4ADFFF',
    fillIntensity: 0.85,
    bloomIntensity: 0.44,
  },
  CYAN_TELEMETRY: {
    bg: '#060B14',
    fogColor: '#081222',
    ambientIntensity: 0.38,
    keyColor: '#D6F8FF',
    keyIntensity: 1.8,
    rimColor: '#4ADFFF',
    rimIntensity: 1.5,
    fillColor: '#8B7CFF',
    fillIntensity: 0.78,
    bloomIntensity: 0.48,
  },
  STUDIO_CLARITY: {
    bg: '#0D1422',
    fogColor: '#101829',
    ambientIntensity: 0.62,
    keyColor: '#FFFFFF',
    keyIntensity: 2.15,
    rimColor: '#A69BFF',
    rimIntensity: 0.95,
    fillColor: '#7BE8FF',
    fillIntensity: 0.75,
    bloomIntensity: 0.26,
  },
};

export function SpatialEnvironmentRig({
  lightingPreset,
  resolvedTier,
  reducedMotion,
  contactShadowsScale = 64,
}: SpatialEnvironmentRigProps) {
  const cfg = LIGHTING_CONFIGS[lightingPreset];
  const tierCfg = useMemo(() => getTierRenderConfig(resolvedTier), [resolvedTier]);
  const enableShadows = resolvedTier === 'ULTRA' || resolvedTier === 'HIGH';

  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fogExp2 attach="fog" args={[cfg.fogColor, 0.0102]} />

      {/* Unreal-Inspired Architectural Studio IBL Environment Reflections */}
      <Environment resolution={resolvedTier === 'LOW' ? 64 : 256} frames={1}>
        {/* Cool Overhead Softbox Strip for Brushed Aluminum & Smoked Glass */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#E2EEFF"
          position={[0, 14, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[26, 8, 1]}
        />
        {/* Cyan Architectural Rim Strip */}
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#4ADFFF"
          position={[18, 6, 12]}
          rotation={[0, -Math.PI / 3, 0]}
          scale={[14, 5, 1]}
        />
        {/* Violet Secondary Rim Strip */}
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#8B7CFF"
          position={[-18, 8, -14]}
          rotation={[0, (Math.PI * 2) / 3, 0]}
          scale={[16, 6, 1]}
        />
        {/* Subtle Warm Horizon Fill for Human Avatar Skin & Suit Depth */}
        <Lightformer
          form="ring"
          intensity={0.95}
          color="#FFE3C2"
          position={[0, 3, 18]}
          scale={[10, 10, 1]}
        />
      </Environment>

      {/* Calibrated 3-Point Enterprise Lighting */}
      <ambientLight intensity={cfg.ambientIntensity} />
      <hemisphereLight args={['#C8DEFF', '#0A101E', 0.42]} />

      <directionalLight
        position={[20, 32, 18]}
        intensity={cfg.keyIntensity}
        color={cfg.keyColor}
        castShadow={enableShadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-far={95}
        shadow-camera-left={-34}
        shadow-camera-right={34}
        shadow-camera-top={34}
        shadow-camera-bottom={-34}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-22, 15, -18]} intensity={cfg.rimIntensity} color={cfg.rimColor} />
      <pointLight
        position={[0, 15, 0]}
        intensity={cfg.fillIntensity * 16}
        distance={52}
        decay={1.8}
        color={cfg.fillColor}
      />

      {/* Soft Contact Shadows Grounding Headquarters, Platforms & Avatars */}
      {enableShadows && (
        <ContactShadows
          position={[0, 0.005, 0]}
          opacity={0.42}
          scale={contactShadowsScale}
          blur={2.1}
          far={12}
          resolution={256}
          frames={1}
          color="#020612"
        />
      )}

      {/* Subtle Floating Spatial Atmosphere Dust */}
      {tierCfg.enableParticles && (
        <Sparkles
          count={96}
          scale={[56, 20, 56]}
          position={[0, 8.5, 0]}
          size={1.5}
          speed={reducedMotion ? 0 : 0.2}
          opacity={0.32}
          color={cfg.fillColor}
        />
      )}

      {/* Selective Cinematic Postprocessing (Readability-First Calibration) */}
      {tierCfg.enableBloom && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={cfg.bloomIntensity}
            luminanceThreshold={0.84}
            luminanceSmoothing={0.28}
            mipmapBlur
          />
          <Vignette eskil={false} offset={0.24} darkness={0.48} />
        </EffectComposer>
      )}
    </>
  );
}
