# STAFFORA SPATIAL — System, Security & Integration Architecture

> **Document Status**: Phase 0 Baseline  
> **Architecture Pattern**: Modular Monorepo (`pnpm` workspaces) — React 19 SPA + NestJS Modular Monolith + PostgreSQL 17 / Prisma + Isolated 3D Rendering Layer

---

## 1. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (apps/web — React 19 + Vite + TS)"]
        Router["React Router v7 + RBAC Route Guards"]
        Features["Feature Modules (Dashboard, Directory, Allocations, Approvals, Analytics, AI)"]
        TQ["TanStack Query v5 (Server State & Cache)"]
        Zustand["Zustand v5 (UI, Filter, Selection, Camera Intent State)"]
        Adapter["Pure Spatial Projection Layer (Domain Truth -> Render Buffers)"]
        Scene3D["Isolated 3D Engine (Three.js / R3F / InstancedMesh / Shaders)"]
        Fallback2D["Full-Parity 2D Spatial / List Fallback"]
        WSClient["Socket.IO Client (Live Cache Invalidation & Event Patching)"]

        Router --> Features
        Features --> TQ
        Features --> Zustand
        TQ --> Adapter
        Zustand --> Adapter
        Adapter --> Scene3D
        Adapter --> Fallback2D
        WSClient --> TQ
        WSClient --> Zustand
    end

    subgraph Shared["Shared Contracts (packages/shared)"]
        Zod["Zod Schemas, Enums, Permission Constants, Domain DTO Types"]
    end

    subgraph Backend["Backend API (apps/api — NestJS + TypeScript)"]
        Gateway["REST Controllers (/api/v1) + Guards + Zod Validation + Throttler"]
        WSGateway["WebSocket Gateway (/ws/workforce — JWT Auth + Rooms)"]
        Modules["Domain Modules (Auth, Org, Skills, Capacity, Projects, Allocations, Conflicts, Approvals, Analytics, Spatial, Notifications, Audit)"]
        AIOrch["AI Workforce Orchestrator (Tool-Grounded LLM + Deterministic Fallback)"]
        DomainEvents["Internal Event Bus (EventEmitter2)"]
        Prisma["Prisma ORM + Transaction Manager"]

        Gateway --> Modules
        Gateway --> AIOrch
        AIOrch --> Modules
        Modules --> Prisma
        Modules --> DomainEvents
        DomainEvents --> WSGateway
    end

    subgraph Data["Persistence & External Services"]
        PG["PostgreSQL 17 (Canonical Single Source of Truth)"]
        LLM["Optional External LLM Provider (Server-Side Only)"]
    end

    TQ <-->|"HTTPS JSON + Bearer JWT / HttpOnly Refresh Cookie"| Gateway
    WSClient <-->|"WSS Authenticated"| WSGateway
    Prisma <--> PG
    AIOrch -.->|"Optional Tool-Calling API"| LLM
    Shared -.-> Client
    Shared -.-> Backend
```

---

## 2. Monorepo Structure (`staffora-spatial`)

```text
staffora-spatial/
├── apps/
│   ├── web/                          # React 19 + Vite + TypeScript + Tailwind + R3F
│   │   ├── src/
│   │   │   ├── config/               # Navigation, route metadata, shell config
│   │   │   ├── pages/                # Route-level workspaces & workbenches
│   │   │   ├── features/             # Domain-isolated modules
│   │   │   │   └── spatial/          # STRICTLY ISOLATED 3D engine (components, scenes, objects, controls, materials, shaders, hooks, utils, types)
│   │   │   ├── components/           # Shared shadcn/ui primitives (ui/) & App Shell (shell/)
│   │   │   ├── lib/                  # Utilities (cn), Motion + GSAP motion system (motion/)
│   │   │   ├── styles/               # tokens.css & globals.css
│   │   │   └── stores/               # Ephemeral client UI state (Zustand: shell, workspaces, notifications)
│   └── api/                          # NestJS Modular Monolith + Prisma
│       ├── prisma/                   # schema.prisma, migrations/, seed.ts
│       └── src/
│           ├── common/               # Guards, decorators, interceptors (audit, logging, correlation-id), exception filters, pagination
│           ├── config/               # Zod-validated environment configuration
│           ├── prisma/               # PrismaService + interactive transaction helpers
│           └── modules/              # auth, users, departments, employees, skills, capacity, projects, allocations, conflicts, approvals, spatial, analytics, ai, notifications, audit, settings, realtime
├── packages/
│   └── shared/                       # Shared Zod schemas, role/permission constants, API contract types, conflict/capacity math constants
├── docs/                             # Living enterprise documentation suite
├── docker-compose.yml                # Local PostgreSQL 17 + optional containerized web/api
├── pnpm-workspace.yaml
└── package.json
```

---

## 3. Frontend Architecture (`apps/web`)

### 3.1 Strict Separation of Concerns
1. **Server State (`TanStack Query v5`)**: Owns all persistent domain data fetched from `/api/v1/*`. Configured with structured query keys (e.g., `['employees', filters]`, `['spatial', 'universe', filters]`, `['conflicts', { status: 'OPEN' }]`) so WebSocket events perform targeted invalidation or optimistic cache patches.
2. **Client & Interaction State (`Zustand v5`)**: Owns strictly ephemeral UI state:
   - `selectedEntity`: `{ type: 'EMPLOYEE' | 'DEPARTMENT' | 'PROJECT' | 'CONFLICT'; id: string } | null`
   - `hoveredEntity`: `{ type: ...; id: string } | null`
   - `spatialLens`: `'DEPARTMENT' | 'SKILL' | 'WORKLOAD' | 'CONFLICT' | 'AVAILABILITY'`
   - `activeFilters`: synchronized filter state shared across 3D Universe, 2D Fallback, and side panels
   - `cameraIntent`: declarative focus commands (`{ mode: 'FOCUS_NODE', id, nonce }`) consumed by the 3D camera rig
   - `renderPreferences`: quality tier, reduced-motion override, 2D/3D mode toggle
3. **Forms & Validation**: `React Hook Form` + `@hookform/resolvers/zod` importing shared schemas from `@staffora/shared`.
4. **Motion Architecture**:
   - `Motion for React` for declarative UI transitions, drawer reveals, filter chips, and layout animations.
   - `GSAP` + `ScrollTrigger` exclusively for cinematic Landing Page scroll choreography and imperative 3D camera timeline sequences, strictly respecting `prefers-reduced-motion`.
5. **3D Isolation Boundary**:
   - Files under `src/spatial/` **MUST NEVER** import API clients, TanStack Query hooks, Prisma/DB internals, or mutation business logic.
   - Data enters `src/spatial/` solely via a pure, memoized **Spatial Projection Adapter** (`projectUniverseToRenderModel(apiSnapshot, filters, lens)`) returning flat typed arrays and lightweight scene descriptors.
   - Interactions exit `src/spatial/` via typed callback props (`onSelectNode(id)`, `onHoverNode(id)`, `onFocusDepartment(id)`), keeping the 3D layer completely decoupled, testable, and swappable with the 2D fallback.

### 3.2 Responsive & Accessibility Architecture
- **Desktop (`>= 1280px`)**: Multi-panel enterprise layout (collapsible left rail, main viewport / 3D canvas, slide-over entity inspector, command palette `Ctrl/Cmd+K`).
- **Tablet (`768px – 1279px`)**: Collapsible rail, adaptive drawer overlays, simplified 3D LOD/postprocessing, touch gestures (pinch zoom, single-finger orbit, tap select).
- **Mobile (`< 768px`)**: Bottom primary navigation bar, compact KPI strips, optional lightweight 3D preview with prominent 2D list/cluster toggle for complex spatial workflows.
- **Accessibility**: Full keyboard navigation, focus traps in modals/drawers, ARIA live regions announcing 3D node selection changes, high-contrast focus rings, and WCAG AA contrast on dark glass surfaces.

---

## 4. Backend Architecture (`apps/api`)

### 4.1 NestJS Modular Monolith
Each business domain is encapsulated in a dedicated NestJS module following a clean 4-layer structure:
- **Controller Layer**: HTTP routing, `@RequirePermissions(...)`, Zod DTO parsing, Swagger metadata. Zero business logic.
- **Application Service Layer**: Orchestrates transactions, enforces RBAC/ABAC scope boundaries, triggers domain calculators (`CapacityCalculatorService`, `ConflictDetectionService`), persists audit entries, and emits typed domain events.
- **Domain Policy / Pure Engine Layer**: Pure deterministic TypeScript functions for utilization calculation, overlapping date-window intersection, conflict severity classification, skill match scoring, and DAG cycle validation (unit-tested with zero DB dependency).
- **Data Access Layer (`PrismaService`)**: Parameterized queries, optimistic locking (`version`), cursor/offset pagination, and read-optimized spatial/analytics projections.

### 4.2 Transactional Consistency Pipeline
Every allocation, availability, or approval mutation executes inside a single `prisma.$transaction(async (tx) => { ... })`:
1. Validate entity existence, permissions, scope, and optimistic `version`.
2. Persist primary mutation (`resource_allocations`, `employee_availability`, or `approval_records` + `staffing_requests`).
3. Recompute affected weekly `capacity_records` buckets for the impacted employee(s) and date range.
4. Re-evaluate `resource_conflicts` for the impacted employee(s) (opening, updating, or resolving conflict rows).
5. Insert immutable `audit_logs` record capturing `beforeState`, `afterState`, actor, and `requestId`.
6. Create persistent `notifications` rows for impacted stakeholders.
7. **After commit**: Emit typed domain events (`workforce.allocation.updated`, `workforce.conflict.changed`, `workforce.approval.decided`) -> `RealtimeGateway` pushes lightweight delta notifications to authorized WebSocket rooms.

---

## 5. Real-Time Communication Architecture

- **Transport**: Socket.IO via `@nestjs/websockets` mounted at namespace `/ws/workforce`.
- **Authentication**: JWT Access Token passed in Socket.IO `auth.token` during handshake. Unauthenticated sockets are rejected immediately before joining any room. Token refresh reconnects seamlessly with updated credentials.
- **Room Topology & Authorization**:
  - `org:global` — joined by `SUPER_ADMIN`, `EXECUTIVE`, `RESOURCE_MANAGER`, `AUDITOR`.
  - `dept:{departmentId}` — joined by users authorized for that department subtree.
  - `project:{projectId}` — joined by managers/members assigned to that project.
  - `user:{userId}` — private notification channel for personal alerts and approval queues.
- **Event Design**: Broadcasts emit compact event envelopes (`eventId`, `type`, `entityType`, `entityId`, `departmentId`, `projectId`, `occurredAt`, `summaryDelta`) rather than unbounded full-table dumps. The frontend applies surgical TanStack Query invalidation or in-place cache updates, keeping 3D and 2D views synchronized within `< 300ms`.

---

## 6. AI Integration Architecture (Grounded & RBAC-Safe)

```mermaid
flowchart LR
    User["Authenticated User"] --> API["POST /api/v1/ai/query"]
    API --> Scope["RBAC Scope Context Builder"]
    Scope --> Router["AI Orchestrator"]
    Router -->|"API Key Present"| LLM["LLM Tool-Calling Loop (Max 4 tool hops)"]
    Router -->|"No Key / Fallback"| Det["Deterministic Intelligence Engine"]
    LLM --> Tools["Typed Read-Only Domain Tools (searchCandidates, analyzeConflicts, getDeptCapacity, explainSkillGaps)"]
    Det --> Tools
    Tools --> Services["Scoped NestJS Domain Services (PostgreSQL)"]
    Services --> Grounded["Structured Grounded Response + Citations + Draft Action Payloads"]
    Grounded --> Audit["ai_interaction_logs"]
    Grounded --> User
```

### AI Safety & Integrity Guardrails
1. **Strict Read-Only Tooling**: The AI layer NEVER executes raw SQL and NEVER invokes write services directly. It can only call vetted read-only domain tools passing the authenticated user's `PrincipalContext`.
2. **RBAC Inheritance**: If a `DEPT_MANAGER` asks about employees in another restricted department, the underlying domain service enforces the exact same scope boundary as REST endpoints.
3. **Human Confirmation**: Actionable suggestions (e.g., "Assign Maya Lin 50% to Project Orion") return a typed `draftAction` object that opens the standard UI modal/form so the human reviews validation, dry-run impact, and submits through normal endpoints.
4. **Provider-Agnostic + Offline Resilience**: Uses an abstract `LlmProvider` interface (OpenAI-compatible / Gemini adapter configured solely via server env vars). When disabled or unavailable, the deterministic scoring engine still computes grounded candidate matches, conflict resolutions, and capacity summaries with `mode: "DETERMINISTIC_ENGINE"`.

---

## 7. Security Architecture (Task 5 — Comprehensive Security Plan)

### 7.1 Authentication Lifecycle
- **Password Hashing**: `Argon2id` (memoryCost: 65536 KiB, timeCost: 3, parallelism: 1) via `argon2` library; minimum 12-character password policy with breach/complexity validation.
- **Token Strategy**:
  - **Access Token**: Short-lived signed JWT (`15m` TTL, HS256/RS256 with `kid` support), held **in JavaScript memory only** (never `localStorage` or `sessionStorage`) and sent via `Authorization: Bearer <token>`.
  - **Refresh Token**: Cryptographically random opaque 256-bit token (`7d` TTL), transmitted exclusively via `HttpOnly`, `Secure` (in HTTPS/prod), `SameSite=Strict` cookie scoped to `/api/v1/auth`.
  - **Refresh Rotation & Reuse Detection**: Stored as SHA-256 hash in `auth_sessions` grouped by `tokenFamilyId`. Each refresh rotates the token and marks the previous row consumed. If a previously rotated token is replayed (theft indicator), the entire `tokenFamilyId` is immediately revoked and a security audit event is logged.
- **Password Recovery**: `POST /api/v1/auth/forgot-password` always returns a uniform `202 Accepted` response (prevents email enumeration). Generates a 256-bit single-use token stored as SHA-256 hash in `password_reset_tokens` (`15m` TTL); successful reset revokes all active `auth_sessions` for that user.
- **Brute-Force Protection**: Per-IP and per-account rate limiting (`@nestjs/throttler`), plus progressive lockout after 5 consecutive failed logins (15-minute cooldown recorded in `users.lockedUntil`).

### 7.2 Authorization: RBAC + Scoped Data Access Boundaries
Every protected endpoint passes through three defense layers:
1. **`JwtAuthGuard`**: Verifies signature, expiry, and ensures `user.status === 'ACTIVE'`.
2. **`PermissionsGuard`**: Evaluates `@RequirePermissions('allocations:write')` against the user's resolved role permissions.
3. **`ScopePolicyService` (ABAC / Row-Level Boundary)**: Enforces contextual access inside service queries:

| Capability | `SUPER_ADMIN` | `EXECUTIVE` | `RESOURCE_MANAGER` | `DEPT_MANAGER` | `PROJECT_MANAGER` | `EMPLOYEE` | `AUDITOR` |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| View Workforce Universe | Global | Global | Global | Global (Basic) + Dept (Full) | Global (Basic) + Project (Full) | Org Graph (Redacted) | Global (Read) |
| Manage Employees | Global | Read | Read/Update Staff Fields | Own Dept Subtree | Read | Self (Limited) | Read |
| Manage Departments | Global | Read | Read | Own Dept Metadata | Read | Read | Read |
| Verify Employee Skills | Global | Read | Global | Own Dept Subtree | Read | Self-Propose Only | Read |
| Direct Allocations | Global | Read | Global | Own Dept Staff | Request Only | Read Self | Read |
| Approve Staffing Requests | Global | Tier 2 / Escalated | Tier 2 / Global | Tier 1 (Own Dept) | None | None | Read |
| Resolve Conflicts | Global | Global | Global | Own Dept Scope | Own Project Scope | None | Read |
| Executive Analytics | Global | Global | Global | Own Dept Subtree | Own Projects | None | Read |
| Audit Logs | Global Read | Global Read | None | None (Scoped Optional) | None | None | Global Read |
| Organization Settings | Read/Write | Read | Read | None | None | None | Read |

- **Field-Level Redaction**: Serializer/DTO mappers strip internal cost/rate or HR-private fields unless the caller holds `employees:read_sensitive`.

### 7.3 Input Validation & API Hardening
- **Strict Validation**: Every request body, query string, and path parameter is validated via Zod DTOs stripping unknown properties (prevents mass-assignment attacks).
- **Injection Prevention**: Prisma parameterized queries exclusively; any raw analytical SQL (if ever required) must use Prisma tagged template `Prisma.sql` with bound parameters—never string concatenation.
- **HTTP Security Headers**: `helmet` enabled (CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, HSTS in production).
- **CORS**: Explicit origin allowlist from `CORS_ORIGINS` env variable with `credentials: true`—never wildcard `*` with credentials.
- **Payload & Rate Limits**: JSON body cap (`1MB`), tiered rate limits (`5 req/min` on auth login/reset, `120 req/min` standard API, `20 req/min` AI queries).
- **Idempotency**: State-changing allocation and approval endpoints accept `Idempotency-Key` headers to protect against double-submissions on flaky networks.

### 7.4 Audit Logging & Secrets Management
- **Immutable Audit Trail**: Every auth event (login, failure, logout, token reuse, password reset), RBAC change, employee edit, allocation write, conflict resolution, approval decision, and setting change writes to `audit_logs` within the mutation transaction, tagged with `X-Request-Id`.
- **Log Hygiene**: Structured JSON logs (`pino`) automatically redact `authorization`, `cookie`, `password`, `token`, and `apiKey` fields.
- **Secrets Management**:
  - Local dev uses `.env` (strictly `.gitignore`d) paired with committed `.env.example` templates.
  - Backend fails fast at boot if required secrets (`DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) are missing or below minimum entropy (`>= 32 chars`).
  - Zero server secrets ever prefixed with `VITE_`.
  - Production deployment consumes secrets via runtime environment injection from secret managers (Vault / AWS Secrets Manager / GCP Secret Manager) with key rotation support.
