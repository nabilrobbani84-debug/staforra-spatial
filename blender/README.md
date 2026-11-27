# STAFFORA SPATIAL — Blender 4.x 3D Asset Production Studio

This directory contains executable **Blender 4.x Python (`bpy`) scripts** that procedurally model, UV-unwrap, shade with PBR materials (Dark Titanium, Brushed Aluminum, Smoked Architectural Glass, Polished Chrome, Emissive Accents), rig humanoid employee avatars with 18-bone Armatures and 5 NLA animation clips (`Idle`, `Walking`, `Working`, `Greeting`, `Selection`), save master `.blend` files, and export Draco-compressed `.glb` assets directly to `apps/web/public/assets/3d/`.

## How to Generate All `.blend` & `.glb` Assets

1. Install **Blender 4.2 LTS+** (https://www.blender.org/download/) and ensure `blender` is on your `PATH`.
2. Run the master headless pipeline from the repository root:

```bash
blender -b --python blender/build_all_assets.py
```

### Generated Output Layout

- **Master Blender Sources**: `blender/sources/{environments,characters,departments,objects}/*.blend`
- **Draco-Compressed Runtime GLBs**:
  - `apps/web/public/assets/3d/environments/headquarters.glb`
  - `apps/web/public/assets/3d/environments/office_environment.glb`
  - `apps/web/public/assets/3d/characters/employee_male.glb` *(rigged + 5 animation clips)*
  - `apps/web/public/assets/3d/characters/employee_female.glb` *(rigged + 5 animation clips)*
  - `apps/web/public/assets/3d/departments/engineering.glb`
  - `apps/web/public/assets/3d/departments/product.glb`
  - `apps/web/public/assets/3d/departments/marketing.glb`
  - `apps/web/public/assets/3d/objects/holographic_panel.glb`
  - `apps/web/public/assets/3d/objects/capacity_ring.glb`
  - `apps/web/public/assets/3d/objects/project_node.glb`
- **Asset Manifest**: `apps/web/public/assets/3d/manifest.json` (automatically flipped to `"exported": true` upon completion; the React Three Fiber engine immediately loads the exported GLBs + `THREE.AnimationMixer` with zero code changes).

## Runtime Behavior Without Local Blender Export

No fake `.glb` files are ever shipped. When `manifest.json` reports `"exported": false`, STAFFORA SPATIAL transparently activates its **High-Craft Architectural PBR Fallback** (articulated full-body humanoid avatars with procedural skeletal animation clips, multi-tier smoked-glass & brushed-aluminum headquarters spire, chamfered titanium department decks, and studio IBL lighting).
