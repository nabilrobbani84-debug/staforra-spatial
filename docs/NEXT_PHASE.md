# STAFFORA SPATIAL — Next Phase Recommendation (PHASE 2)

> **Recommended Next Phase**: PHASE 2 — Backend Database Foundation, Enterprise Authentication/RBAC Spine & Public Landing Experience  
> **Prerequisite**: PHASE 1 Complete & Verified (`pnpm typecheck`, `pnpm build`, 6-viewport live QA passing)

---

## 1. Recommended Phase 2 Objective

Stand up the production backend persistence and security spine (`apps/api` — NestJS + PostgreSQL 17 + Prisma + Argon2id/JWT/HttpOnly Refresh Auth + RBAC/ABAC + Audit Logs) and connect the frontend's Public Landing Experience, real Authentication UI (`/login`, `/register`, `/forgot-password`, `/reset-password`), and protected route guards—creating the secure live backbone required for Phase 3–8 workforce modules.

*(Note: If you prefer to build the Public Landing Experience as a standalone frontend phase before starting NestJS + PostgreSQL, Phase 2A and 2B below can be executed independently.)*

---

## 2. Recommended Deliverables

### Track 2A — Backend Persistence & Security Spine (`apps/api`)
- Bootstrap NestJS application inside `apps/api` with Zod-validated env config, Pino structured logging, Helmet, CORS allowlist, `@nestjs/throttler`, RFC 7807 exception filter, and OpenAPI docs.
- Add `docker-compose.yml` for PostgreSQL 17 (while supporting native local `postgresql-x64-17` via `DATABASE_URL`).
- Author full `apps/api/prisma/schema.prisma` per `docs/DATABASE_SCHEMA.md`, run initial migration, and create an idempotent seed script (7 canonical roles, full permission matrix, `organization_settings`, and starter multi-role enterprise records).
- Implement complete `/api/v1/auth/*` endpoints (register, login + lockout, rotating HttpOnly refresh + token-family reuse detection, logout/logout-all, `/me`, forgot/reset password), `JwtAuthGuard`, `PermissionsGuard`, `ScopePolicyService`, `AuditService`, and `/api/v1/health(/ready)`.
- Verify with automated backend unit & integration tests (including RBAC negative tests and audit log redaction checks).

### Track 2B — Frontend Auth Integration & Public Landing Experience (`apps/web`)
- Install `zod`, `react-hook-form`, `@hookform/resolvers`, and `@tanstack/react-query` in `apps/web` + shared Zod schemas in `packages/shared`.
- Build Public Landing Experience (`/`) reusing the Phase 1 lazy-loaded 3D foundation & GSAP ScrollTrigger reveals, responsive nav, feature walkthroughs, use cases, pricing-ready tiers, and Login/Register entry points.
- Build real validated Auth pages (`/login`, `/register`, `/forgot-password`, `/reset-password`), silent refresh HTTP client, RBAC route guards, and hydrate `UserProfileMenu` in `AppShell` with live `/api/v1/auth/me` session identity & real Logout.

---

## 3. Phase 2 Exit Criteria
1. `pnpm typecheck` and `pnpm build` pass across `packages/shared`, `apps/api`, and `apps/web`.
2. PostgreSQL 17 migration and idempotent seed run cleanly.
3. Auth & RBAC integration tests pass (login, lockout, refresh rotation/reuse revocation, password reset, `401`/`403` enforcement, immutable `audit_logs` capture).
4. Live browser verification confirms Public Landing -> Login -> Protected App Shell -> Reload Persistence -> Logout cleanly across desktop and mobile viewports.
