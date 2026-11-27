# STAFFORA SPATIAL — 3D Rendering & Performance Engineering Specification

> **Document Status**: Phase 0 Baseline  
> **3D Stack**: Three.js + React Three Fiber (`@react-three/fiber`) + `@react-three/drei` + selective `@react-three/postprocessing` + GSAP camera timelines  
> **Architectural Principle**: Strictly isolated spatial visualization layer communicating exclusively through pure data projections and declarative user-intent callbacks.

---

## 1. Spatial Design Language & Information Encoding

Every 3D object in **STAFFORA SPATIAL** encodes live operational intelligence—zero purely decorative geometry inside the main Workforce Universe:

| Domain Concept | Spatial Representation | Live Data Encoding |
| :--- | :--- | :--- |
| **Department Sector** | Calibrated circular orbital platform / translucent glass ring cluster on the spatial floor plane (`y = 0`) | Radius scaled by headcount; perimeter halo color from `departments.accent_color`; sector ring fill reflects average department utilization; hover/select illuminates constituent employees. |
| **Employee Node** | Instanced geometric crystal/capsule monolith positioned deterministically inside its department sector via phyllotaxis (golden-angle spiral) layout | **Color/Emissive**: driven by active Lens (`Department`, `Primary Skill Color`, `Workload Status Band`, `Availability`, or `Conflict Heat`). **Height / Vertical Core Column**: encodes utilization (`0–150%`). **Opacity/Dimming**: non-matching nodes dim to `18%` opacity when search/filters are active. |
| **Capacity / Workload Halo** | Instanced radial gauge ring around each employee base | Arc angle / radial glow maps `utilizationPct`: Cyan (`<60%` Bench), Emerald (`60–85%` Optimal), Amber (`86–100%` High), Crimson (`>100%` Overallocated). |
| **Active Project Hub** | Elevated orbital polyhedron constellation node floating above the workforce plane (`y = +8..+14`) | Size scaled by active headcount; beacon ring encodes `staffingReadinessPct`; priority tier (`CRITICAL`) adds crisp cyan/violet orbital ring. |
| **Resource Allocation Link** | Batched quadratic Bézier spline arcs (`LineSegments` / `Instanced` curve tubes) connecting Employee Nodes to Project Hubs | Shown selectively on focus/hover or Project Lens to avoid visual clutter; line thickness & luminance encode `allocationPct`. |
| **Conflict Beacon** | Instanced pulsing vertical alert spire + diamond marker above impacted employees | Color/pulse frequency encodes severity (`CRITICAL` rapid crimson pulse, `HIGH` warm amber-red). Automatically disappears when resolved via real-time WebSocket delta. |

---

## 2. Isolation Architecture & Data Flow

```mermaid
flowchart LR
    API["TanStack Query Cache\n(GET /api/v1/spatial/universe)"] --> Selector["Pure Spatial Projection Engine\n(src/spatial/projection/layout.ts)"]
    Store["Zustand Spatial UI Store\n(lens, filters, selectedId, hoveredId, cameraIntent)"] --> Selector
    Selector -->|"Typed Float32Arrays + Node Index Maps"| Scene["R3F Spatial Scene\n(InstancedMesh, Shaders, CameraRig)"]
    Scene -->|"onSelect(id), onHover(id), onFocusDept(id)"| Store
    Selector -->|"Same Projection Output"| Fallback["2D Interactive Spatial Canvas / List\n(src/spatial/fallback-2d/)"]
```

### Hard Engineering Rules
1. `src/spatial/**` **MUST NEVER** import Axios/fetch clients, TanStack Query hooks, or business-rule mutators.
2. Deterministic layout: given identical department/employee IDs, node world coordinates `(x, y, z)` are deterministic across reloads (seeded by `spatial_sector_index` + sorted IDs) so users build spatial muscle memory.
3. Zero React re-render storms: R3F `useFrame` loops mutate Three.js `Matrix4`, `Color`, `InstancedBufferAttribute`, and shader `uniforms` imperatively via refs—never calling React `setState` inside `useFrame`.

---

## 3. Large Population Scaling & Instanced Rendering Plan

Target scale: smooth interaction from **50 employees** up to **10,000+ employees**.

### 3.1 Draw-Call Budget
Instead of mounting `<EmployeeMesh />` per employee (which breaks down past ~300 nodes), the scene uses **pooled `THREE.InstancedMesh` layers**:

| Layer | Geometry | Rendering Technique | Draw Calls (at 5,000 employees) |
| :--- | :--- | :--- | :---: |
| Employee Core Monoliths | Low-poly chamfered hexagonal prism (48 tris) | Single `InstancedMesh` + custom `InstancedBufferAttribute` (`aColor`, `aUtilization`, `aFilterAlpha`, `aHighlight`, `aConflictLevel`) | **1** |
| Capacity Base Rings | Segmented annulus (32 tris) | Single `InstancedMesh` + GLSL radial progress fragment shader | **1** |
| Conflict Alert Beacons | Diamond/spire (16 tris) | Compact `InstancedMesh` sized only to active conflict count | **1** |
| Department Platforms | Procedural ring + grid shader | Single `InstancedMesh` (typically 5–60 depts) | **1** |
| Project Hubs | Faceted octahedron | Single `InstancedMesh` (typically 5–200 projects) | **1** |
| Active Allocation Arcs | Dynamic `BufferGeometry` `LineSegments` | Rebuilt ONLY when selected/hovered entity or Project Lens changes | **1–2** |
| Text Labels (HUD/World) | Instanced MSDF / Troika text or viewport-culled projected HTML markers | Max **24 visible labels** at any moment (nearest/selected/department headers only) | **<= 12** |
| **Total Scene Budget** | | | **< 25 Draw Calls** |

### 3.2 Custom GLSL Shaders (Purposeful Use)
- **Capacity Ring Fragment Shader**: Renders crisp anti-aliased radial utilization arcs (`0–150%`) + subtle luminance pulse on overallocated nodes in a single instanced pass—eliminating hundreds of separate geometry arcs.
- **Spatial Horizon Grid Shader**: Infinite anti-aliased dark enterprise coordinate grid (`#080B14` fading smoothly into `#101626` fog) using screen-space derivatives (`fwidth`), zero texture memory overhead.
- **Filter Dimming & Focus Glow**: Vertex/fragment shader reads `aFilterAlpha` and `aHighlight` attributes so switching filters or lenses updates a single `Float32Array` buffer upload (`needsUpdate = true`) in `< 1ms` without reconstructing geometries.

---

## 4. Level of Detail (LOD) & Culling Strategy

Camera distance `d` from sector centroids and viewport device class dynamically drive a 3-tier LOD policy:

| LOD Tier | Trigger Condition | Visual Detail |
| :--- | :--- | :--- |
| **LOD0 — Tactical Close-Up** | Focused employee/department (`d < 22`) on Desktop/Tablet | Full instanced geometry + GLSL utilization ring + animated allocation splines for focused node + crisp floating inspector badge + subtle rim lighting. |
| **LOD1 — Operational Mid-Range** | Default overview (`22 <= d < 65`) | Instanced monoliths + utilization rings + department perimeter titles + active conflict beacons; allocation arcs hidden except on hover/selection. |
| **LOD2 — Enterprise Macro** | Zoomed-out (`d >= 65`) or `> 3,000` nodes in full org view | Department monoliths display aggregated headcount & utilization heat halos; individual employee nodes transition cleanly into an instanced GPU point-cloud / low-poly micro-pins; non-critical rings culled. |

- **Frustum Culling**: `InstancedMesh` bounding spheres are recomputed whenever layout changes; department-level bounding spheres accelerate label culling and picking pre-checks.

---

## 5. Lazy-Loaded Assets & Bundle Hygiene

1. **Route & Chunk Isolation**: The entire `src/spatial/scene3d` entry point (`three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`) is loaded via `React.lazy()` dynamic import. Auth pages, tables, forms, and settings pay **zero Three.js bundle cost**.
2. **Procedural-First Rendering**: Core enterprise geometry (monoliths, rings, orbital platforms, coordinate grid, lighting rig) is procedurally generated in `< 15ms`, ensuring immediate first meaningful paint without waiting on external `.glb` downloads.
3. **Optional GLTF/GLB Enhancement Assets**: High-detail decorative/hero landmarks (e.g., Public Landing Page centerpiece or optional Project Hub core models) are compressed with **Draco / Meshopt**, stored under `public/models/`, loaded asynchronously via `useGLTF` inside `<Suspense>` with procedural silhouette placeholders, and strictly disposed on unmount (`geometry.dispose()`, `material.dispose()`, `texture.dispose()`).

---

## 6. Camera Management & Interactive Controls

- **Rig Architecture**: Dedicated `SpatialCameraRig` component wrapping Drei `<OrbitControls makeDefault enableDamping dampingFactor={0.08} />` with:
  - Polar angle clamped `[0.18 rad, Math.PI / 2.15]` (prevents disorienting sub-floor inversion).
  - Distance clamped `[6, 160]` and pan bounds clamped to the active organization bounding box.
- **Camera Presets & Search-to-Object Navigation**:
  - `OVERVIEW` — Fits entire org bounding sphere cleanly into current aspect ratio.
  - `DEPARTMENT_FOCUS(deptId)` — Frames the department platform at an ergonomic 38° elevation.
  - `EMPLOYEE_FOCUS(empId)` — Smoothly flies (`0.75s` GSAP `power3.inOut` tween on camera position + OrbitControls target) to offset coordinates framing the employee while leaving screen-right space unobstructed for the Inspector Drawer.
  - `CONFLICT_FOCUS` — Cycles focus across `CRITICAL` / `HIGH` conflict beacons.
- **User Interruptibility**: The instant the user grabs OrbitControls (`pointerdown` or `wheel`), any active GSAP camera tween is killed immediately (`tween.kill()`) so the camera never fights human input.
- **Keyboard Accessibility**: `R` resets camera to Overview; `Escape` clears selection; `ArrowLeft`/`ArrowRight` steps through filtered search results; `Tab` moves focus to accessible HUD controls.

---

## 7. Object Selection, Picking & Synchronized State

- **Picking Pipeline**: R3F raycasting hits the single `InstancedMesh` and delivers `event.instanceId`. An O(1) array lookup (`indexToEmployeeId[instanceId]`) resolves the canonical `employeeId`.
- **Hover Optimization**: Hover highlights do NOT trigger full React tree re-renders; a dedicated lightweight `SelectionHaloMesh` repositions imperatively to the hovered instance's matrix and displays a throttled (`<= 30Hz`) floating Glass Tooltip positioned via projected NDC coordinates.
- **Click vs. Orbit Disambiguation**: Track pointerdown coordinates; treat pointerup as a node selection click only if pointer travel `< 5px` (prevents accidental selection while dragging to orbit).
- **Screen-Reader Mirror**: A visually hidden `aria-live="polite"` region announces selected node name, department, utilization %, and conflict status for assistive technology parity.

---

## 8. Responsive Quality Tiers, Reduced Motion & WebGL Fallback

### 8.1 Adaptive Performance Tiers
At scene mount, `detectSpatialCapabilities()` probes WebGL2 support, `WEBGL_debug_renderer_info` (detecting software renderers like SwiftShader/llvmpipe), `MAX_VERTEX_ATTRIBS`, hardware concurrency, and viewport class, assigning an initial tier that `@react-three/drei`'s `<PerformanceMonitor>` can automatically step down if rolling FPS drops below `32 FPS` for `> 2.5s`:

| Tier | Target Device | DPR Cap | Postprocessing | Max Shadows / Lights | Frameloop |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `ULTRA` | Discrete Desktop GPU | `min(dpr, 2)` | Selective Bloom (luminance threshold `0.85`, mipmapBlur) | Directional + Rim + Environment | Adaptive (60fps during motion, demand when idle) |
| `HIGH` | Integrated Desktop / Laptop | `min(dpr, 1.5)` | Selective Bloom (half-res) or off | Directional + Hemisphere | Adaptive |
| `MEDIUM` | Tablet / Low-power Laptop | `min(dpr, 1.25)` | Disabled | Hemisphere + 1 Directional | Demand + throttled pulse |
| `LOW` | Mobile Smartphone | `1.0` | Disabled | Unlit/Matcap + Emissive | Demand (on-interaction only) |
| `FALLBACK_2D` | No WebGL / Software GPU / User Preference | N/A | N/A | N/A | Standard DOM/Canvas 2D |

### 8.2 Reduced-Motion Support
Respects `window.matchMedia('(prefers-reduced-motion: reduce)')` automatically AND provides a persistent user override in Settings + 3D HUD:
- Camera transitions switch from GSAP swoops (`0.75s`) to immediate target cuts (`0.0s`).
- Shader pulse frequencies, orbital drift, and particle/ambient motion uniforms are locked to `0.0`.
- GSAP ScrollTrigger scrub animations on the Landing Page fall back to static clean opacity reveals.

### 8.3 WebGL Fallback & Context-Loss Recovery
1. **Pre-Mount Probe**: If WebGL context creation fails or user selects `2D Mode`, `<SpatialViewport />` renders `<SpatialFallback2D />` immediately without loading Three.js.
2. **Runtime Error Boundary & `webglcontextlost`**: `<SpatialErrorBoundary>` wraps the lazy `<SpatialCanvasRuntime />`. A listener on `gl.domElement` handles `webglcontextlost` (`e.preventDefault()`) during mounted runtime and transitions safely to `<SpatialFallback2D />` while ignoring intentional unmount teardowns.
3. **Full-Parity 2D Fallback (`SpatialFallback2D`)**: Interactive SVG clustered sector map (with stratified per-sector sampling at 1,000+ units so every sector stays populated) + compact searchable tactical list sharing the **exact same Zustand filter/selection store, inspector panel, and lens color encoding** as the 3D scene.

---

## 9. Phase 1 Implemented Module Map (`apps/web/src/features/spatial/`)

| Subdirectory | Implemented Files | Responsibility |
| :--- | :--- | :--- |
| `types/` | `spatial.types.ts` | Camera presets, lighting presets, tooltip, performance metrics & interaction contracts |
| `utils/` | `capabilities.ts` | WebGL2/GPU capability probe, tier render config, lens color projection, deterministic calibration dataset |
| `hooks/` | `useSpatialStore.ts` | Isolated Zustand store for lens, lighting, camera intent, quality tier, selection, filters & live telemetry |
| `shaders/` | `spatialShaders.ts` | Custom GLSL `HORIZON_GRID` (`fwidth` infinite grid + sweep) & `CAPACITY_RING` instanced radial arc shader |
| `materials/` | `materialLibrary.ts` | Reusable disposable Three.js shader & standard material factories aligned with `tokens.css` |
| `controls/` | `SpatialCameraRig.tsx` | 4 camera presets (`OVERVIEW`, `TACTICAL_ISO`, `ORBITAL_CLOSE`, `TOP_GRID`), OrbitControls & interruptible GSAP flights |
| `objects/` | `SpatialHorizonGrid.tsx`, `DepartmentSectors.tsx`, `InstancedNodeField.tsx`, `ProjectHubConstellation.tsx` | Pooled `InstancedMesh` nodes/rings/beacons, O(1) picking, hover/selection reticles, batched Bézier hub arcs |
| `scenes/` | `SpatialEnvironmentRig.tsx`, `SpatialFoundationScene.tsx` | 3 lighting presets, atmospheric fog, conditional selective Bloom (`ULTRA`/`HIGH`), `<PerformanceMonitor>` & telemetry probe |
| `components/` | `SpatialCanvasRuntime.tsx`, `SpatialViewport.tsx`, `SpatialTooltipOverlay.tsx`, `SpatialPerformanceHud.tsx`, `SpatialFallback2D.tsx` | Lazy-loaded `<Canvas>`, error/context-loss boundary, NDC floating tooltips + `aria-live` mirror, FPS HUD & 2D fallback |
