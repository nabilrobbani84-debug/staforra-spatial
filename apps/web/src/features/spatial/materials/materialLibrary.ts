import * as THREE from 'three';
import {
  CAPACITY_RING_FRAGMENT,
  CAPACITY_RING_VERTEX,
  HORIZON_GRID_FRAGMENT,
  HORIZON_GRID_VERTEX,
} from '../shaders/spatialShaders';

export const SPATIAL_PALETTE = {
  bgCanvas: '#080C15',
  bgSecondary: '#0D1422',
  bgFog: '#090F1D',
  primary: '#4ADFFF',
  secondary: '#8B7CFF',
  success: '#32D6A1',
  warning: '#FFBF69',
  danger: '#FF647C',
  titanium: '#0F1829',
  brushedAluminum: '#B4C2D6',
  polishedMetal: '#DCE6F5',
  smokedGlass: '#0B1629',
  platformFill: '#111B2E',
  gridMinor: '#1D2C47',
  gridMajor: '#334C75',
} as const;

export function createDarkTitaniumMaterial(opacity = 1): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0E1626'),
    metalness: 0.86,
    roughness: 0.28,
    clearcoat: 0.35,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.35,
    transparent: opacity < 1,
    opacity,
  });
}

export function createBrushedAluminumMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#AEBFD4'),
    metalness: 0.94,
    roughness: 0.22,
    clearcoat: 0.2,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.5,
  });
}

export function createPolishedMetalMaterial(tint = '#D8E3F2'): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tint),
    metalness: 0.98,
    roughness: 0.08,
    clearcoat: 0.5,
    envMapIntensity: 1.7,
  });
}

export function createSmokedGlassMaterial(opacity = 0.44): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0C1B33'),
    metalness: 0.12,
    roughness: 0.07,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 0.95,
    envMapIntensity: 1.85,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
  });
}

export function createHoloGlassMaterial(accentHex = '#4ADFFF', opacity = 0.26): THREE.MeshPhysicalMaterial {
  const color = new THREE.Color(accentHex);
  return new THREE.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.42,
    metalness: 0.05,
    roughness: 0.1,
    clearcoat: 0.9,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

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
      uAxisPrimary: { value: new THREE.Color(SPATIAL_PALETTE.secondary) },
      uAxisSecondary: { value: new THREE.Color(SPATIAL_PALETTE.primary) },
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

export function createNodeCoreMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.22,
    metalness: 0.68,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
    emissive: new THREE.Color('#101A30'),
    emissiveIntensity: 0.26,
    envMapIntensity: 1.4,
  });
}

export function createConflictBeaconMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(SPATIAL_PALETTE.danger),
    emissive: new THREE.Color(SPATIAL_PALETTE.danger),
    emissiveIntensity: 1.45,
    roughness: 0.16,
    metalness: 0.25,
    toneMapped: false,
  });
}

export function createHubCoreMaterial(hexColor: string): THREE.MeshPhysicalMaterial {
  const color = new THREE.Color(hexColor);
  return new THREE.MeshPhysicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.72,
    roughness: 0.16,
    metalness: 0.78,
    clearcoat: 0.6,
    envMapIntensity: 1.5,
  });
}
