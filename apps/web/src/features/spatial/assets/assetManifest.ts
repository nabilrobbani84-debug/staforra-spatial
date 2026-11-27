import { useEffect, useState } from 'react';

export type BlenderAssetKey =
  | 'headquarters'
  | 'officeEnvironment'
  | 'employeeMale'
  | 'employeeFemale'
  | 'deptEngineering'
  | 'deptProduct'
  | 'deptMarketing'
  | 'holographicPanel'
  | 'capacityRing'
  | 'projectNode';

export interface BlenderAssetEntry {
  url: string;
  available: boolean;
  sizeBytes: number;
}

export interface BlenderAssetManifest {
  exported: boolean;
  blenderVersion: string | null;
  generatedAt: string | null;
  pipelineCommand: string;
  animations: string[];
  assets: Record<BlenderAssetKey, BlenderAssetEntry>;
}

const DEFAULT_MANIFEST: BlenderAssetManifest = {
  exported: false,
  blenderVersion: null,
  generatedAt: null,
  pipelineCommand: 'blender -b --python blender/build_all_assets.py',
  animations: ['Idle', 'Walking', 'Working', 'Greeting', 'Selection'],
  assets: {
    headquarters: { url: '/assets/3d/environments/headquarters.glb', available: false, sizeBytes: 0 },
    officeEnvironment: { url: '/assets/3d/environments/office_environment.glb', available: false, sizeBytes: 0 },
    employeeMale: { url: '/assets/3d/characters/employee_male.glb', available: false, sizeBytes: 0 },
    employeeFemale: { url: '/assets/3d/characters/employee_female.glb', available: false, sizeBytes: 0 },
    deptEngineering: { url: '/assets/3d/departments/engineering.glb', available: false, sizeBytes: 0 },
    deptProduct: { url: '/assets/3d/departments/product.glb', available: false, sizeBytes: 0 },
    deptMarketing: { url: '/assets/3d/departments/marketing.glb', available: false, sizeBytes: 0 },
    holographicPanel: { url: '/assets/3d/objects/holographic_panel.glb', available: false, sizeBytes: 0 },
    capacityRing: { url: '/assets/3d/objects/capacity_ring.glb', available: false, sizeBytes: 0 },
    projectNode: { url: '/assets/3d/objects/project_node.glb', available: false, sizeBytes: 0 },
  },
};

let cachedManifest: BlenderAssetManifest | null = null;
let inflightManifest: Promise<BlenderAssetManifest> | null = null;

export async function loadBlenderAssetManifest(): Promise<BlenderAssetManifest> {
  if (cachedManifest) return cachedManifest;
  if (inflightManifest) return inflightManifest;

  inflightManifest = fetch('/assets/3d/manifest.json', { cache: 'no-cache' })
    .then(async (res) => {
      if (!res.ok) return DEFAULT_MANIFEST;
      const json = (await res.json()) as Partial<BlenderAssetManifest>;
      cachedManifest = {
        ...DEFAULT_MANIFEST,
        ...json,
        assets: { ...DEFAULT_MANIFEST.assets, ...(json.assets ?? {}) },
      };
      return cachedManifest;
    })
    .catch(() => {
      cachedManifest = DEFAULT_MANIFEST;
      return DEFAULT_MANIFEST;
    })
    .finally(() => {
      inflightManifest = null;
    });

  return inflightManifest;
}

export function useBlenderAssetManifest(): BlenderAssetManifest {
  const [manifest, setManifest] = useState<BlenderAssetManifest>(cachedManifest ?? DEFAULT_MANIFEST);

  useEffect(() => {
    let active = true;
    void loadBlenderAssetManifest().then((m) => {
      if (active) setManifest(m);
    });
    return () => {
      active = false;
    };
  }, []);

  return manifest;
}
