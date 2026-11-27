import { useMemo } from 'react';
import { Sparkles } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import type { ResolvedRenderTier } from '@staffora/shared';
import type { LightingPresetId } from '../types/spatial.types';
import { getTierRenderConfig } from '../utils/capabilities';

interface SpatialEnvironmentRigProps {
  lightingPreset: LightingPresetId;
  resolvedTier: ResolvedRenderTier;
  reducedMotion: boolean;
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
    bg: '#080B14',
    fogColor: '#090E1B',
    ambientIntensity: 0.45,
    keyColor: '#DCE6FF',
    keyIntensity: 1.55,
    rimColor: '#7867FF',
    rimIntensity: 1.15,
    fillColor: '#25D9E8',
    fillIntensity: 0.72,
    bloomIntensity: 0.42,
  },
  CYAN_TELEMETRY: {
    bg: '#060C16',
    fogColor: '#071222',
    ambientIntensity: 0.48,
    keyColor: '#CCF7FF',
    keyIntensity: 1.45,
    rimColor: '#25D9E8',
    rimIntensity: 1.35,
    fillColor: '#7867FF',
    fillIntensity: 0.65,
    bloomIntensity: 0.5,
  },
  STUDIO_CLARITY: {
    bg: '#0D1322',
    fogColor: '#0F1628',
    ambientIntensity: 0.78,
    keyColor: '#FFFFFF',
    keyIntensity: 1.85,
    rimColor: '#9AA8FF',
    rimIntensity: 0.85,
    fillColor: '#69DCE8',
    fillIntensity: 0.65,
    bloomIntensity: 0.25,
  },
};

export function SpatialEnvironmentRig({
  lightingPreset,
  resolvedTier,
  reducedMotion,
}: SpatialEnvironmentRigProps) {
  const cfg = LIGHTING_CONFIGS[lightingPreset];
  const tierCfg = useMemo(() => getTierRenderConfig(resolvedTier), [resolvedTier]);

  return (
    <>
      <color attach="background" args={[cfg.bg]} />
      <fogExp2 attach="fog" args={[cfg.fogColor, 0.0115]} />

      <ambientLight intensity={cfg.ambientIntensity} />
      <hemisphereLight args={['#B8C8FF', '#0C1222', 0.45]} />

      <directionalLight position={[18, 28, 16]} intensity={cfg.keyIntensity} color={cfg.keyColor} />
      <directionalLight position={[-22, 14, -18]} intensity={cfg.rimIntensity} color={cfg.rimColor} />
      <pointLight position={[0, 14, 0]} intensity={cfg.fillIntensity * 14} distance={45} color={cfg.fillColor} />

      {tierCfg.enableParticles && (
        <Sparkles
          count={90}
          scale={[54, 18, 54]}
          position={[0, 8, 0]}
          size={1.4}
          speed={reducedMotion ? 0 : 0.22}
          opacity={0.34}
          color={cfg.fillColor}
        />
      )}

      {tierCfg.enableBloom && (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={cfg.bloomIntensity}
            luminanceThreshold={0.86}
            luminanceSmoothing={0.28}
            mipmapBlur
          />
        </EffectComposer>
      )}
    </>
  );
}
