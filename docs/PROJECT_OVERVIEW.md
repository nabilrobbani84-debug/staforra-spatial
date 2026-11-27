# STAFFORA SPATIAL — Project Overview & Functional Requirements

> **Document Status**: Phase 0 Baseline  
> **Target Project Root**: `C:\Users\ASUS\.gemini\antigravity\scratch\staffora-spatial`  
> **Repository State**: Greenfield (verified during Phase 0 Audit)

---

## 1. Executive Summary & Product Vision

**STAFFORA SPATIAL** is an enterprise-grade **3D Workforce Intelligence Platform** that unifies organizational modeling, capability/skill intelligence, live workload and capacity tracking, project resource allocation, proactive conflict detection, multi-step staffing approvals, executive analytics, and grounded AI workforce recommendations inside a cohesive, real-time web application.

Unlike decorative 3D landing sites or fragmented spreadsheet trackers, STAFFORA SPATIAL maintains **one canonical transactional database** feeding:
1. The **3D Workforce Universe** (interactive spatial visualization of departments, employees, skills, workload rings, allocation links, and conflict alerts).
2. **2D Enterprise Operational Views** (directories, matrices, Gantt/timeline planners, approval queues, analytics dashboards, and a full-parity 2D spatial fallback).
3. **Real-Time Collaborative Workflows** (live allocation updates, conflict flags, approval notifications, and immutable audit trails).

---

## 2. Canonical Enterprise User Roles

Every functional module enforces strict Role-Based Access Control (RBAC) combined with organizational scope boundaries (ABAC):

| Role Code | Display Name | Organizational Scope | Primary Responsibilities |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | System Administrator | Global | Full system governance, role/permission config, user provisioning, audit access, security settings. |
| `EXECUTIVE` | Executive / VP | Global (Read + Strategic Approve) | Cross-org workforce visibility, capacity analytics, high-impact staffing escalation approvals, AI executive insights. |
| `RESOURCE_MANAGER` | Resource / Workforce Manager | Global or Assigned Business Units | Cross-project staffing, conflict resolution, skill-gap planning, allocation creation/rebalancing, approval orchestration. |
| `DEPT_MANAGER` | Department Manager | Own Department + Child Sub-departments | Managing department employees, validating skills/availability, approving outbound staffing requests for their reports. |
| `PROJECT_MANAGER` | Project Manager | Assigned/Owned Projects | Defining project skill requirements, submitting staffing requests, monitoring project staffing readiness and conflicts. |
| `EMPLOYEE` | Employee / Contributor | Self + Public Org Directory | Maintaining own skill profile/certifications, viewing personal schedule/allocations/capacity, submitting availability updates. |
| `AUDITOR` | Compliance Auditor | Global (Strict Read-Only) | Inspecting immutable audit logs, approval histories, and access events without mutation capability. |

---

## 3. Platform Entry Experiences (Supporting Foundations)

Before entering the 12 core operational modules, the platform provides:
- **Public Landing Experience (`/`)**: Cinematic 3D interactive workforce hero (lazy-loaded with 2D/reduced-motion fallback), animated product walkthroughs, enterprise use cases, pricing-ready tiers, responsive navigation, and Login / Registration / Demo access entry points.
- **Authentication & Session Portal (`/auth/*`)**: Login, Logout, Refresh Session management, Password Recovery flow, Role-based route guards, and session-expiry recovery.

---

## 4. Detailed Functional Requirements (12 Core Modules)

### Module 1: Workforce Universe (3D Spatial Command Center)
- **User Roles**: All authenticated roles (filtered by RBAC data boundaries; `EMPLOYEE` sees public org graph without sensitive capacity/cost metrics of non-reports; managers/execs see full operational telemetry).
- **User Journeys**:
  1. Open `/universe` and observe the organization mapped into spatial department clusters, employee nodes, project constellations, and workload indicators.
  2. Switch visual encoding lens (`Department`, `Skill Domain`, `Utilization / Workload`, `Conflict Heat`, `Availability`).
  3. Orbit, pan, zoom, search by employee/skill/project, and smoothly transition the camera to focus on a target node.
  4. Hover for quick telemetry tooltip; click an employee or department to open the synchronized inspector drawer with live allocations, skills, capacity, and quick actions (e.g., "Allocate to Project", "Inspect Conflicts").
  5. Apply synchronized filters (Department, Skill + Min Proficiency, Utilization threshold, Conflict-only) and toggle seamlessly between 3D View and 2D Spatial/List Fallback.
- **Business Rules**:
  - 3D scene MUST read exclusively from the same canonical API dataset (`GET /api/v1/spatial/universe`) as 2D modules—never mocked or out-of-sync local fixtures.
  - Real-time WebSocket updates (`allocation.changed`, `conflict.detected`) dynamically update node visuals without resetting the user's camera unless explicitly requested.
  - Devices lacking WebGL or falling below frame-rate thresholds automatically switch to the full-parity 2D Spatial view with an explicit banner.
- **Required Data**: Department hierarchy & centroids, employee summaries, primary/top skills, current-window utilization %, remaining hours, active conflict severity, active project links.
- **API Requirements**: `GET /api/v1/spatial/universe`, `GET /api/v1/spatial/focus/:entityType/:id`, WebSocket `/ws/workforce` event stream.
- **UI Requirements**: Full-bleed WebGL canvas, floating glass HUD (lens switcher, search-to-focus combobox, filter drawer, legend, quality/FPS/reduced-motion toggle, camera preset toolbar), right-side Entity Inspector Drawer, mobile compact sheet + 2D list switch.
- **Error Scenarios**: WebGL unavailable/context lost (graceful fallback to 2D view + retry button); API snapshot failure (non-blocking error overlay with retry); searched node filtered out by active filters (prompt user to clear filters and focus).

---

### Module 2: Employee Intelligence (Directory & 360° Profile)
- **User Roles**: `SUPER_ADMIN`, `EXECUTIVE`, `RESOURCE_MANAGER`, `DEPT_MANAGER` (full view within scope), `PROJECT_MANAGER` (read staffing-relevant fields), `EMPLOYEE` (self edit of allowed bio/skill fields; read public directory).
- **User Journeys**:
  1. Browse/search/filter the Employee Directory by department, role title, location/timezone, employment type, skill, availability %, or conflict status.
  2. Open an Employee 360° Profile (`/employees/:id`) showing identity, reporting line, verified skill radar/list, weekly capacity chart, active & upcoming project allocations, conflicts, and "Locate in 3D Universe" deep link.
  3. Create, update, transfer department, or offboard/deactivate an employee record (authorized roles only).
- **Business Rules**:
  - `employeeCode` and `workEmail` must be globally unique.
  - Deactivating/offboarding an employee with active future allocations is blocked or triggers a mandatory reallocation/cancellation workflow.
  - Reporting hierarchy (`managerEmployeeId`) must prevent circular reporting chains (DAG validation).
  - Sensitive attributes (cost rate, billable rate, employment contract details) are redacted at API serialization time for unauthorized roles.
- **Required Data**: `employees`, linked `users`, `departments`, `employee_skills`, `employee_availability`, `resource_allocations`, `capacity_records`, `resource_conflicts`.
- **API Requirements**: `GET /api/v1/employees`, `POST /api/v1/employees`, `GET /api/v1/employees/:id`, `PATCH /api/v1/employees/:id`, `DELETE /api/v1/employees/:id` (soft deactivate), `GET /api/v1/employees/:id/timeline`.
- **UI Requirements**: Searchable/sortable enterprise data table + card toggle, saved filter chips, slide-over create/edit form with Zod validation, tabbed 360° Profile view, deep-link button to 3D Universe focus.
- **Error Scenarios**: Duplicate email/employee code (`409 Conflict`); circular manager assignment (`422 Unprocessable Entity`); attempting to deactivate employee with active allocations (`409` with blocking allocation list); unauthorized access to private fields (`403` or field redaction).

---

### Module 3: Department Management
- **User Roles**: `SUPER_ADMIN`, `EXECUTIVE` (read/approve structure), `RESOURCE_MANAGER` (read), `DEPT_MANAGER` (manage own department metadata & view sub-departments).
- **User Journeys**:
  1. View organizational hierarchy as an interactive tree and department health cards (headcount, average utilization, bench capacity, skill coverage, open conflicts).
  2. Create or edit departments, assign department head (`managerEmployeeId`), set color/spatial sector metadata, and re-parent sub-departments.
  3. Drill into a department detail view or jump directly to its spatial sector in the 3D Universe.
- **Business Rules**:
  - Department `code` must be unique; hierarchy must remain acyclic (no department can be its own ancestor).
  - Deleting/archiving a department is blocked if active employees or active projects remain assigned to it without reassignment.
  - Department capacity KPIs are strictly aggregated from live `capacity_records` of active employees in the department subtree.
- **Required Data**: `departments`, aggregated counts from `employees`, `capacity_records`, `projects`, `resource_conflicts`.
- **API Requirements**: `GET /api/v1/departments`, `GET /api/v1/departments/tree`, `POST /api/v1/departments`, `GET /api/v1/departments/:id`, `PATCH /api/v1/departments/:id`, `DELETE /api/v1/departments/:id`.
- **UI Requirements**: Split org-tree navigator + department telemetry panel, department KPI summary strip, modal/drawer form for hierarchy editing, "Focus Sector in 3D" action.
- **Error Scenarios**: Cyclic parent assignment (`422`); non-empty department deletion (`409`); duplicate department code (`409`).

---

### Module 4: Skill Mapping & Capability Intelligence
- **User Roles**: `SUPER_ADMIN` & `RESOURCE_MANAGER` (manage canonical skill taxonomy), `DEPT_MANAGER` (verify employee skill proficiencies), `PROJECT_MANAGER` (query skill supply/gaps), `EMPLOYEE` (self-assess & propose skills).
- **User Journeys**:
  1. Explore the enterprise Skill Taxonomy (categories, tags, demand vs. supply counts).
  2. View the Skill Matrix heatmap across departments/employees showing proficiency levels (`1` Novice to `5` Principal/Authority) and verification status.
  3. Add or update employee skills; Department Managers verify self-assessed skills.
  4. Run Skill Gap Analysis comparing active `project_requirements` against available workforce supply.
- **Business Rules**:
  - Skill names are normalized and unique per category (case-insensitive uniqueness prevents duplicates like `React` vs `react`).
  - Proficiency level must be an integer `1..5`; each employee can designate at most one `isPrimary` skill (used for default 3D skill-domain coloring).
  - Self-reported skills default to `verificationStatus = SELF_REPORTED` until endorsed by a `DEPT_MANAGER` or `RESOURCE_MANAGER` (`VERIFIED`).
- **Required Data**: `skills`, `employee_skills`, `project_requirements`, `capacity_records` (for *available* skill supply vs *total* supply).
- **API Requirements**: `GET/POST/PATCH/DELETE /api/v1/skills`, `GET/POST/PATCH/DELETE /api/v1/employees/:id/skills`, `POST /api/v1/employees/:id/skills/:skillId/verify`, `GET /api/v1/skills/matrix`, `GET /api/v1/skills/gap-analysis`.
- **UI Requirements**: Taxonomy manager, filterable Skill Heatmap Matrix, Supply-vs-Demand Gap bar/radar charts, Employee Skill endorsement workflow badges.
- **Error Scenarios**: Duplicate canonical skill (`409`); deleting a skill referenced by active project requirements (`409` unless archived); employee attempting to self-verify (`403`).

---

### Module 5: Capacity Intelligence & Availability Management
- **User Roles**: `EXECUTIVE`, `RESOURCE_MANAGER`, `DEPT_MANAGER` (department scope), `PROJECT_MANAGER` (read availability for staffing), `EMPLOYEE` (view own capacity, submit time-off/availability blocks).
- **User Journeys**:
  1. Monitor enterprise and department capacity across weekly/monthly horizons (Base Capacity vs. Leave/PTO vs. Allocated Hours vs. Remaining Bench Capacity).
  2. Inspect utilization distribution bands: `UNDERUTILIZED (<60%)`, `OPTIMAL (60–85%)`, `HIGH (86–100%)`, `OVERALLOCATED (>100%)`.
  3. Record employee availability adjustments (part-time schedules, PTO/leave, training blocks, effective date windows).
  4. Drill down from high-level capacity heatmaps to individual weekly timelines and trigger rebalancing actions.
- **Business Rules**:
  - Default full-time weekly base capacity is configurable per employee (default `40.0` hrs/week).
  - `netAvailableHours = max(0, baseCapacityHours - leaveHours)`.
  - `utilizationPct = netAvailableHours > 0 ? (allocatedHours / netAvailableHours) * 100 : (allocatedHours > 0 ? 999 : 0)`.
  - Any modification to `employee_availability` or `resource_allocations` atomically recalculates affected `capacity_records` time buckets and re-runs Conflict Detection in the same transaction.
- **Required Data**: `employee_availability`, `resource_allocations`, `capacity_records`, `employees`, `departments`.
- **API Requirements**: `GET /api/v1/capacity/overview`, `GET /api/v1/capacity/heatmap`, `GET /api/v1/capacity/employees/:id`, `GET/POST/PATCH/DELETE /api/v1/employees/:id/availability`, `POST /api/v1/capacity/recalculate` (admin maintenance).
- **UI Requirements**: Time-horizon selector (4W / 12W / 6M), utilization band KPI cards, interactive employee-by-week capacity heatmap with click-to-inspect popovers, availability block modal.
- **Error Scenarios**: Overlapping conflicting availability schedule types (`422`); invalid date window `endDate < startDate` (`400`); leave block overlapping active allocation triggers automatic `AVAILABILITY_CLASH` conflict notification rather than silently dropping allocation.

---

### Module 6: Project Management & Demand Requirements
- **User Roles**: `SUPER_ADMIN`, `EXECUTIVE`, `RESOURCE_MANAGER`, `PROJECT_MANAGER` (full management of assigned projects), `DEPT_MANAGER` (read projects involving their staff).
- **User Journeys**:
  1. Create and manage enterprise projects with metadata (code, client/sponsor, priority, timeline, budget hours, owning department, project manager, status).
  2. Define structured **Project Requirements** (needed skill, minimum proficiency, target allocation %, headcount, start/end dates, criticality).
  3. Track real-time **Staffing Readiness Score** (% of required skill-hours fulfilled by active/approved allocations) and launch directly into Smart Candidate Matching or Staffing Requests.
- **Business Rules**:
  - Project `code` must be unique; `endDate >= startDate`.
  - Project status transitions follow a controlled lifecycle: `PLANNING -> ACTIVE -> ON_HOLD -> COMPLETED | CANCELLED`.
  - Moving a project to `COMPLETED` or `CANCELLED` must prompt/automatically close active future allocations past the termination date and recalculate affected capacities.
  - Requirement `fulfilledCount` / `fulfilledHours` are computed strictly from linked `ACTIVE` allocations (never manually spoofed).
- **Required Data**: `projects`, `project_requirements`, `resource_allocations`, `staffing_requests`, `skills`, `departments`.
- **API Requirements**: `GET/POST/GET:id/PATCH:id/DELETE:id /api/v1/projects`, `GET/POST/PATCH/DELETE /api/v1/projects/:id/requirements`, `GET /api/v1/projects/:id/readiness`, `GET /api/v1/projects/:id/candidate-matches`.
- **UI Requirements**: Portfolio cards/table with staffing readiness progress bars, Project Detail workspace (Overview, Requirements Builder, Allocated Team, Pending Requests, Risk/Conflicts), quick "Find Best Candidates" button per requirement.
- **Error Scenarios**: Requirement dates falling outside parent project dates (`422`); invalid lifecycle transition (`409`); archiving project with unclosed active allocations without confirmation flag (`409`).

---

### Module 7: Resource Allocation Engine
- **User Roles**: `SUPER_ADMIN`, `RESOURCE_MANAGER` (direct allocate or propose), `DEPT_MANAGER` (allocate own department staff), `PROJECT_MANAGER` (create `PROPOSED` allocations via Staffing Request; cannot unilaterally force-book staff outside their authority).
- **User Journeys**:
  1. Open the interactive Resource Allocation Planner (timeline/matrix view or from a Project Requirement).
  2. Run a **What-If Dry-Run Simulation** before committing an allocation to preview updated employee utilization, skill match score, and any newly triggered conflicts.
  3. Create, resize (adjust date range or % load), split, swap, or release allocations.
  4. Observe immediate synchronized updates across Capacity Dashboard, Analytics, and the 3D Workforce Universe.
- **Business Rules**:
  - Allocation percentage (`allocationPct`) must be `> 0` and `<= 100` per single project assignment (multiple concurrent assignments can sum above 100%, which triggers conflict detection).
  - Hard ceiling policy (configurable in Settings, default `120%` total utilization): bookings exceeding hard ceiling require `EXECUTIVE` or `RESOURCE_MANAGER` override justification or route automatically into the Approval Center.
  - Optimistic concurrency control (`version` field) prevents two managers from silently overwriting each other's allocation edits (`409 Conflict` with fresh state).
  - Every allocation write runs inside a PostgreSQL transaction that updates `capacity_records`, evaluates `resource_conflicts`, writes an `audit_logs` row, and emits a domain event for WebSocket broadcast.
- **Required Data**: `resource_allocations`, `employees`, `projects`, `project_requirements`, `capacity_records`, `resource_conflicts`.
- **API Requirements**: `GET /api/v1/allocations`, `POST /api/v1/allocations/simulate`, `POST /api/v1/allocations`, `PATCH /api/v1/allocations/:id`, `DELETE /api/v1/allocations/:id`, `POST /api/v1/allocations/:id/release`.
- **UI Requirements**: Interactive timeline allocation board, drag/edit allocation drawer with live What-If impact preview panel (before/after capacity bar + conflict warning badges), quick candidate matcher drawer.
- **Error Scenarios**: Optimistic lock mismatch (`409`); inactive employee or closed project (`422`); hard-ceiling breach without override permission (`403` prompting Staffing Request submission); idempotency key replay returns original result safely.

---

### Module 8: Conflict Detection & Resolution Center
- **User Roles**: `SUPER_ADMIN`, `EXECUTIVE`, `RESOURCE_MANAGER`, `DEPT_MANAGER` (scoped to department staff), `PROJECT_MANAGER` (scoped to their projects).
- **User Journeys**:
  1. Receive real-time alerts and inspect the Conflict Management Console categorized by type (`OVER_ALLOCATION`, `AVAILABILITY_CLASH`, `SKILL_GAP`, `DOUBLE_BOOKING`) and severity (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`).
  2. Click a conflict to inspect exact overlapping date windows, involved projects/allocations, peak utilization %, and impacted spatial nodes (with "View in 3D" highlight).
  3. Execute guided resolutions: reduce allocation %, shift timeline dates, swap in a qualified available candidate (powered by deterministic matcher / AI assistant), or acknowledge with documented justification.
- **Business Rules**:
  - Conflicts are computed deterministically from canonical schedules (`resource_allocations` + `employee_availability` + `project_requirements` + `employee_skills`) on every relevant write—never manually fabricated.
  - Severity rules:
    - `CRITICAL`: Utilization `> 125%`, or allocation during approved full-day leave (`AVAILABILITY_CLASH` with `netAvailableHours = 0`), or `> 100%` overlap lasting `>= 2` weeks.
    - `HIGH`: Utilization `101–125%` or missing mandatory project requirement skill.
    - `MEDIUM`: Employee proficiency below requirement `minProficiency`.
    - `LOW`: Borderline saturation (`95–100%`) or unverified skill match.
  - Conflicts automatically transition to `RESOLVED` (with `resolvedAt` timestamp) as soon as underlying allocation/availability edits eliminate the clash.
- **Required Data**: `resource_conflicts`, linked `resource_allocations`, `employee_availability`, `employees`, `projects`.
- **API Requirements**: `GET /api/v1/conflicts`, `GET /api/v1/conflicts/summary`, `GET /api/v1/conflicts/:id`, `POST /api/v1/conflicts/:id/acknowledge`, `POST /api/v1/conflicts/:id/resolve`, `GET /api/v1/conflicts/:id/suggestions`.
- **UI Requirements**: Severity filter tabs, conflict detail split view with overlapping timeline bar visualization, one-click suggested candidate swap preview, 3D conflict beacon synchronization.
- **Error Scenarios**: Attempting to mark a conflict `RESOLVED` when underlying overlap still exists (`422` unless using `acknowledge` with override justification); stale conflict resolution race (`409`).

---

### Module 9: Approval Center (Staffing Governance Workflows)
- **User Roles**: `PROJECT_MANAGER` / `RESOURCE_MANAGER` (create staffing requests), `DEPT_MANAGER` (Tier-1 approver for their reports), `RESOURCE_MANAGER` / `EXECUTIVE` (Tier-2 approver for cross-dept or over-allocation escalations), `AUDITOR` (read-only).
- **User Journeys**:
  1. Submit a **Staffing Request** targeting a project requirement and proposed employee (or open slot) with percentage, dates, and business justification.
  2. Approvers view their **Pending Approvals Queue** enriched with live impact analysis (current vs. projected utilization, conflict check, skill fit score, SLA countdown).
  3. Approve, Reject (mandatory reason), or Escalate to next approval tier.
  4. On final approval, the system atomically materializes an `ACTIVE` `resource_allocation`, updates `capacity_records`, resolves/flags conflicts, notifies the requester & employee, and logs the immutable approval chain.
- **Business Rules**:
  - Self-approval is strictly prohibited (`approverUserId !== requesterUserId` unless explicit `SUPER_ADMIN` emergency policy is enabled and flagged in audit logs).
  - Multi-step routing policy:
    - Standard cross-department request -> Step 1: Employee's `DEPT_MANAGER`.
    - Request causing projected utilization `> 100%` or involving `CRITICAL` priority project -> Step 1: `DEPT_MANAGER`, Step 2: `RESOURCE_MANAGER` or `EXECUTIVE`.
  - Final approval re-validates live availability and conflict rules at decision time to prevent stale-approval race conditions.
  - Rejections require a non-empty `comment` (`min 10 chars`).
- **Required Data**: `staffing_requests`, `approval_records`, `projects`, `project_requirements`, `employees`, live capacity preview.
- **API Requirements**: `GET/POST /api/v1/staffing-requests`, `GET /api/v1/staffing-requests/:id`, `POST /api/v1/staffing-requests/:id/cancel`, `GET /api/v1/approvals/pending`, `POST /api/v1/approvals/:id/decide`.
- **UI Requirements**: Dual-tab Approval Center ("My Action Queue" / "Submitted Requests" / "Decision History"), inline impact simulation card inside each approval item, step-progress timeline, mandatory rejection reason dialog.
- **Error Scenarios**: Self-approval attempt (`403`); deciding an already-decided or cancelled request (`409`); approval invalidation because employee was booked elsewhere in the interim (`409` with live conflict warning requiring explicit escalation or rejection).

---

### Module 10: AI Workforce Assistant
- **User Roles**: `SUPER_ADMIN`, `EXECUTIVE`, `RESOURCE_MANAGER`, `DEPT_MANAGER`, `PROJECT_MANAGER` (all queries strictly scoped by the calling user's RBAC permissions).
- **User Journeys**:
  1. Ask natural-language operational questions in the docked Assistant Drawer or dedicated Intelligence View (e.g., *"Who has Python >= 4 and at least 50% capacity next month?"*, *"Explain why Platform Engineering is overloaded in Q2"*, *"Suggest replacements to resolve Conflict #42"*).
  2. Receive grounded answers containing structured citations (clickable links to Employee Profiles, Projects, Conflicts, and "Highlight in 3D Universe" actions).
  3. Trigger actionable AI drafts (e.g., "Draft Staffing Request for top candidate") that pre-fill validated UI forms for human review—never silently mutating enterprise data.
- **Business Rules**:
  - **Zero Hallucinated Metrics**: The AI assistant NEVER fabricates employee names, utilization numbers, or conflicts; it queries strictly through typed server-side domain tools that enforce the caller's RBAC scope.
  - **Human-in-the-Loop**: AI cannot directly write allocations, approve requests, or modify employees; it may only propose structured action payloads that the user confirms through normal validated endpoints.
  - **Deterministic Fallback**: If no external LLM provider key is configured or the provider times out, the backend executes a deterministic structured intelligence engine (scoring candidates by skill match + proficiency + remaining capacity + conflict delta) and transparently labels the response mode (`LLM_GROUNDED` vs `DETERMINISTIC_ENGINE`).
- **Required Data**: Read-only access via scoped domain services (Employees, Skills, Capacity, Projects, Conflicts, Analytics) + `ai_interaction_logs`.
- **API Requirements**: `POST /api/v1/ai/query` (JSON or SSE stream), `POST /api/v1/ai/recommend-candidates`, `POST /api/v1/ai/suggest-conflict-resolution`, `GET /api/v1/ai/history`.
- **UI Requirements**: Slide-over AI Command Drawer accessible across app views, structured response cards (Candidate Match Cards with match % breakdown, Conflict Resolution Cards, 3D Focus triggers), clear grounding badges, prompt templates.
- **Error Scenarios**: External LLM timeout/rate-limit (graceful fallback to deterministic matcher with clear notice); prompt attempting unauthorized data access (RBAC filter prevents retrieval and explains scope limitation); malformed/empty query (`400`).

---

### Module 11: Enterprise Analytics & Executive Intelligence
- **User Roles**: `SUPER_ADMIN`, `EXECUTIVE`, `RESOURCE_MANAGER`, `DEPT_MANAGER` (scoped to their department subtree).
- **User Journeys**:
  1. Open the Analytics Suite (`/analytics`) and Overview Dashboard (`/dashboard`) to review live organizational health: overall utilization %, bench capacity hours, staffing readiness rate, active conflict count, approval cycle SLA, and skill scarcity index.
  2. Filter analytics across date ranges, departments, project priorities, and skill categories.
  3. Export filtered analytical snapshots as CSV/JSON reports.
- **Business Rules**:
  - Every chart, KPI card, and trend line MUST be computed from live PostgreSQL records (`capacity_records`, `resource_allocations`, `projects`, `project_requirements`, `resource_conflicts`, `approval_records`)—hardcoded metrics are strictly prohibited.
  - Department Managers only receive metrics aggregated over their authorized department subtree.
  - Division-by-zero and empty-dataset states must render clean `0%` / "No data for selected range" UI states rather than `NaN` or broken charts.
- **Required Data**: Aggregated queries across `capacity_records`, `employees`, `departments`, `skills`, `employee_skills`, `projects`, `project_requirements`, `resource_conflicts`, `approval_records`.
- **API Requirements**: `GET /api/v1/analytics/overview`, `GET /api/v1/analytics/utilization-trend`, `GET /api/v1/analytics/department-health`, `GET /api/v1/analytics/skill-demand-supply`, `GET /api/v1/analytics/approval-sla`, `GET /api/v1/analytics/export`.
- **UI Requirements**: Responsive KPI cards with period-over-period delta, interactive SVG/Canvas charts (utilization area/line trend, department stacked capacity bars, skill gap radar/bar, conflict severity donut), CSV export action.
- **Error Scenarios**: Invalid date range (`400`); heavy date range > 24 months clamped/rejected (`400`); partial widget load failure isolated per query card with individual retry button.

---

### Module 12: Notifications, Audit Logs & System Settings
- **User Roles**:
  - Notifications: All authenticated users (own notifications only).
  - Audit Logs: `SUPER_ADMIN`, `AUDITOR`, `EXECUTIVE` (read-only global), `DEPT_MANAGER` (scoped to own department entities if enabled).
  - Settings: `SUPER_ADMIN` (org policy settings: capacity thresholds, approval routing rules, SLA hours); All users (personal UI preferences: reduced motion, 3D quality tier, notification channels).
- **User Journeys**:
  1. Receive real-time bell notifications for staffing requests, approval decisions, over-allocation conflicts, and allocation changes; mark single/all as read and deep-link to the target entity.
  2. Auditors and Admins filter immutable Audit Logs by actor, action type, entity type, entity ID, date range, and correlation ID, inspecting structured before/after JSON diffs.
  3. Admins configure enterprise capacity thresholds (`optimalMaxPct`, `warningThresholdPct`, `hardCeilingPct`), approval escalation rules, and view active user sessions.
- **Business Rules**:
  - `audit_logs` is strictly **append-only**: no `UPDATE` or `DELETE` API endpoints exist, and database roles in production revoke `UPDATE`/`DELETE` privileges on `audit_logs`.
  - Sensitive fields (`passwordHash`, `refreshTokenHash`, API secrets) are stripped before any audit snapshot is persisted.
  - Notification unread counts stay synchronized across tabs via WebSocket events.
- **Required Data**: `notifications`, `audit_logs`, `system_settings` / user preferences.
- **API Requirements**: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`, `GET /api/v1/audit-logs`, `GET /api/v1/audit-logs/:id`, `GET/PATCH /api/v1/settings/organization`, `GET/PATCH /api/v1/settings/preferences`.
- **UI Requirements**: Header notification popover + dedicated Notification Center, Audit Log explorer with expandable side-by-side JSON diff viewer, Settings tabbed workspace.
- **Error Scenarios**: Non-auditor accessing `/audit-logs` (`403`); marking another user's notification read (`404`/`403`); invalid threshold invariant e.g. `optimalMaxPct >= hardCeilingPct` (`422`).
