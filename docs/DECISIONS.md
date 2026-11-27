# STAFFORA SPATIAL — Architecture Decision Records (ADRs)

> **Document Status**: Phase 0 Baseline  
> Records key architectural, technology, security, and 3D engineering decisions along with rationales and trade-offs.

---

## ADR-001: pnpm Monorepo with Shared Contract Package
- **Status**: Accepted
- **Decision**: Organize STAFFORA SPATIAL as a single `pnpm` workspace monorepo containing `apps/web`, `apps/api`, and `packages/shared`.
- **Rationale**: `pnpm 10.15.0` is already installed locally; monorepo sharing of Zod schemas, role/permission constants, and API DTO types eliminates frontend/backend contract drift and speeds up strict TypeScript verification across the entire stack.
- **Trade-offs**: Requires coordinated TypeScript project references and workspace build order (`packages/shared` builds before apps).

## ADR-002: NestJS Modular Monolith over Microservices
- **Status**: Accepted
- **Decision**: Implement the backend as a strictly modularized NestJS monolith backed by one PostgreSQL 17 database.
- **Rationale**: Resource allocation, capacity recalculation, conflict detection, approval finalization, and audit logging require **ACID multi-entity transactions** (`prisma.$transaction`). Splitting into microservices prematurely would introduce distributed transaction complexity (Sagas/2PC), eventual consistency bugs in conflict detection, and heavy ops overhead.
- **Trade-offs**: Modules must strictly communicate through exported NestJS service interfaces (not reaching into another module's internal repositories) so future extraction remains feasible if scale ever demands it.

## ADR-003: Transactional `capacity_records` Weekly Ledger + `resource_conflicts` Materialization
- **Status**: Accepted
- **Decision**: Compute and persist weekly `capacity_records` and active `resource_conflicts` atomically inside the same database transaction whenever allocations or employee availability change, rather than recomputing date-range intersections on every read.
- **Rationale**: The 3D Workforce Universe, Capacity Heatmap, and Executive Analytics all query utilization and conflicts across hundreds to thousands of employees simultaneously. Transactional materialization guarantees **100% single-source-of-truth consistency** while achieving sub-50ms indexed reads.
- **Trade-offs**: Slightly heavier write transactions (`O(weeks_in_allocation)`) — easily mitigated because allocations span weeks/months (typically 4–52 weekly buckets per write) and happen far less frequently than dashboard/3D reads.

## ADR-004: Memory-Only Bearer JWT Access Token + HttpOnly Rotating Refresh Cookie
- **Status**: Accepted
- **Decision**: Store short-lived (`15m`) JWT access tokens in JavaScript memory only; persist long-lived (`7d`) opaque refresh tokens in `HttpOnly`, `SameSite=Strict`, `Secure` cookies backed by SHA-256 hashes and token-family reuse detection in `auth_sessions`.
- **Rationale**: Protects long-lived credentials from XSS exfiltration (unlike `localStorage`), prevents CSRF on authenticated REST mutations (Bearer header cannot be auto-sent by third-party sites), cleanly authenticates WebSocket handshakes, and enables immediate session revocation and theft detection.
- **Trade-offs**: Page reload triggers a fast silent `POST /api/v1/auth/refresh` bootstrap call before mounting protected routes.

## ADR-005: Hybrid RBAC + Scoped Data Access Boundaries (ABAC)
- **Status**: Accepted
- **Decision**: Combine granular `module:action` permissions (`roles` -> `role_permissions` -> `permissions`) with service-level `ScopePolicyService` row/subtree filtering using materialized `departments.hierarchy_path`.
- **Rationale**: Enterprise workforce systems require more than coarse role checks—a Department Manager must approve requests and edit availability for their own department subtree without viewing or mutating sibling departments' private records.
- **Trade-offs**: Every service list/get query must accept `PrincipalContext` and apply scope predicates consistently (verified by negative integration tests).

## ADR-006: Strict Isolation of 3D Rendering from Business Logic
- **Status**: Accepted
- **Decision**: Isolate all Three.js / React Three Fiber code under `apps/web/src/spatial/` behind a pure **Spatial Projection Adapter** that transforms canonical API responses into flat render buffers and emits callback intents only.
- **Rationale**: Prevents WebGL render loops from coupling to API fetching or business mutations, enables unit-testing of spatial layouts without a GPU context, allows lazy-loading the entire Three.js bundle, and lets the 2D Spatial Fallback consume the exact same projection data.
- **Trade-offs**: Requires explicit adapter mapping code between API DTOs and render descriptors.

## ADR-007: InstancedMesh + Custom GLSL Shaders + 3-Tier LOD over Per-Node React Meshes
- **Status**: Accepted
- **Decision**: Render employees, capacity rings, and conflict beacons using pooled `THREE.InstancedMesh` layers with per-instance `InstancedBufferAttribute`s and custom GLSL shaders rather than mounting one React component per employee.
- **Rationale**: Keeps draw calls under `< 25` even at 5,000+ employees, maintaining 60 FPS desktop / 30+ FPS mobile interaction and `< 1ms` filter/lens visual transitions.
- **Trade-offs**: Requires careful buffer capacity resizing, manual instance index <-> `employeeId` mapping, and GPU resource disposal discipline.

## ADR-008: Dedicated Unified Spatial Read Endpoint (`GET /api/v1/spatial/universe`)
- **Status**: Accepted
- **Decision**: Expose a single RBAC-scoped read projection endpoint returning departments, employee telemetry, primary skills, utilization, conflicts, and active project links in one compact payload.
- **Rationale**: Eliminates frontend N+1 request waterfalls when opening the 3D Universe while pulling strictly from the same canonical PostgreSQL tables (`employees`, `departments`, `capacity_records`, `resource_conflicts`, `resource_allocations`).
- **Trade-offs**: Backend projection query must stay well-indexed and compact (avoiding unbounded historical weeks in the default snapshot).

## ADR-009: In-Process Domain Events (`EventEmitter2`) + Socket.IO in Phase 1–8 (Deferred Redis Adapter)
- **Status**: Accepted
- **Decision**: Use NestJS `EventEmitter2` for internal module decoupling and direct Socket.IO broadcasts in single-instance deployments, designing gateway interfaces so `@socket.io/redis-adapter` can be dropped in for horizontal multi-replica scaling later without refactoring domain code.
- **Rationale**: Avoids requiring Redis as an unnecessary local dependency during Phases 1–8 (respecting "do not introduce unnecessary dependencies" and the fact Docker Desktop is not currently running on host).
- **Trade-offs**: Multi-instance horizontal backend scaling will require enabling the Redis Socket.IO adapter in production deployment configs.

## ADR-010: Tool-Grounded Server-Side AI with Deterministic Fallback Engine
- **Status**: Accepted
- **Decision**: Route all AI Workforce Assistant requests through a server-side orchestrator restricted to read-only RBAC-scoped domain tools, paired with a deterministic scoring/ranking fallback engine when external LLM API keys are unconfigured or unavailable.
- **Rationale**: Guarantees zero hallucinated workforce numbers, enforces RBAC data boundaries, prevents silent unauthorized writes (human-in-the-loop draft actions), and ensures the AI Assistant feature remains genuinely functional and testable even in offline/no-key environments.
- **Trade-offs**: Deterministic fallback responses are structured/templated rather than conversational prose, transparently badged as `DETERMINISTIC_ENGINE`.

## ADR-011: PostgreSQL 17 Local + Docker Dual Readiness
- **Status**: Accepted
- **Decision**: Target PostgreSQL 17 via standard `DATABASE_URL` connection string, providing `docker-compose.yml` for reproducible containerized setups while fully supporting the host's natively installed `PostgreSQL 17.4` (`postgresql-x64-17`) when Docker Desktop is stopped.
- **Rationale**: Audit confirmed Docker Desktop's Linux engine pipe is not currently running while native PostgreSQL 17.4 is already installed—dual readiness removes environment friction in Phase 1.
- **Trade-offs**: Local setup instructions must document both native PostgreSQL and Docker startup paths clearly.

## ADR-012: Living `docs/DESIGN_SYSTEM.md` Paired Directly With CSS Tokens
- **Status**: Accepted (Completed in Phase 1)
- **Decision**: Author `docs/DESIGN_SYSTEM.md` directly alongside `apps/web/src/styles/tokens.css`, `globals.css`, and `apps/web/src/components/ui/` so documented color/glass/typography/motion tokens stay 1:1 with compiled runtime CSS variables.
- **Rationale**: Eliminates specification drift between design documentation and implemented primitives.

## ADR-013: Phase 1 Visual, Shell, Motion & Reusable 3D Foundation First
- **Status**: Accepted (Phase 1 Directive)
- **Decision**: Establish the monorepo (`pnpm`), Design System, Application Shell, Motion/GSAP layer, and reusable isolated 3D Foundation (`apps/web/src/features/spatial/`) in Phase 1 prior to backend database/auth and domain CRUD implementation, using an explicitly labeled deterministic Spatial Calibration Sandbox rather than fabricated production workforce metrics.
- **Rationale**: Validates responsive UX, WebGL instancing/shader performance, reduced-motion accessibility, and 2D fallback early while maintaining strict honesty (zero fake production KPIs) before attaching live PostgreSQL/NestJS APIs in upcoming phases.
