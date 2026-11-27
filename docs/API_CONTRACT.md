# STAFFORA SPATIAL — API & Real-Time Contract Specification

> **Document Status**: Phase 0 Baseline  
> **Base Path**: `/api/v1`  
> **Realtime Namespace**: `/ws/workforce` (Socket.IO)  
> **Documentation Format**: OpenAPI 3.1 auto-generated from NestJS controllers + Zod DTOs at `/api/docs` (non-production or admin-gated)

---

## 1. Global API Conventions

### 1.1 Authentication & Standard Headers
- **Authorization**: `Authorization: Bearer <accessToken>` (15m JWT) on all protected routes.
- **Refresh Cookie**: `staffora_rt` (`HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth`).
- **Correlation**: `X-Request-Id` accepted from client or generated server-side (UUID) and echoed in response headers + audit logs.
- **Idempotency**: `Idempotency-Key` (UUID) supported on `POST /allocations`, `POST /staffing-requests`, and `POST /approvals/:id/decide`.

### 1.2 Standard Response Envelopes
**Single Resource / Action**:
```json
{
  "data": { "...": "..." },
  "meta": {
    "requestId": "req_01J...",
    "timestamp": "2026-11-27T01:45:00.000Z"
  }
}
```
**Paginated Collection**:
```json
{
  "data": [ { "...": "..." } ],
  "meta": {
    "page": 1,
    "limit": 25,
    "total": 148,
    "totalPages": 6,
    "requestId": "req_01J..."
  }
}
```
**Error Response (RFC 7807 Problem Details)**:
```json
{
  "type": "https://staffora.internal/errors/allocation-conflict",
  "title": "Optimistic Concurrency Conflict",
  "status": 409,
  "code": "CONCURRENCY_CONFLICT",
  "detail": "Allocation was modified by another manager. Refresh and retry.",
  "instance": "/api/v1/allocations/3f2a...",
  "requestId": "req_01J...",
  "errors": [
    { "field": "allocationPct", "message": "Exceeds configured hard ceiling (120%)" }
  ]
}
```

---

## 2. REST API Endpoint Matrix

### 2.1 System & Health
| Method | Endpoint | Auth / Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Liveness probe (process uptime) |
| `GET` | `/api/v1/health/ready` | Public | Readiness probe (verifies PostgreSQL connectivity) |

### 2.2 Authentication & Sessions
| Method | Endpoint | Auth / Permission | Request / Response Summary |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public (or Invite-gated) | Body `{ email, password, fullName }` -> creates `EMPLOYEE` account; returns `{ user, accessToken }` + sets refresh cookie. |
| `POST` | `/api/v1/auth/login` | Public (Rate-limited) | Body `{ email, password }` -> returns `{ user, roles, permissions, accessToken }` + sets `HttpOnly` refresh cookie. `423` if locked. |
| `POST` | `/api/v1/auth/refresh` | Refresh Cookie | Rotates refresh token family; returns new `{ accessToken, user }`. Revokes entire family on token reuse (`401`). |
| `POST` | `/api/v1/auth/logout` | Authenticated | Revokes current session & clears refresh cookie. |
| `POST` | `/api/v1/auth/logout-all` | Authenticated | Revokes all active sessions for current user. |
| `GET` | `/api/v1/auth/me` | Authenticated | Returns hydrated principal (`user`, `employeeId`, `roles`, `permissions`, `scopedDepartmentIds`, `preferences`). |
| `POST` | `/api/v1/auth/forgot-password` | Public (Rate-limited) | Body `{ email }` -> always returns `202 Accepted`. |
| `POST` | `/api/v1/auth/reset-password` | Public (Rate-limited) | Body `{ token, newPassword }` -> validates SHA-256 hash, updates Argon2id hash, revokes sessions. |

### 2.3 Workforce Universe (Unified Spatial Read API)
| Method | Endpoint | Permission | Purpose & Key Query Parameters |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/spatial/universe` | `spatial:read` | Returns single canonical spatial snapshot for 3D & 2D Universe: `departments[]`, `employees[]` (with primarySkill, topSkills, currentUtilizationPct, remainingHours, conflictSeverity, activeProjectIds), `projects[]`, `allocationLinks[]`, `summaryKPIs`. Supports `weekStart`, `departmentId`, `skillId`, `minProficiency`, `statusBand`, `conflictsOnly`, `search`. |
| `GET` | `/api/v1/spatial/focus/:entityType/:id` | `spatial:read` | Returns detailed inspector payload for a clicked node (`EMPLOYEE`, `DEPARTMENT`, `PROJECT`, `CONFLICT`) including immediate relational links. |

### 2.4 Employees & Intelligence Profiles
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/employees` | `employees:read` | Paginated directory with filters (`search`, `departmentId`, `skillId`, `minProficiency`, `seniority`, `status`, `availabilityMinPct`, `hasConflict`, `sortBy`, `sortOrder`). |
| `POST` | `/api/v1/employees` | `employees:write` | Create employee profile + initialize default weekly capacity buckets. |
| `GET` | `/api/v1/employees/:id` | `employees:read` | Full 360° Employee Profile (sensitive fields redacted unless `employees:read_sensitive`). |
| `PATCH` | `/api/v1/employees/:id` | `employees:write` | Update profile, reporting manager (DAG validated), or department transfer. |
| `DELETE` | `/api/v1/employees/:id` | `employees:delete` | Soft-deactivate employee (`409` if active future allocations exist without reassignment). |
| `GET` | `/api/v1/employees/:id/timeline` | `employees:read` | Weekly timeline combining availability, allocations, capacity buckets, and conflicts over `[from, to]`. |

### 2.5 Departments
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/departments` | `departments:read` | Flat list with aggregated headcount, avg utilization, bench hours, open conflict count. |
| `GET` | `/api/v1/departments/tree` | `departments:read` | Nested organizational hierarchy tree with subtree-rolled-up telemetry. |
| `POST` | `/api/v1/departments` | `departments:write` | Create department and compute `hierarchy_path`. |
| `GET` | `/api/v1/departments/:id` | `departments:read` | Detailed department profile, direct employees, active projects, skill breakdown. |
| `PATCH` | `/api/v1/departments/:id` | `departments:write` | Edit metadata, accent color, manager, or re-parent (cycle validated). |
| `DELETE` | `/api/v1/departments/:id` | `departments:delete` | Archive department (blocked `409` if active employees/projects exist). |

### 2.6 Skills & Capability Mapping
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/skills` | `skills:read` | List canonical skills with supply headcount and active project demand count. |
| `POST` | `/api/v1/skills` | `skills:write` | Create skill (normalized duplicate check). |
| `PATCH` | `/api/v1/skills/:id` | `skills:write` | Update category, color, description, archive status. |
| `GET` | `/api/v1/skills/matrix` | `skills:read` | Paginated employee x skill proficiency matrix filterable by department/category. |
| `GET` | `/api/v1/skills/gap-analysis` | `skills:read` | Compares open `project_requirements` against available `employee_skills` over `[from, to]`, returning deficit counts & risk scores. |
| `POST` | `/api/v1/employees/:id/skills` | `skills:map_self` or `skills:write` | Attach or update skill proficiency for employee. |
| `PATCH` | `/api/v1/employees/:id/skills/:skillId` | `skills:map_self` or `skills:write` | Update proficiency, years, or `isPrimary` (atomically unsets previous primary). |
| `DELETE` | `/api/v1/employees/:id/skills/:skillId` | `skills:map_self` or `skills:write` | Remove skill from employee profile. |
| `POST` | `/api/v1/employees/:id/skills/:skillId/verify` | `skills:verify` | Manager endorses skill (`VERIFIED`), recording verifier & timestamp. |

### 2.7 Capacity & Availability Intelligence
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/capacity/overview` | `capacity:read` | Aggregate org/department capacity KPIs, band distribution, and bench hours for `[from, to]`. |
| `GET` | `/api/v1/capacity/heatmap` | `capacity:read` | Employee-by-week capacity grid (`weekStart`, `base`, `leave`, `allocated`, `remaining`, `utilizationPct`, `statusBand`). |
| `GET` | `/api/v1/employees/:id/availability` | `capacity:read` | List availability / leave blocks for employee. |
| `POST` | `/api/v1/employees/:id/availability` | `availability:write` | Add leave/schedule block -> atomically recomputes `capacity_records` + evaluates `AVAILABILITY_CLASH` conflicts. |
| `PATCH` | `/api/v1/employees/:id/availability/:availId` | `availability:write` | Edit leave/schedule block + recompute. |
| `DELETE` | `/api/v1/employees/:id/availability/:availId` | `availability:write` | Remove block + recompute. |

### 2.8 Projects & Requirements
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/projects` | `projects:read` | Paginated portfolio with live `staffingReadinessPct`, allocated headcount, open conflicts. |
| `POST` | `/api/v1/projects` | `projects:write` | Create project. |
| `GET` | `/api/v1/projects/:id` | `projects:read` | Detailed project workspace (requirements, active allocations, pending requests, conflicts). |
| `PATCH` | `/api/v1/projects/:id` | `projects:write` | Update project metadata / controlled lifecycle transition (`version` checked). |
| `POST` | `/api/v1/projects/:id/requirements` | `projects:write` | Add skill/headcount requirement (validates dates within project range). |
| `PATCH` | `/api/v1/projects/:id/requirements/:reqId` | `projects:write` | Update requirement. |
| `DELETE` | `/api/v1/projects/:id/requirements/:reqId` | `projects:write` | Remove unfulfilled requirement. |
| `GET` | `/api/v1/projects/:id/candidate-matches` | `allocations:read` | Deterministic ranked list of best available employees per requirement (`skillScore`, `availabilityScore`, `conflictRisk`, `overallFit`). |

### 2.9 Resource Allocations
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/allocations` | `allocations:read` | Filterable allocations list/timeline (`employeeId`, `projectId`, `departmentId`, `status`, `from`, `to`). |
| `POST` | `/api/v1/allocations/simulate` | `allocations:read` | **Dry-Run What-If Engine**: Returns projected weekly utilization curve, remaining capacity, and any predicted conflicts without writing to DB. |
| `POST` | `/api/v1/allocations` | `allocations:write` | Create allocation atomically (updates `capacity_records`, `resource_conflicts`, `audit_logs`, emits WS event). Enforces hard ceiling & scope. |
| `PATCH` | `/api/v1/allocations/:id` | `allocations:write` | Resize dates, % load, or status (`version` required for optimistic lock). |
| `POST` | `/api/v1/allocations/:id/release` | `allocations:write` | Cleanly end an allocation early on a specified effective date (`releaseDate`) and recompute future weeks. |
| `DELETE` | `/api/v1/allocations/:id` | `allocations:write` | Cancel/remove allocation + recompute capacity & conflicts. |

### 2.10 Conflict Detection & Resolution
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/conflicts` | `conflicts:read` | Filterable conflict queue (`status`, `severity`, `type`, `departmentId`, `projectId`, `employeeId`). |
| `GET` | `/api/v1/conflicts/summary` | `conflicts:read` | Counts grouped by severity & type for dashboard badges and 3D HUD. |
| `GET` | `/api/v1/conflicts/:id` | `conflicts:read` | Full conflict diagnostics with overlapping allocation details. |
| `GET` | `/api/v1/conflicts/:id/suggestions` | `conflicts:read` | Actionable deterministic options: scale-down %, date shift, or ranked replacement candidates. |
| `POST` | `/api/v1/conflicts/:id/acknowledge` | `conflicts:resolve` | Acknowledge accepted overload with mandatory justification note. |
| `POST` | `/api/v1/conflicts/:id/resolve` | `conflicts:resolve` | Execute structured resolution action (e.g., `ADJUST_ALLOCATION` or `SWAP_EMPLOYEE`) atomically inside a transaction. |

### 2.11 Staffing Requests & Approval Center
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staffing-requests` | `approvals:read` | Requests submitted by user or visible in scope. |
| `POST` | `/api/v1/staffing-requests` | `staffing_requests:create` | Creates request + computes multi-step `approval_records` chain + notifies Tier-1 approvers. |
| `GET` | `/api/v1/staffing-requests/:id` | `approvals:read` | Full request with live impact simulation & approval history timeline. |
| `POST` | `/api/v1/staffing-requests/:id/cancel` | `staffing_requests:create` | Requester cancels pending request. |
| `GET` | `/api/v1/approvals/pending` | `approvals:decide` | Action queue of pending approval steps assigned to caller (or caller's role + dept scope). |
| `POST` | `/api/v1/approvals/:approvalId/decide` | `approvals:decide` | Body `{ decision: 'APPROVED' | 'REJECTED' | 'ESCALATED', comment?, version }`. Blocks self-approval; final approval atomically creates `ACTIVE` allocation. |

### 2.12 AI Workforce Assistant
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/ai/query` | `ai:query` | Body `{ prompt, context?: { departmentId?, projectId?, employeeId? }, stream?: boolean }`. Returns grounded answer, `mode` (`LLM_GROUNDED` or `DETERMINISTIC_ENGINE`), `citations[]`, and optional `draftActions[]`. |
| `POST` | `/api/v1/ai/recommend-candidates` | `ai:query` | Structured skill/capacity matching explanation for a project requirement. |
| `POST` | `/api/v1/ai/suggest-conflict-resolution` | `ai:query` | Grounded trade-off analysis for resolving a specific `conflictId`. |
| `GET` | `/api/v1/ai/history` | `ai:query` | Caller's recent AI assistant queries. |

### 2.13 Analytics, Notifications, Audit Logs & Settings
| Method | Endpoint | Permission | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/analytics/overview` | `analytics:read` | Executive KPIs (avg utilization, bench hours, active projects, staffing readiness, open conflicts, approval SLA). |
| `GET` | `/api/v1/analytics/utilization-trend` | `analytics:read` | Weekly utilization & capacity time series across `[from, to]`. |
| `GET` | `/api/v1/analytics/department-health` | `analytics:read` | Per-department capacity, overload count, and skill density breakdown. |
| `GET` | `/api/v1/analytics/skill-demand-supply` | `analytics:read` | Supply vs. requirement demand by skill/category. |
| `GET` | `/api/v1/analytics/export` | `analytics:export` | Streams CSV or JSON snapshot respecting caller's RBAC scope. |
| `GET` | `/api/v1/notifications` | Authenticated | Caller's notifications (`unreadOnly`, pagination) + `unreadCount`. |
| `PATCH` | `/api/v1/notifications/:id/read` | Authenticated | Marks caller's notification read. |
| `POST` | `/api/v1/notifications/read-all` | Authenticated | Marks all caller notifications read. |
| `GET` | `/api/v1/audit-logs` | `audit:read` | Immutable audit log viewer (`actorUserId`, `action`, `entityType`, `entityId`, `from`, `to`, `requestId`). |
| `GET` | `/api/v1/audit-logs/:id` | `audit:read` | Single audit entry with full redacted before/after JSON diff. |
| `GET` / `PATCH` | `/api/v1/settings/organization` | `settings:read` / `settings:write` | Read/update org utilization thresholds & approval SLA policies. |
| `GET` / `PATCH` | `/api/v1/settings/preferences` | Authenticated | Read/update personal UI, 3D quality tier, and reduced-motion preferences. |

---

## 3. WebSocket Event Contract (`/ws/workforce`)

### 3.1 Handshake & Room Subscription
- **Client Connect**: `io('/ws/workforce', { auth: { token: accessToken } })`
- **Server Auto-Join**: Upon JWT verification, server automatically joins client to `user:{userId}` plus authorized `org:global` or `dept:{id}` rooms.
- **Client Focus Subscription**: `client.emit('subscribe:project', { projectId })` (server verifies `projects:read` scope before joining `project:{projectId}`).

### 3.2 Server-to-Client Events
| Event Name | Target Rooms | Payload Summary | Frontend Reaction |
| :--- | :--- | :--- | :--- |
| `workforce.allocation.changed` | `org:global`, `dept:{id}`, `project:{id}` | `{ action, allocationId, employeeId, projectId, departmentId, updatedAt }` | Invalidate `['spatial', 'universe']`, `['allocations']`, `['capacity']`, `['analytics']`. |
| `workforce.capacity.recomputed` | `org:global`, `dept:{id}` | `{ employeeId, departmentId, currentUtilizationPct, statusBand }` | Patch 3D node capacity metric smoothly + invalidate capacity heatmap. |
| `workforce.conflict.changed` | `org:global`, `dept:{id}`, `project:{id}` | `{ conflictId, employeeId, status, severity, type }` | Update 3D conflict beacon + refresh conflict badge & queue. |
| `workforce.approval.updated` | `user:{requesterId}`, `user:{approverId}`, `dept:{id}` | `{ requestId, status, currentStep, decision }` | Refresh approval badge/queue + show non-intrusive toast. |
| `workforce.notification.created` | `user:{recipientId}` | `{ notification }` | Prepend to notification store + increment unread counter. |
| `workforce.entity.updated` | `org:global`, `dept:{id}` | `{ entityType: 'EMPLOYEE' | 'DEPARTMENT' | 'PROJECT', entityId }` | Refresh affected directory/tree/spatial queries. |
