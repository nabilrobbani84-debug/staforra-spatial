# STAFFORA SPATIAL — 3D Workforce Intelligence & Resource Allocation Platform

Full-stack Enterprise HR Tech & Spatial Workforce Intelligence platform built with **React 19, TypeScript, Tailwind CSS v4, Three.js / React Three Fiber / Drei, GSAP, Motion, Express, Prisma ORM, PostgreSQL 17, and Socket.IO**.

## Quick Start (Local Development)

### Prerequisites
- Node.js 22+
- `pnpm` 10+
- PostgreSQL 17 running locally on port `5432` (or via Docker Compose)

### 1. Configure Environment
Copy `apps/api/.env.example` to `apps/api/.env` and verify `DATABASE_URL` points to your PostgreSQL database (`staffora_spatial`).

> Optional AI LLM Configuration: Set `GEMINI_API_KEY` or `OPENAI_API_KEY` in `apps/api/.env` to enable LLM-synthesized responses grounded on live PostgreSQL queries. When omitted, the AI Workforce Assistant operates transparently in **Live PostgreSQL Analytics Engine** mode with zero fabricated data.

### 2. Install, Migrate & Seed
```bash
pnpm install
pnpm --filter @staffora/api exec prisma generate
pnpm db:migrate
pnpm db:seed
```

### 3. Run Full-Stack Dev Servers
```bash
pnpm dev
```
- **Frontend**: http://localhost:5173 (or http://localhost:5174 if 5173 is busy)
- **Backend API**: http://localhost:4010
- **OpenAPI / Swagger Docs**: http://localhost:4010/api/docs

### 4. Seeded Role-Based Accounts (Password: `Staffora2026!`)
| Role | Email | Capabilities |
| :--- | :--- | :--- |
| Super Admin | `admin@staffora.io` | Full platform, RBAC user & policy management |
| HR Admin | `hr@staffora.io` | Employee, department, skill & leave management |
| Resource Manager | `resource@staffora.io` | Capacity, allocations, conflict resolution & approvals |
| Project Manager | `pm@staffora.io` | Projects, requirements & staffing requests |
| Department Manager | `dept@staffora.io` | Department capacity, skill verification & reviews |
| Employee | `employee@staffora.io` | Profile, own skills, assignments & notifications |

## Testing & Verification
```bash
pnpm typecheck
pnpm test
pnpm build
```

## Production Deployment (Docker Compose)
```bash
JWT_ACCESS_SECRET="your-256-bit-secret" JWT_REFRESH_SECRET="your-other-256-bit-secret" docker compose up -d --build
```
The web application serves on port `8080` with Nginx reverse-proxying `/api` and `/socket.io` to the API container on port `4000`.
