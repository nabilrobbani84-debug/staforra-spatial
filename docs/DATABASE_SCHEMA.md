# STAFFORA SPATIAL — Database Schema & Data Integrity Specification

> **Document Status**: Phase 0 Baseline  
> **Database Engine**: PostgreSQL 17 (verified `psql 17.4` available locally; Docker `postgres:17-alpine` supported)  
> **ORM**: Prisma ORM (strict migrations, typed client, interactive transactions)  
> **Primary Key Strategy**: UUID (application/DB generated UUIDv4 or UUIDv7 for time-ordered index locality on high-write tables like `audit_logs` and `notifications`)

---

## 1. Entity-Relationship Diagram (Core Domain)

```mermaid
erDiagram
    USERS ||--o{ USER_ROLES : has
    ROLES ||--o{ USER_ROLES : assigned_to
    ROLES ||--o{ ROLE_PERMISSIONS : grants
    PERMISSIONS ||--o{ ROLE_PERMISSIONS : granted_by
    USERS ||--o{ AUTH_SESSIONS : owns
    USERS ||--o{ PASSWORD_RESET_TOKENS : requests
    USERS ||--o| EMPLOYEES : links_to

    DEPARTMENTS ||--o{ DEPARTMENTS : parent_of
    DEPARTMENTS ||--o{ EMPLOYEES : contains
    DEPARTMENTS ||--o{ PROJECTS : owns
    EMPLOYEES ||--o{ EMPLOYEES : manages

    EMPLOYEES ||--o{ EMPLOYEE_SKILLS : possesses
    SKILLS ||--o{ EMPLOYEE_SKILLS : mapped_to
    EMPLOYEES ||--o{ EMPLOYEE_AVAILABILITY : defines
    EMPLOYEES ||--o{ CAPACITY_RECORDS : aggregates
    EMPLOYEES ||--o{ RESOURCE_ALLOCATIONS : assigned_to
    EMPLOYEES ||--o{ RESOURCE_CONFLICTS : impacted_by

    PROJECTS ||--o{ PROJECT_REQUIREMENTS : requires
    SKILLS ||--o{ PROJECT_REQUIREMENTS : required_by
    PROJECTS ||--o{ RESOURCE_ALLOCATIONS : receives
    PROJECT_REQUIREMENTS ||--o{ RESOURCE_ALLOCATIONS : fulfilled_by

    PROJECTS ||--o{ STAFFING_REQUESTS : requests_for
    PROJECT_REQUIREMENTS ||--o{ STAFFING_REQUESTS : targets
    EMPLOYEES ||--o{ STAFFING_REQUESTS : proposed_for
    STAFFING_REQUESTS ||--o{ APPROVAL_RECORDS : reviewed_via

    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AUDIT_LOGS : performs
```

---

## 2. Shared Data Integrity Principles

1. **Single Source of Truth**: Every 3D spatial metric, capacity bar, conflict alert, and executive KPI derives from these canonical tables—no duplicate shadow tables or client-side synthetic totals.
2. **UTC Timestamps & Explicit Date Boundaries**:
   - All `TIMESTAMPTZ` columns store UTC timestamps.
   - Scheduling boundaries (`start_date`, `end_date`, `period_start`, `period_end`) use PostgreSQL `DATE` (inclusive ranges) so timezone offsets never shift allocation days or double-count boundary weeks.
3. **Soft-Deactivation vs Hard Delete**:
   - Master records (`users`, `employees`, `departments`, `skills`, `projects`) use status flags + `archived_at` / `deleted_at` to preserve historical allocations and audit references.
   - `audit_logs` is strictly **append-only** (no soft or hard deletes).
4. **Optimistic Concurrency**: High-contention operational tables (`resource_allocations`, `staffing_requests`, `projects`) include an integer `version` column incremented on every update to prevent lost updates.

---

## 3. Complete Table Specifications

### 3.1 Identity, Auth & RBAC

#### `users`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | User identifier |
| `email` | `VARCHAR(255)` | `NOT NULL, UNIQUE` | Stored lowercase; normalized on write |
| `password_hash` | `TEXT` | `NOT NULL` | Argon2id hash |
| `full_name` | `VARCHAR(160)` | `NOT NULL` | Display name |
| `avatar_url` | `TEXT` | `NULL` | Optional profile image URL |
| `status` | `ENUM('ACTIVE','INVITED','SUSPENDED','DEACTIVATED')` | `NOT NULL, DEFAULT 'ACTIVE'` | Auth gate check |
| `failed_login_attempts` | `SMALLINT` | `NOT NULL, DEFAULT 0` | Brute-force tracking |
| `locked_until` | `TIMESTAMPTZ` | `NULL` | Temporary lockout window |
| `last_login_at` | `TIMESTAMPTZ` | `NULL` | Telemetry |
| `preferences_json` | `JSONB` | `NOT NULL, DEFAULT '{}'` | Reduced motion, 3D quality tier, UI theme/notifications |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Indexes**: `UNIQUE (lower(email))`, `INDEX (status)`.

#### `roles`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `code` | `VARCHAR(50)` | `NOT NULL, UNIQUE` | `SUPER_ADMIN`, `EXECUTIVE`, `RESOURCE_MANAGER`, `DEPT_MANAGER`, `PROJECT_MANAGER`, `EMPLOYEE`, `AUDITOR` |
| `name` | `VARCHAR(100)` | `NOT NULL` | Human-readable label |
| `description` | `TEXT` | `NULL` | |
| `is_system` | `BOOLEAN` | `NOT NULL, DEFAULT true` | Prevents deletion of core roles |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

#### `permissions`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `code` | `VARCHAR(100)` | `NOT NULL, UNIQUE` | Format `module:action` e.g., `allocations:write`, `approvals:decide`, `audit:read` |
| `module` | `VARCHAR(50)` | `NOT NULL` | Grouping key |
| `description` | `TEXT` | `NULL` | |
- **Indexes**: `UNIQUE (code)`, `INDEX (module)`.

#### `role_permissions` (Join Table)
| Column | Type | Constraints |
| :--- | :--- | :--- |
| `role_id` | `UUID` | `FK -> roles.id ON DELETE CASCADE` |
| `permission_id` | `UUID` | `FK -> permissions.id ON DELETE CASCADE` |
- **Primary Key**: Composite `(role_id, permission_id)`.

#### `user_roles` (Join Table)
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `user_id` | `UUID` | `FK -> users.id ON DELETE CASCADE` | |
| `role_id` | `UUID` | `FK -> roles.id ON DELETE RESTRICT` | |
| `scope_department_id` | `UUID` | `NULL, FK -> departments.id ON DELETE SET NULL` | Optional department boundary override |
| `assigned_by_user_id` | `UUID` | `NULL, FK -> users.id ON DELETE SET NULL` | Governance tracking |
| `assigned_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()` | |
- **Primary Key**: Composite `(user_id, role_id)`.
- **Indexes**: `INDEX (role_id)`, `INDEX (scope_department_id)`.

#### `auth_sessions` (Supporting Security Table)
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | Session ID |
| `user_id` | `UUID` | `NOT NULL, FK -> users.id ON DELETE CASCADE` | |
| `token_family_id` | `UUID` | `NOT NULL` | Groups rotated tokens for reuse detection |
| `refresh_token_hash` | `CHAR(64)` | `NOT NULL, UNIQUE` | SHA-256 hex digest |
| `user_agent` | `TEXT` | `NULL` | |
| `ip_address` | `VARCHAR(64)` | `NULL` | |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | |
| `consumed_at` | `TIMESTAMPTZ` | `NULL` | Set when rotated |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | Set on logout or reuse detection |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()` | |
- **Indexes**: `INDEX (user_id, revoked_at)`, `INDEX (token_family_id)`, `INDEX (expires_at)`.

#### `password_reset_tokens` (Supporting Security Table)
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `user_id` | `UUID` | `NOT NULL, FK -> users.id ON DELETE CASCADE` | |
| `token_hash` | `CHAR(64)` | `NOT NULL, UNIQUE` | SHA-256 hash of single-use token |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | 15-minute TTL |
| `used_at` | `TIMESTAMPTZ` | `NULL` | Single-use enforcement |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()` | |
- **Indexes**: `INDEX (user_id)`, `INDEX (expires_at)`.

---

### 3.2 Organizational Structure & Employees

#### `departments`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `code` | `VARCHAR(32)` | `NOT NULL, UNIQUE` | e.g., `ENG-PLAT`, `AI-RES`, `DESIGN` |
| `name` | `VARCHAR(120)` | `NOT NULL` | |
| `description` | `TEXT` | `NULL` | |
| `parent_department_id` | `UUID` | `NULL, FK -> departments.id ON DELETE RESTRICT` | Tree hierarchy; `CHECK (parent_department_id <> id)` |
| `hierarchy_path` | `TEXT` | `NOT NULL` | Materialized path `/rootId/subId/` for O(1) subtree prefix queries |
| `manager_employee_id` | `UUID` | `NULL, FK -> employees.id ON DELETE SET NULL` | Department head |
| `accent_color` | `VARCHAR(16)` | `NOT NULL, DEFAULT '#7867FF'` | Consistent visual color in 2D charts & 3D sector |
| `spatial_sector_index` | `SMALLINT` | `NULL` | Deterministic orbital slot hint for stable 3D layouts |
| `status` | `ENUM('ACTIVE','ARCHIVED')` | `NOT NULL, DEFAULT 'ACTIVE'` | |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Indexes**: `UNIQUE (code)`, `INDEX (parent_department_id)`, `INDEX (hierarchy_path text_pattern_ops)`, `INDEX (status)`.
- **Business Rules**: Acyclic hierarchy enforced in service layer; cannot archive while active employees or active projects belong to it.

#### `employees`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `user_id` | `UUID` | `NULL, UNIQUE, FK -> users.id ON DELETE SET NULL` | Links employee profile to platform login account |
| `employee_code` | `VARCHAR(32)` | `NOT NULL, UNIQUE` | HR/Enterprise ID e.g. `EMP-1042` |
| `first_name` | `VARCHAR(80)` | `NOT NULL` | |
| `last_name` | `VARCHAR(80)` | `NOT NULL` | |
| `work_email` | `VARCHAR(255)` | `NOT NULL, UNIQUE` | Lowercase normalized |
| `job_title` | `VARCHAR(120)` | `NOT NULL` | |
| `seniority_level` | `ENUM('JUNIOR','MID','SENIOR','STAFF','PRINCIPAL','DIRECTOR','VP')` | `NOT NULL` | |
| `employment_type` | `ENUM('FULL_TIME','PART_TIME','CONTRACTOR','INTERN')` | `NOT NULL, DEFAULT 'FULL_TIME'` | |
| `department_id` | `UUID` | `NOT NULL, FK -> departments.id ON DELETE RESTRICT` | Primary department |
| `manager_employee_id` | `UUID` | `NULL, FK -> employees.id ON DELETE SET NULL` | Direct reporting manager; `CHECK (manager_employee_id <> id)` |
| `location` | `VARCHAR(120)` | `NULL` | City / Region / Remote |
| `timezone` | `VARCHAR(64)` | `NOT NULL, DEFAULT 'UTC'` | IANA timezone |
| `default_weekly_hours` | `NUMERIC(5,2)` | `NOT NULL, DEFAULT 40.00, CHECK (default_weekly_hours > 0 AND default_weekly_hours <= 80)` | Baseline capacity |
| `hourly_cost_rate` | `NUMERIC(10,2)` | `NULL, CHECK (hourly_cost_rate >= 0)` | Sensitive field (redacted without permission) |
| `hire_date` | `DATE` | `NOT NULL` | |
| `termination_date` | `DATE` | `NULL` | `CHECK (termination_date IS NULL OR termination_date >= hire_date)` |
| `status` | `ENUM('ACTIVE','ON_LEAVE','OFFBOARDING','INACTIVE')` | `NOT NULL, DEFAULT 'ACTIVE'` | |
| `bio` | `TEXT` | `NULL` | |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Indexes**: `UNIQUE (employee_code)`, `UNIQUE (lower(work_email))`, `INDEX (department_id, status)`, `INDEX (manager_employee_id)`, `INDEX (status)`.

---

### 3.3 Skills & Capability Mapping

#### `skills`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `name` | `VARCHAR(100)` | `NOT NULL` | Display name (e.g., `TypeScript`, `Three.js`, `Kubernetes`) |
| `normalized_name` | `VARCHAR(100)` | `NOT NULL, UNIQUE` | Lowercase trimmed canonical key |
| `category` | `VARCHAR(80)` | `NOT NULL` | e.g., `Frontend`, `Backend`, `AI/ML`, `Cloud/Infra`, `Design`, `Data`, `Product` |
| `color_hex` | `VARCHAR(16)` | `NOT NULL, DEFAULT '#25D9E8'` | Skill-lens color encoding |
| `description` | `TEXT` | `NULL` | |
| `is_archived` | `BOOLEAN` | `NOT NULL, DEFAULT false` | Preserves history |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Indexes**: `UNIQUE (normalized_name)`, `INDEX (category, is_archived)`.

#### `employee_skills`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `employee_id` | `UUID` | `NOT NULL, FK -> employees.id ON DELETE CASCADE` | |
| `skill_id` | `UUID` | `NOT NULL, FK -> skills.id ON DELETE RESTRICT` | |
| `proficiency_level` | `SMALLINT` | `NOT NULL, CHECK (proficiency_level BETWEEN 1 AND 5)` | 1=Novice, 2=Working, 3=Proficient, 4=Expert, 5=Principal |
| `years_experience` | `NUMERIC(4,1)` | `NOT NULL, DEFAULT 0, CHECK (years_experience >= 0 AND years_experience <= 60)` | |
| `is_primary` | `BOOLEAN` | `NOT NULL, DEFAULT false` | Drives default 3D skill cluster tint |
| `verification_status` | `ENUM('SELF_REPORTED','VERIFIED')` | `NOT NULL, DEFAULT 'SELF_REPORTED'` | |
| `verified_by_user_id` | `UUID` | `NULL, FK -> users.id ON DELETE SET NULL` | |
| `verified_at` | `TIMESTAMPTZ` | `NULL` | |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Constraints & Indexes**:
  - `UNIQUE (employee_id, skill_id)`
  - Partial unique index: `CREATE UNIQUE INDEX uq_employee_primary_skill ON employee_skills (employee_id) WHERE is_primary = true;` (guarantees at most 1 primary skill per employee!)
  - `INDEX (skill_id, proficiency_level DESC)` (fast candidate matching).

---

### 3.4 Projects, Demand & Resource Allocation

#### `projects`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `code` | `VARCHAR(32)` | `NOT NULL, UNIQUE` | e.g., `PRJ-ORION`, `PRJ-NEXUS` |
| `name` | `VARCHAR(160)` | `NOT NULL` | |
| `description` | `TEXT` | `NULL` | |
| `client_name` | `VARCHAR(120)` | `NULL` | Internal or external sponsor |
| `department_id` | `UUID` | `NOT NULL, FK -> departments.id ON DELETE RESTRICT` | Sponsoring/owning department |
| `project_manager_id` | `UUID` | `NULL, FK -> employees.id ON DELETE SET NULL` | Accountable PM |
| `status` | `ENUM('PLANNING','ACTIVE','ON_HOLD','COMPLETED','CANCELLED')` | `NOT NULL, DEFAULT 'PLANNING'` | |
| `priority` | `ENUM('LOW','MEDIUM','HIGH','CRITICAL')` | `NOT NULL, DEFAULT 'MEDIUM'` | Escalation & conflict weighting |
| `start_date` | `DATE` | `NOT NULL` | |
| `end_date` | `DATE` | `NOT NULL` | `CHECK (end_date >= start_date)` |
| `budget_hours` | `NUMERIC(10,2)` | `NULL, CHECK (budget_hours >= 0)` | Optional total planned effort |
| `version` | `INTEGER` | `NOT NULL, DEFAULT 1` | Optimistic locking |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Indexes**: `UNIQUE (code)`, `INDEX (status, priority)`, `INDEX (department_id)`, `INDEX (project_manager_id)`, `INDEX (start_date, end_date)`.

#### `project_requirements`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `project_id` | `UUID` | `NOT NULL, FK -> projects.id ON DELETE CASCADE` | |
| `skill_id` | `UUID` | `NOT NULL, FK -> skills.id ON DELETE RESTRICT` | Required capability |
| `role_label` | `VARCHAR(100)` | `NOT NULL` | e.g., `Senior WebGL Engineer` |
| `min_proficiency` | `SMALLINT` | `NOT NULL, CHECK (min_proficiency BETWEEN 1 AND 5)` | |
| `required_headcount` | `SMALLINT` | `NOT NULL, DEFAULT 1, CHECK (required_headcount >= 1)` | |
| `target_allocation_pct` | `SMALLINT` | `NOT NULL, CHECK (target_allocation_pct > 0 AND target_allocation_pct <= 100)` | Desired % per slot |
| `start_date` | `DATE` | `NOT NULL` | Must lie within parent project dates |
| `end_date` | `DATE` | `NOT NULL` | `CHECK (end_date >= start_date)` |
| `is_mandatory` | `BOOLEAN` | `NOT NULL, DEFAULT true` | Drives conflict severity |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Indexes**: `INDEX (project_id)`, `INDEX (skill_id, min_proficiency)`, `INDEX (start_date, end_date)`.

#### `employee_availability`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `employee_id` | `UUID` | `NOT NULL, FK -> employees.id ON DELETE CASCADE` | |
| `availability_type` | `ENUM('REGULAR_SCHEDULE','PTO_LEAVE','SICK_LEAVE','TRAINING','SABBATICAL','HOLIDAY')` | `NOT NULL` | |
| `start_date` | `DATE` | `NOT NULL` | |
| `end_date` | `DATE` | `NOT NULL` | `CHECK (end_date >= start_date)` |
| `available_hours_per_week` | `NUMERIC(5,2)` | `NOT NULL, CHECK (available_hours_per_week >= 0 AND available_hours_per_week <= 80)` | `0` for full PTO; e.g., `20` for half-time schedule |
| `notes` | `TEXT` | `NULL` | |
| `created_by_user_id` | `UUID` | `NULL, FK -> users.id ON DELETE SET NULL` | |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Indexes**: `INDEX (employee_id, start_date, end_date)`, `INDEX (availability_type)`.

#### `resource_allocations`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `employee_id` | `UUID` | `NOT NULL, FK -> employees.id ON DELETE RESTRICT` | |
| `project_id` | `UUID` | `NOT NULL, FK -> projects.id ON DELETE RESTRICT` | |
| `project_requirement_id` | `UUID` | `NULL, FK -> project_requirements.id ON DELETE SET NULL` | Links supply to specific demand slot |
| `staffing_request_id` | `UUID` | `NULL, UNIQUE, FK -> staffing_requests.id ON DELETE SET NULL` | Traceability to approved request |
| `role_on_project` | `VARCHAR(100)` | `NOT NULL` | |
| `allocation_pct` | `SMALLINT` | `NOT NULL, CHECK (allocation_pct > 0 AND allocation_pct <= 100)` | % of employee base capacity |
| `allocated_hours_per_week` | `NUMERIC(5,2)` | `NOT NULL, CHECK (allocated_hours_per_week > 0)` | Computed `(default_weekly_hours * allocation_pct / 100)` |
| `start_date` | `DATE` | `NOT NULL` | |
| `end_date` | `DATE` | `NOT NULL` | `CHECK (end_date >= start_date)` |
| `status` | `ENUM('PROPOSED','ACTIVE','COMPLETED','CANCELLED')` | `NOT NULL, DEFAULT 'ACTIVE'` | Only `ACTIVE` counts toward committed utilization |
| `notes` | `TEXT` | `NULL` | |
| `created_by_user_id` | `UUID` | `NOT NULL, FK -> users.id ON DELETE RESTRICT` | |
| `version` | `INTEGER` | `NOT NULL, DEFAULT 1` | Optimistic lock |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Indexes**:
  - `INDEX (employee_id, status, start_date, end_date)` (primary conflict & capacity query index)
  - `INDEX (project_id, status)`
  - `INDEX (project_requirement_id)`
- **Business Rules**: Overlapping `ACTIVE` allocations for the same employee on the *same* project are rejected (`409`) unless dates are disjoint; overlapping allocations across *different* projects are permitted up to configured ceilings and automatically evaluated for over-allocation conflicts.

#### `capacity_records` (Transactional Time-Bucketed Capacity Ledger)
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `employee_id` | `UUID` | `NOT NULL, FK -> employees.id ON DELETE CASCADE` | |
| `week_start_date` | `DATE` | `NOT NULL` | ISO Monday of the weekly bucket |
| `base_capacity_hours` | `NUMERIC(5,2)` | `NOT NULL, CHECK (base_capacity_hours >= 0)` | |
| `leave_hours` | `NUMERIC(5,2)` | `NOT NULL, DEFAULT 0, CHECK (leave_hours >= 0)` | |
| `net_available_hours` | `NUMERIC(5,2)` | `NOT NULL, CHECK (net_available_hours >= 0)` | `max(0, base - leave)` |
| `allocated_hours` | `NUMERIC(6,2)` | `NOT NULL, DEFAULT 0, CHECK (allocated_hours >= 0)` | Sum of `ACTIVE` allocations overlapping this week |
| `remaining_hours` | `NUMERIC(6,2)` | `NOT NULL` | `net_available_hours - allocated_hours` (negative if overloaded) |
| `utilization_pct` | `NUMERIC(6,2)` | `NOT NULL, DEFAULT 0, CHECK (utilization_pct >= 0)` | Drives 3D node rings & analytics directly |
| `status_band` | `ENUM('UNDERUTILIZED','OPTIMAL','HIGH','OVERALLOCATED')` | `NOT NULL` | Derived from org settings thresholds |
| `computed_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()` | |
- **Constraints & Indexes**:
  - `UNIQUE (employee_id, week_start_date)`
  - `INDEX (week_start_date, status_band)`
  - `INDEX (week_start_date, utilization_pct DESC)`
- **Business Rules**: Exclusively written by `CapacityCalculatorService` inside the same DB transaction as allocation/availability mutations—never directly edited by user API requests.

#### `resource_conflicts` (Supporting Conflict Ledger)
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `employee_id` | `UUID` | `NOT NULL, FK -> employees.id ON DELETE CASCADE` | |
| `conflict_type` | `ENUM('OVER_ALLOCATION','AVAILABILITY_CLASH','SKILL_GAP','DOUBLE_BOOKING')` | `NOT NULL` | |
| `severity` | `ENUM('LOW','MEDIUM','HIGH','CRITICAL')` | `NOT NULL` | |
| `status` | `ENUM('OPEN','ACKNOWLEDGED','RESOLVED')` | `NOT NULL, DEFAULT 'OPEN'` | |
| `conflict_start_date` | `DATE` | `NOT NULL` | |
| `conflict_end_date` | `DATE` | `NOT NULL` | `CHECK (conflict_end_date >= conflict_start_date)` |
| `peak_utilization_pct` | `NUMERIC(6,2)` | `NULL` | Peak load during overlap |
| `involved_allocation_ids` | `UUID[]` | `NOT NULL, DEFAULT '{}'` | Participating allocation rows |
| `description` | `TEXT` | `NOT NULL` | Human-readable diagnostic |
| `fingerprint` | `VARCHAR(128)` | `NOT NULL, UNIQUE` | Deterministic hash of `(employeeId, type, start, end, sortedAllocationIds)` to prevent duplicate conflict rows on recompute |
| `acknowledged_by_user_id` | `UUID` | `NULL, FK -> users.id ON DELETE SET NULL` | |
| `resolution_note` | `TEXT` | `NULL` | |
| `detected_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()` | |
| `resolved_at` | `TIMESTAMPTZ` | `NULL` | |
- **Indexes**: `UNIQUE (fingerprint)`, `INDEX (status, severity)`, `INDEX (employee_id, status)`.

---

### 3.5 Governance, Workflows, Notifications & Audit

#### `staffing_requests`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `request_code` | `VARCHAR(32)` | `NOT NULL, UNIQUE` | e.g., `REQ-2026-0018` |
| `project_id` | `UUID` | `NOT NULL, FK -> projects.id ON DELETE RESTRICT` | |
| `project_requirement_id` | `UUID` | `NULL, FK -> project_requirements.id ON DELETE SET NULL` | |
| `proposed_employee_id` | `UUID` | `NOT NULL, FK -> employees.id ON DELETE RESTRICT` | |
| `requested_by_user_id` | `UUID` | `NOT NULL, FK -> users.id ON DELETE RESTRICT` | |
| `role_on_project` | `VARCHAR(100)` | `NOT NULL` | |
| `requested_allocation_pct` | `SMALLINT` | `NOT NULL, CHECK (requested_allocation_pct > 0 AND requested_allocation_pct <= 100)` | |
| `start_date` | `DATE` | `NOT NULL` | |
| `end_date` | `DATE` | `NOT NULL` | `CHECK (end_date >= start_date)` |
| `justification` | `TEXT` | `NOT NULL` | |
| `status` | `ENUM('DRAFT','PENDING_APPROVAL','APPROVED','REJECTED','CANCELLED','EXPIRED')` | `NOT NULL, DEFAULT 'PENDING_APPROVAL'` | |
| `current_step` | `SMALLINT` | `NOT NULL, DEFAULT 1` | Multi-tier workflow pointer |
| `total_steps` | `SMALLINT` | `NOT NULL, DEFAULT 1` | |
| `projected_utilization_pct` | `NUMERIC(6,2)` | `NULL` | Snapshot at submission time |
| `sla_due_at` | `TIMESTAMPTZ` | `NULL` | Escalation/SLA metric |
| `version` | `INTEGER` | `NOT NULL, DEFAULT 1` | Optimistic lock |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Indexes**: `UNIQUE (request_code)`, `INDEX (status, created_at DESC)`, `INDEX (proposed_employee_id, status)`, `INDEX (project_id)`.

#### `approval_records`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `staffing_request_id` | `UUID` | `NOT NULL, FK -> staffing_requests.id ON DELETE CASCADE` | |
| `step_order` | `SMALLINT` | `NOT NULL, CHECK (step_order >= 1)` | 1 = Dept Manager, 2 = Resource Mgr/Exec |
| `required_role_code` | `VARCHAR(50)` | `NOT NULL` | Role required for this step |
| `assigned_approver_user_id` | `UUID` | `NULL, FK -> users.id ON DELETE SET NULL` | Designated approver |
| `decided_by_user_id` | `UUID` | `NULL, FK -> users.id ON DELETE SET NULL` | Actual actor (must differ from requester) |
| `decision` | `ENUM('PENDING','APPROVED','REJECTED','ESCALATED','SKIPPED')` | `NOT NULL, DEFAULT 'PENDING'` | |
| `comment` | `TEXT` | `NULL` | Required when `decision = 'REJECTED'` |
| `decided_at` | `TIMESTAMPTZ` | `NULL` | |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()` | |
- **Constraints & Indexes**:
  - `UNIQUE (staffing_request_id, step_order)`
  - `INDEX (assigned_approver_user_id, decision)`
  - `INDEX (staffing_request_id, decision)`

#### `notifications`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `recipient_user_id` | `UUID` | `NOT NULL, FK -> users.id ON DELETE CASCADE` | |
| `type` | `ENUM('APPROVAL_REQUIRED','REQUEST_APPROVED','REQUEST_REJECTED','CONFLICT_DETECTED','CONFLICT_RESOLVED','ALLOCATION_CHANGED','SYSTEM_ALERT')` | `NOT NULL` | |
| `severity` | `ENUM('INFO','SUCCESS','WARNING','CRITICAL')` | `NOT NULL, DEFAULT 'INFO'` | |
| `title` | `VARCHAR(160)` | `NOT NULL` | |
| `message` | `TEXT` | `NOT NULL` | |
| `entity_type` | `VARCHAR(50)` | `NULL` | e.g., `STAFFING_REQUEST`, `CONFLICT`, `ALLOCATION` |
| `entity_id` | `UUID` | `NULL` | Deep-link target |
| `action_url` | `VARCHAR(255)` | `NULL` | Frontend route e.g., `/approvals?id=...` |
| `read_at` | `TIMESTAMPTZ` | `NULL` | `NULL` = unread |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()` | |
- **Indexes**: `INDEX (recipient_user_id, read_at, created_at DESC)`, `INDEX (created_at DESC)`.

#### `audit_logs` (Immutable Append-Only)
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `actor_user_id` | `UUID` | `NULL, FK -> users.id ON DELETE SET NULL` | `NULL` only for automated system jobs |
| `actor_email` | `VARCHAR(255)` | `NULL` | Denormalized snapshot so actor remains readable forever |
| `actor_role` | `VARCHAR(50)` | `NULL` | Role at time of action |
| `action` | `VARCHAR(80)` | `NOT NULL` | e.g., `ALLOCATION_CREATED`, `APPROVAL_REJECTED`, `AUTH_LOGIN_FAILED` |
| `entity_type` | `VARCHAR(64)` | `NOT NULL` | e.g., `RESOURCE_ALLOCATION`, `EMPLOYEE`, `USER` |
| `entity_id` | `UUID` | `NULL` | Target entity UUID |
| `before_state` | `JSONB` | `NULL` | Redacted pre-mutation snapshot |
| `after_state` | `JSONB` | `NULL` | Redacted post-mutation snapshot |
| `metadata` | `JSONB` | `NOT NULL, DEFAULT '{}'` | Contextual info (e.g., override reason, conflict delta) |
| `ip_address` | `VARCHAR(64)` | `NULL` | |
| `user_agent` | `TEXT` | `NULL` | |
| `request_id` | `VARCHAR(64)` | `NOT NULL` | Distributed correlation ID |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT now()` | |
- **Indexes**: `INDEX (created_at DESC)`, `INDEX (entity_type, entity_id, created_at DESC)`, `INDEX (actor_user_id, created_at DESC)`, `INDEX (action)`, `INDEX (request_id)`.

#### `organization_settings` (Supporting Configuration Table)
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `SMALLINT` | `PK, CHECK (id = 1)` | Singleton config row |
| `org_name` | `VARCHAR(160)` | `NOT NULL, DEFAULT 'Staffora Enterprise'` | |
| `underutilized_max_pct` | `SMALLINT` | `NOT NULL, DEFAULT 60` | `< 60%` |
| `optimal_max_pct` | `SMALLINT` | `NOT NULL, DEFAULT 85` | `60–85%` |
| `high_max_pct` | `SMALLINT` | `NOT NULL, DEFAULT 100` | `86–100%` |
| `hard_ceiling_pct` | `SMALLINT` | `NOT NULL, DEFAULT 120` | Above requires executive override |
| `approval_sla_hours` | `SMALLINT` | `NOT NULL, DEFAULT 48` | Default approval turnaround target |
| `updated_by_user_id` | `UUID` | `NULL, FK -> users.id ON DELETE SET NULL` | |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
- **Check Invariant**: `CHECK (underutilized_max_pct < optimal_max_pct AND optimal_max_pct < high_max_pct AND high_max_pct <= hard_ceiling_pct)`.
