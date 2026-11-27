# STAFFORA SPATIAL — Enterprise Design System Specification

> **Document Status**: Phase 1 Live Specification  
> **Implementation Source**: `apps/web/src/styles/tokens.css`, `apps/web/src/styles/globals.css`, `apps/web/src/components/ui/`  
> **Visual Identity**: Obsidian Dark Spatial Enterprise — calibrated luminance hierarchy, atmospheric depth, crisp technical typography, and purposeful kinetic feedback.

---

## 1. Color Token Architecture

All UI components and 3D materials draw from one synchronized token palette:

| Token CSS Variable | Hex / Value | Role & Usage |
| :--- | :--- | :--- |
| `--bg-canvas` | `#080B14` | Primary deep obsidian viewport & 3D scene horizon |
| `--bg-elevated` | `#101626` | Secondary panels, topbar, sidebar rail, command palette |
| `--bg-surface` | `#151E30` | Elevated data cards, inputs, dropdown menus, modals |
| `--bg-surface-hover` | `#1C2740` | Hover state for interactive list rows and cards |
| `--accent-primary` | `#7867FF` | Primary spatial violet CTA, active navigation indicator, selection focus |
| `--accent-primary-hover` | `#8B7DFF` | Hover highlight on primary buttons & active tabs |
| `--accent-secondary` | `#25D9E8` | Telemetry cyan highlights, spatial links, optimal bench/skill cues |
| `--status-success` | `#35C98A` | Optimal utilization (60–85%), verified status, healthy probes |
| `--status-warning` | `#FFB84D` | High utilization (86–100%), SLA warnings, medium conflicts |
| `--status-danger` | `#FF5C75` | Over-allocation (>100%), critical conflict beacons, destructive actions |
| `--text-primary` | `#F4F6FC` | Primary headings, KPI numerals, primary labels (WCAG AAA on `#080B14`) |
| `--text-secondary` | `#8D9AB2` | Secondary copy, table metadata, breadcrumbs (WCAG AA compliant) |
| `--text-muted` | `#63708A` | Captions, disabled labels, subtle axis ticks |
| `--border-subtle` | `rgba(148, 163, 204, 0.14)` | Hairline structural dividers and card perimeters |
| `--border-strong` | `rgba(148, 163, 204, 0.28)` | Active inputs, hover cards, modal rims |
| `--border-luminous` | `rgba(120, 103, 255, 0.45)` | Selected cards, focused 3D inspector panel |

---

## 2. Typography System

- **Display & UI Sans**: `'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif` — geometric precision with open counters for dense enterprise interfaces.
- **Technical / Numeric Monospace**: `'JetBrains Mono', ui-monospace, SFMono-Regular, monospace` — used with `font-variant-numeric: tabular-nums` for coordinates, utilization percentages, FPS telemetry, IDs, and keyboard shortcuts.

| Scale Class | Size / Line-Height | Weight | Tracking | Usage |
| :--- | :--- | :---: | :---: | :--- |
| `display-lg` | `2.25rem / 2.625rem` | `700` | `-0.03em` | Page hero titles |
| `heading-lg` | `1.5rem / 2rem` | `600` | `-0.025em` | Section headers |
| `heading-md` | `1.125rem / 1.5rem` | `600` | `-0.015em` | Panel & modal headers |
| `heading-sm` | `0.9375rem / 1.375rem` | `600` | `-0.01em` | Card titles, inspector blocks |
| `body-md` | `0.875rem / 1.375rem` | `400` | `0` | Standard enterprise copy |
| `body-sm` | `0.8125rem / 1.25rem` | `400` | `0` | Metadata, table cells, descriptions |
| `label-xs` | `0.6875rem / 1rem` | `600` | `0.08em` | Uppercase section eyebrows, status badges |
| `mono-sm` | `0.75rem / 1.125rem` | `500` | `0.02em` | Node codes, coordinates, shortcuts, telemetry |

---

## 3. Spacing, Grid & Responsive Breakpoints

- **Base Spacing Unit**: `4px` (`0.25rem`) strict scale (`4, 8, 12, 16, 20, 24, 32, 40, 48, 64`).
- **Grid System**: 12-column responsive CSS grid (`gap-4` mobile/tablet, `gap-5`/`gap-6` desktop) with deterministic shell layout metrics:
  - Desktop expanded sidebar: `260px` | collapsed icon rail: `72px`
  - Top navigation height: `60px`
  - Mobile bottom navigation height: `64px` (safe-area aware)
- **Verified Breakpoints**:
  - `360px` & `390px`: Compact mobile (bottom bar + slide-up sheet, 1-col stack, 2D spatial list/canvas recommended)
  - `768px` & `1024px`: Tablet (collapsible drawer sidebar, 2-col data grid, adaptive inspector sheet)
  - `1280px` & `1440px`: Laptop & wide desktop (persistent collapsible sidebar, full 3D canvas + docked inspector, 3–4 col grids)

---

## 4. Borders, Shadows & Glass Surfaces

Three calibrated glass surface elevations ensure legible hierarchy over dark 3D scenes without muddy blur:

1. **Glass Panel (`glass-panel`)**: `background: rgba(16, 22, 38, 0.78); backdrop-filter: blur(16px); border: 1px solid var(--border-subtle);` — Sidebar, top navigation, floating 3D HUD toolbars.
2. **Glass Card (`glass-card`)**: `background: linear-gradient(180deg, rgba(25, 36, 58, 0.78), rgba(16, 22, 38, 0.88)); backdrop-filter: blur(12px); border: 1px solid var(--border-subtle); box-shadow: var(--shadow-card);` — Data cards, telemetry containers, inspector drawers.
3. **Glass Overlay (`glass-overlay`)**: `background: rgba(12, 18, 32, 0.92); backdrop-filter: blur(22px); border: 1px solid var(--border-strong); box-shadow: var(--shadow-overlay);` — Modals, command palette, dropdown menus, tooltips.

**Shadow Tokens**:
- `--shadow-card`: `0 8px 30px rgba(2, 6, 18, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.05)`
- `--shadow-overlay`: `0 24px 64px rgba(0, 0, 0, 0.68), 0 0 0 1px rgba(120, 103, 255, 0.14)`
- `--shadow-glow-primary`: `0 0 24px rgba(120, 103, 255, 0.32)`
- `--shadow-glow-cyan`: `0 0 20px rgba(37, 217, 232, 0.25)`

---

## 5. Core UI Component Inventory (`apps/web/src/components/ui/`)

| Component | Variants / Capabilities | Accessibility |
| :--- | :--- | :--- |
| `Button` | `primary`, `secondary`, `ghost`, `outline`, `danger`, `cyan`; sizes `sm`, `md`, `lg`, `icon`; built-in `loading` spinner state | Keyboard focus ring, `aria-busy`, disabled guard |
| `Input` & `Textarea` | Standard, icon-adorned, password reveal toggle, error/hint states, clearable search | `aria-invalid`, linked `label` & `aria-describedby` |
| `DropdownMenu` | Triggered popover menu with groups, icons, shortcuts, destructive items, outside-click & Escape close | Keyboard arrow nav, ARIA menu roles |
| `Select` | Styled enterprise dropdown select supporting options, descriptions, badges, keyboard selection | `role="listbox"`, `aria-expanded` |
| `Modal` | Centered glass dialog with Motion spring reveal, backdrop blur, header/body/footer slots, sizes `sm`..`xl` | Focus trap, `Escape` close, `aria-modal="true"` |
| `Tooltip` | Instant hover/focus floating glass hint with directional placement & shortcut badge | `role="tooltip"`, hover & keyboard focus |
| `ToastViewport` | Live stackable notification toasts (`info`, `success`, `warning`, `danger`) with dismiss & progress bar | `aria-live="polite"`, manual close button |
| `DataCard` | Metric/telemetry card with accent hairline, trend/status badge, icon slot, optional interactive hover lift | Semantic headings, tabular numerals |
| `Badge` & `Tabs` | Semantic status pills + Motion animated active-indicator tabs | `role="tablist"`, arrow/click selection |
| `Breadcrumb` | Structured hierarchical trail with responsive truncation on mobile | `<nav aria-label="Breadcrumb">`, `aria-current="page"` |
| `LoadingStates` | Shimmer `Skeleton`, `OrbitalSpinner`, `ProgressBar`, full-panel `SpatialLoader` | `role="status"`, reduced-motion safe |
| `EmptyState` | Structured empty / blueprint panel with luminous emblem, explanation, and functional CTA | Clear heading hierarchy |
| `ErrorState` | Resilient error banner/panel with diagnostic code, explanation, and working retry handler | `role="alert"` |

---

## 6. Motion & Reduced-Motion Principles

- **Timing Philosophy**: Fast, confident, spring-damped enterprise motion (`160–280ms` micro-interactions, `320–450ms` layout/modal/page reveals, `650–800ms` GSAP 3D camera flights). Never bouncy or cartoonish.
- **Reduced Motion**: Driven by a unified `useReducedMotionPreference()` hook combining `window.matchMedia('(prefers-reduced-motion: reduce)')` with the user's in-app preference toggle. When active, Motion transitions collapse to `0.01s` opacity cuts, GSAP camera flights jump cleanly to target poses, and 3D shader pulses freeze to static luminance.
