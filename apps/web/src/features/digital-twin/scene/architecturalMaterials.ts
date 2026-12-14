import * as THREE from 'three';
import type { HeatmapSpot } from '../types/digitalTwin.types';

export interface ArchitecturalMaterialSet {
  readonly floorSlab: THREE.MeshStandardMaterial;
  readonly slabEdge: THREE.MeshStandardMaterial;
  readonly wall: THREE.MeshStandardMaterial;
  readonly wallCap: THREE.MeshStandardMaterial;
  readonly accentWall: THREE.MeshStandardMaterial;
  readonly glass: THREE.MeshPhysicalMaterial;
  readonly mullion: THREE.MeshStandardMaterial;
  readonly deskWhite: THREE.MeshStandardMaterial;
  readonly deskExecutive: THREE.MeshStandardMaterial;
  readonly chairSlate: THREE.MeshStandardMaterial;
  readonly chairDark: THREE.MeshStandardMaterial;
  readonly monitorFrame: THREE.MeshStandardMaterial;
  readonly monitorScreen: THREE.MeshStandardMaterial;
  readonly cabinet: THREE.MeshStandardMaterial;
  readonly plantPot: THREE.MeshStandardMaterial;
  readonly plantLeaf: THREE.MeshStandardMaterial;
  readonly plantLeafDeep: THREE.MeshStandardMaterial;
  readonly loungeFabric: THREE.MeshStandardMaterial;
  readonly verifiedPad: THREE.MeshStandardMaterial;
  readonly textures: readonly THREE.Texture[];
}

export function createFloorTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f6f9fc';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.5;
    const step = 64;
    for (let i = 0; i <= 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createVerifiedPadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 40, 256, 256, 280);
    grad.addColorStop(0, '#4ade80');
    grad.addColorStop(0.65, '#22c55e');
    grad.addColorStop(1, '#16a34a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 16;
    ctx.strokeRect(20, 20, 472, 472);

    ctx.beginPath();
    ctx.moveTo(138, 266);
    ctx.lineTo(222, 348);
    ctx.lineTo(378, 174);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 38;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
    ctx.shadowBlur = 12;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHeatmapTexture(spots: readonly HeatmapSpot[]): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 320);
    spots.forEach((h) => {
      const x = h.u * 512;
      const y = h.v * 320;
      const r = h.radius * 225;
      const grad = ctx.createRadialGradient(x, y, 4, x, y, r);
      if (h.intensity === 'high') {
        grad.addColorStop(0, 'rgba(239, 68, 68, 0.88)');
        grad.addColorStop(0.42, 'rgba(245, 158, 11, 0.62)');
        grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.24)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else if (h.intensity === 'med') {
        grad.addColorStop(0, 'rgba(251, 191, 36, 0.76)');
        grad.addColorStop(0.52, 'rgba(56, 189, 248, 0.38)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        grad.addColorStop(0, 'rgba(34, 197, 94, 0.7)');
        grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.28)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArchitecturalMaterials(): ArchitecturalMaterialSet {
  const floorTex = createFloorTileTexture();
  const verifiedTex = createVerifiedPadTexture();

  return {
    floorSlab: new THREE.MeshStandardMaterial({
      map: floorTex,
      color: 0xf8fafc,
      roughness: 0.7,
      metalness: 0.04,
    }),
    slabEdge: new THREE.MeshStandardMaterial({
      color: 0xd8e2ee,
      roughness: 0.65,
      metalness: 0.1,
    }),
    wall: new THREE.MeshStandardMaterial({
      color: 0xeef2f6,
      roughness: 0.82,
      metalness: 0.03,
    }),
    wallCap: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.5,
      metalness: 0.05,
    }),
    accentWall: new THREE.MeshStandardMaterial({
      color: 0xdbe4ef,
      roughness: 0.84,
      metalness: 0.04,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x9ec5e6,
      transparent: true,
      opacity: 0.26,
      roughness: 0.07,
      metalness: 0.1,
      reflectivity: 0.78,
      clearcoat: 0.65,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    }),
    mullion: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.32,
      metalness: 0.72,
    }),
    deskWhite: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.06,
    }),
    deskExecutive: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.36,
      metalness: 0.14,
    }),
    chairSlate: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.64,
      metalness: 0.15,
    }),
    chairDark: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.48,
      metalness: 0.32,
    }),
    monitorFrame: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.32,
      metalness: 0.45,
    }),
    monitorScreen: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.6,
      roughness: 0.2,
    }),
    cabinet: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.6,
      metalness: 0.08,
    }),
    plantPot: new THREE.MeshStandardMaterial({
      color: 0xdbe4ef,
      roughness: 0.55,
      metalness: 0.06,
    }),
    plantLeaf: new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.72,
      metalness: 0.02,
    }),
    plantLeafDeep: new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.76,
      metalness: 0.02,
    }),
    loungeFabric: new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.85,
      metalness: 0.04,
    }),
    verifiedPad: new THREE.MeshStandardMaterial({
      map: verifiedTex,
      emissive: 0x22c55e,
      emissiveIntensity: 0.36,
      roughness: 0.34,
    }),
    textures: [floorTex, verifiedTex],
  };
}

export function disposeArchitecturalMaterials(mats: ArchitecturalMaterialSet): void {
  mats.textures.forEach((t) => t.dispose());
  mats.floorSlab.dispose();
  mats.slabEdge.dispose();
  mats.wall.dispose();
  mats.wallCap.dispose();
  mats.accentWall.dispose();
  mats.glass.dispose();
  mats.mullion.dispose();
  mats.deskWhite.dispose();
  mats.deskExecutive.dispose();
  mats.chairSlate.dispose();
  mats.chairDark.dispose();
  mats.monitorFrame.dispose();
  mats.monitorScreen.dispose();
  mats.cabinet.dispose();
  mats.plantPot.dispose();
  mats.plantLeaf.dispose();
  mats.plantLeafDeep.dispose();
  mats.loungeFabric.dispose();
  mats.verifiedPad.dispose();
}
