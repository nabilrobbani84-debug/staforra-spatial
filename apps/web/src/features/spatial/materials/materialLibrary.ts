import * as THREE from 'three';
import {
  CAPACITY_RING_FRAGMENT,
  CAPACITY_RING_VERTEX,
  HORIZON_GRID_FRAGMENT,
  HORIZON_GRID_VERTEX,
} from '../shaders/spatialShaders';

export const SPATIAL_PALETTE = {
  bgCanvas: '#080B14',
  bgFog: '#0A0F1D',
  primary: '#7867FF',
  secondary: '#25D9E8',
  success: '#35C98A',
  warning: '#FFB84D',
  danger: '#FF5C75',
  platformFill: '#121A2E',
  gridMinor: '#263452',
  gridMajor: '#415580',
} as const;

export function createHorizonGridMaterial(reducedMotion: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: HORIZON_GRID_VERTEX,
    fragmentShader: HORIZON_GRID_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uMotionFactor: { value: reducedMotion ? 0 : 1 },
      uMinorColor: { value: new THREE.Color(SPATIAL_PALETTE.gridMinor) },
      uMajorColor: { value: new THREE.Color(SPATIAL_PALETTE.gridMajor) },
      uAxisPrimary: { value: new THREE.Color(SPATIAL_PALETTE.primary) },
      uAxisSecondary: { value: new THREE.Color(SPATIAL_PALETTE.secondary) },
    },
  });
}

export function createCapacityRingMaterial(reducedMotion: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: CAPACITY_RING_VERTEX,
    fragmentShader: CAPACITY_RING_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uMotionFactor: { value: reducedMotion ? 0 : 1 },
    },
  });
}

export function createNodeCoreMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.28,
    metalness: 0.52,
    emissive: new THREE.Color('#141B30'),
    emissiveIntensity: 0.32,
  });
}

export function createConflictBeaconMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(SPATIAL_PALETTE.danger),
    emissive: new THREE.Color(SPATIAL_PALETTE.danger),
    emissiveIntensity: 1.45,
    roughness: 0.18,
    metalness: 0.2,
    toneMapped: false,
  });
}

export function createHubCoreMaterial(hexColor: string): THREE.MeshStandardMaterial {
  const color = new THREE.Color(hexColor);
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.65,
  });
}
