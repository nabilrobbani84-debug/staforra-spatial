import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, SeniorityLevel, type EmploymentStatus } from '@prisma/client';
import { ROLE_META, ROLE_PERMISSIONS, type PermissionCode, type RoleCode } from '@staffora/shared';
import {
  addDaysUtc,
  recomputeEmployeeCapacityAndConflicts,
  startOfIsoWeekUtc,
} from '../src/modules/capacity/capacity.engine.js';

const prisma = new PrismaClient();

export async function seedDatabase(client: PrismaClient = prisma) {
  // 1. Organization Settings
  await client.organizationSettings.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      orgName: 'Staffora Spatial Enterprise',
      availableMaxPct: 40,
      sufficientMaxPct: 75,
      allocatedMaxPct: 90,
      nearingCapacityMaxPct: 100,
      hardCeilingPct: 120,
      allowOverAllocationWithPolicy: true,
      defaultWeeklyHours: 40,
      approvalSlaHours: 48,
    },
    update: {},
  });

  // 2. Permissions & Roles
  const allPermCodes = Array.from(
    new Set(Object.values(ROLE_PERMISSIONS).flat()),
  ) as PermissionCode[];

  const permIdByCode = new Map<string, string>();
  for (const code of allPermCodes) {
    const [moduleName] = code.split(':');
    const perm = await client.permission.upsert({
      where: { code },
      create: {
        code,
        module: moduleName ?? 'core',
        description: `Permission to ${code.replace(':', ' ')}`,
      },
      update: {},
    });
    permIdByCode.set(code, perm.id);
  }

  const roleIdByCode = new Map<RoleCode, string>();
  for (const roleCode of Object.keys(ROLE_META) as RoleCode[]) {
    const meta = ROLE_META[roleCode];
    const role = await client.role.upsert({
      where: { code: roleCode },
      create: {
        code: roleCode,
        name: meta.name,
        description: meta.description,
        isSystem: true,
      },
      update: { name: meta.name, description: meta.description },
    });
    roleIdByCode.set(roleCode, role.id);

    for (const pCode of ROLE_PERMISSIONS[roleCode]) {
      const permissionId = permIdByCode.get(pCode)!;
      await client.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId } },
        create: { roleId: role.id, permissionId },
        update: {},
      });
    }
  }

  // 3. Departments & Teams
  const deptSpecs = [
    {
      code: 'ENG-PLAT',
      name: 'Platform Engineering',
      leadDisplayName: 'Elena Rostova',
      description: 'Core distributed systems, APIs, backend microservices, and high-throughput infrastructure.',
      accentColor: '#43D9FF',
      sectorIndex: 0,
      teams: [
        { code: 'PLAT-CORE', name: 'Core API Guild', focusArea: 'Backend & Distributed APIs', accentColor: '#43D9FF' },
        { code: 'PLAT-WEB', name: 'Spatial UI & WebGL', focusArea: 'React, TypeScript & Three.js', accentColor: '#38BDF8' },
      ],
    },
    {
      code: 'AI-LAB',
      name: 'AI & Applied Science',
      leadDisplayName: 'Dr. Marcus Vance',
      description: 'LLM orchestration, predictive workforce modeling, NLP analytics, and ML pipelines.',
      accentColor: '#8B7CFF',
      sectorIndex: 1,
      teams: [
        { code: 'AI-MODELS', name: 'Applied ML Models', focusArea: 'Forecasting & Skill Graphs', accentColor: '#8B7CFF' },
        { code: 'AI-AGENTS', name: 'Agentic Systems', focusArea: 'LLM Tooling & RAG', accentColor: '#A78BFA' },
      ],
    },
    {
      code: 'PROD-DES',
      name: 'Product & Spatial Design',
      leadDisplayName: 'Sora Takahashi',
      description: 'Enterprise UX systems, motion choreography, 3D interaction design, and design ops.',
      accentColor: '#31D6A0',
      sectorIndex: 2,
      teams: [
        { code: 'DES-SYS', name: 'Design Systems', focusArea: 'Enterprise Components & Motion', accentColor: '#31D6A0' },
        { code: 'DES-PROD', name: 'Product Strategy', focusArea: 'Discovery & Research', accentColor: '#34D399' },
      ],
    },
    {
      code: 'CLOUD-OPS',
      name: 'Cloud & DevOps',
      leadDisplayName: 'Tariq Al-Mansoor',
      description: 'Kubernetes orchestration, SRE reliability, observability, and zero-downtime delivery.',
      accentColor: '#FFBE5C',
      sectorIndex: 3,
      teams: [
        { code: 'OPS-K8S', name: 'Cloud Infrastructure', focusArea: 'Kubernetes & Terraform', accentColor: '#FFBE5C' },
        { code: 'OPS-SRE', name: 'Site Reliability', focusArea: 'Telemetry & Incident Response', accentColor: '#F59E0B' },
      ],
    },
    {
      code: 'DATA-ENG',
      name: 'Data & Analytics',
      leadDisplayName: 'Priya Nair',
      description: 'Enterprise data warehouse, real-time streaming pipelines, and executive BI.',
      accentColor: '#60A5FA',
      sectorIndex: 4,
      teams: [
        { code: 'DATA-PIPE', name: 'Data Pipelines', focusArea: 'PostgreSQL, Kafka & dbt', accentColor: '#60A5FA' },
        { code: 'DATA-BI', name: 'Workforce Insights', focusArea: 'Analytics & Forecasting', accentColor: '#3B82F6' },
      ],
    },
    {
      code: 'SEC-QA',
      name: 'Security & Quality',
      leadDisplayName: 'Hannah Lindqvist',
      description: 'Application security, RBAC governance, automated QA, and compliance engineering.',
      accentColor: '#FF647C',
      sectorIndex: 5,
      teams: [
        { code: 'SEC-APP', name: 'AppSec & IAM', focusArea: 'Zero-Trust & Compliance', accentColor: '#FF647C' },
        { code: 'QA-AUTO', name: 'QA Automation', focusArea: 'E2E & Performance Testing', accentColor: '#FB7185' },
      ],
    },
  ];

  const deptByCode = new Map<string, string>();
  const teamByCode = new Map<string, string>();

  for (const d of deptSpecs) {
    const dept = await client.department.upsert({
      where: { code: d.code },
      create: {
        code: d.code,
        name: d.name,
        leadDisplayName: d.leadDisplayName,
        description: d.description,
        accentColor: d.accentColor,
        sectorIndex: d.sectorIndex,
      },
      update: { name: d.name, leadDisplayName: d.leadDisplayName, accentColor: d.accentColor },
    });
    deptByCode.set(d.code, dept.id);

    for (const t of d.teams) {
      const team = await client.team.upsert({
        where: { code: t.code },
        create: {
          code: t.code,
          name: t.name,
          departmentId: dept.id,
          focusArea: t.focusArea,
          accentColor: t.accentColor,
        },
        update: { name: t.name, focusArea: t.focusArea },
      });
      teamByCode.set(t.code, team.id);
    }
  }

  // 4. Skills Catalog (20 canonical enterprise skills including Laravel, TypeScript, Three.js, Node.js, etc.)
  const skillSpecs = [
    { name: 'TypeScript', category: 'Frontend', colorHex: '#43D9FF' },
    { name: 'React', category: 'Frontend', colorHex: '#38BDF8' },
    { name: 'Three.js / WebGL', category: 'Frontend', colorHex: '#8B7CFF' },
    { name: 'Node.js', category: 'Backend', colorHex: '#31D6A0' },
    { name: 'Laravel', category: 'Backend', colorHex: '#FF647C' },
    { name: 'PostgreSQL', category: 'Backend', colorHex: '#60A5FA' },
    { name: 'Go', category: 'Backend', colorHex: '#2DD4BF' },
    { name: 'Python', category: 'AI/ML', colorHex: '#FFBE5C' },
    { name: 'PyTorch', category: 'AI/ML', colorHex: '#F97316' },
    { name: 'LLM Engineering', category: 'AI/ML', colorHex: '#A78BFA' },
    { name: 'Kubernetes', category: 'Cloud/Infra', colorHex: '#3B82F6' },
    { name: 'Terraform', category: 'Cloud/Infra', colorHex: '#818CF8' },
    { name: 'AWS Architecture', category: 'Cloud/Infra', colorHex: '#F59E0B' },
    { name: 'Figma & Design Systems', category: 'Design', colorHex: '#EC4899' },
    { name: 'Motion Design (GSAP)', category: 'Design', colorHex: '#34D399' },
    { name: 'Data Engineering (dbt)', category: 'Data', colorHex: '#06B6D4' },
    { name: 'SQL Analytics', category: 'Data', colorHex: '#6366F1' },
    { name: 'Application Security', category: 'Security', colorHex: '#EF4444' },
    { name: 'Playwright / QA Auto', category: 'QA', colorHex: '#10B981' },
    { name: 'Agile Delivery', category: 'Management', colorHex: '#94A3B8' },
  ];

  const skillByName = new Map<string, string>();
  for (const s of skillSpecs) {
    const normalizedName = s.name.trim().toLowerCase();
    const skill = await client.skill.upsert({
      where: { normalizedName },
      create: {
        name: s.name,
        normalizedName,
        category: s.category,
        colorHex: s.colorHex,
        description: `Enterprise competency in ${s.name} (${s.category})`,
      },
      update: { category: s.category, colorHex: s.colorHex },
    });
    skillByName.set(s.name, skill.id);
  }

  // 5. Users (All 6 RBAC roles with real bcrypt password hashes!)
  const passwordHash = await bcrypt.hash('Staffora2026!', 10);
  const userSpecs: Array<{
    email: string;
    fullName: string;
    roleCode: RoleCode;
    scopeDeptCode?: string;
  }> = [
    { email: 'admin@staffora.io', fullName: 'Aria Chen', roleCode: 'SUPER_ADMIN' },
    { email: 'hr@staffora.io', fullName: 'Nadia Kusuma', roleCode: 'HR_ADMIN' },
    { email: 'resource@staffora.io', fullName: 'Devon Mercer', roleCode: 'RESOURCE_MANAGER' },
    { email: 'pm@staffora.io', fullName: 'Lucas Meyer', roleCode: 'PROJECT_MANAGER' },
    { email: 'dept@staffora.io', fullName: 'Elena Rostova', roleCode: 'DEPARTMENT_MANAGER', scopeDeptCode: 'ENG-PLAT' },
    { email: 'employee@staffora.io', fullName: 'Raka Pratama', roleCode: 'EMPLOYEE' },
  ];

  const userByEmail = new Map<string, string>();
  for (const u of userSpecs) {
    const user = await client.user.upsert({
      where: { email: u.email },
      create: {
        email: u.email,
        fullName: u.fullName,
        passwordHash,
        status: 'ACTIVE',
      },
      update: { fullName: u.fullName },
    });
    userByEmail.set(u.email, user.id);

    const roleId = roleIdByCode.get(u.roleCode)!;
    const scopeDepartmentId = u.scopeDeptCode ? deptByCode.get(u.scopeDeptCode) ?? null : null;
    await client.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId } },
      create: { userId: user.id, roleId, scopeDepartmentId },
      update: { scopeDepartmentId },
    });
  }

  // 6. Employees (30 richly detailed employees across all 6 departments & 12 teams)
  const employeeSpecs: Array<{
    code: string;
    fullName: string;
    email: string;
    position: string;
    seniority: SeniorityLevel;
    dept: string;
    team: string;
    location: string;
    timezone: string;
    hours: number;
    status: EmploymentStatus;
    joinDate: string;
    linkUserEmail?: string;
    skills: Array<{ name: string; level: number; years: number; primary?: boolean; verified?: boolean }>;
  }> = [
    {
      code: 'EMP-1001',
      fullName: 'Elena Rostova',
      email: 'elena.rostova@staffora.io',
      position: 'VP of Platform Engineering',
      seniority: 'Director',
      dept: 'ENG-PLAT',
      team: 'PLAT-CORE',
      location: 'Berlin, DE',
      timezone: 'Europe/Berlin',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2022-03-14',
      linkUserEmail: 'dept@staffora.io',
      skills: [
        { name: 'Node.js', level: 5, years: 9, primary: true, verified: true },
        { name: 'PostgreSQL', level: 5, years: 8, verified: true },
        { name: 'TypeScript', level: 4, years: 6, verified: true },
      ],
    },
    {
      code: 'EMP-1002',
      fullName: 'Raka Pratama',
      email: 'raka.pratama@staffora.io',
      position: 'Senior Backend Engineer',
      seniority: 'Senior',
      dept: 'ENG-PLAT',
      team: 'PLAT-CORE',
      location: 'Jakarta, ID',
      timezone: 'Asia/Jakarta',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2023-06-01',
      linkUserEmail: 'employee@staffora.io',
      skills: [
        { name: 'Laravel', level: 5, years: 6.5, primary: true, verified: true },
        { name: 'Node.js', level: 4, years: 4.5, verified: true },
        { name: 'PostgreSQL', level: 4, years: 5, verified: true },
      ],
    },
    {
      code: 'EMP-1003',
      fullName: 'Mateo Silva',
      email: 'mateo.silva@staffora.io',
      position: 'Staff Backend Architect',
      seniority: 'Staff',
      dept: 'ENG-PLAT',
      team: 'PLAT-CORE',
      location: 'Madrid, ES',
      timezone: 'Europe/Madrid',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2022-08-19',
      skills: [
        { name: 'Go', level: 5, years: 7, primary: true, verified: true },
        { name: 'PostgreSQL', level: 5, years: 8, verified: true },
        { name: 'Laravel', level: 4, years: 5, verified: true },
      ],
    },
    {
      code: 'EMP-1004',
      fullName: 'Clara Lindholm',
      email: 'clara.lindholm@staffora.io',
      position: 'Principal Spatial Frontend Engineer',
      seniority: 'Principal',
      dept: 'ENG-PLAT',
      team: 'PLAT-WEB',
      location: 'Stockholm, SE',
      timezone: 'Europe/Stockholm',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2021-11-04',
      skills: [
        { name: 'Three.js / WebGL', level: 5, years: 7, primary: true, verified: true },
        { name: 'TypeScript', level: 5, years: 8, verified: true },
        { name: 'React', level: 5, years: 8, verified: true },
      ],
    },
    {
      code: 'EMP-1005',
      fullName: 'Kenji Sato',
      email: 'kenji.sato@staffora.io',
      position: 'Senior Frontend Engineer',
      seniority: 'Senior',
      dept: 'ENG-PLAT',
      team: 'PLAT-WEB',
      location: 'Tokyo, JP',
      timezone: 'Asia/Tokyo',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2023-09-12',
      skills: [
        { name: 'React', level: 5, years: 6, primary: true, verified: true },
        { name: 'TypeScript', level: 4, years: 5, verified: true },
        { name: 'Three.js / WebGL', level: 3, years: 2, verified: false },
      ],
    },
    {
      code: 'EMP-1006',
      fullName: 'Aisha Bello',
      email: 'aisha.bello@staffora.io',
      position: 'Backend Engineer',
      seniority: 'Mid',
      dept: 'ENG-PLAT',
      team: 'PLAT-CORE',
      location: 'London, UK',
      timezone: 'Europe/London',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2024-02-15',
      skills: [
        { name: 'Laravel', level: 4, years: 4, primary: true, verified: true },
        { name: 'Node.js', level: 4, years: 3.5, verified: true },
        { name: 'PostgreSQL', level: 3, years: 3, verified: false },
      ],
    },
    {
      code: 'EMP-1007',
      fullName: 'Daniel Park',
      email: 'daniel.park@staffora.io',
      position: 'Backend Developer',
      seniority: 'Mid',
      dept: 'ENG-PLAT',
      team: 'PLAT-CORE',
      location: 'Seoul, KR',
      timezone: 'Asia/Seoul',
      hours: 32,
      status: 'ACTIVE',
      joinDate: '2024-07-01',
      skills: [
        { name: 'Node.js', level: 4, years: 4, primary: true, verified: true },
        { name: 'TypeScript', level: 4, years: 4, verified: true },
        { name: 'PostgreSQL', level: 3, years: 3, verified: true },
      ],
    },
    {
      code: 'EMP-1008',
      fullName: 'Dr. Marcus Vance',
      email: 'marcus.vance@staffora.io',
      position: 'Director of Applied AI',
      seniority: 'Director',
      dept: 'AI-LAB',
      team: 'AI-MODELS',
      location: 'San Francisco, US',
      timezone: 'America/Los_Angeles',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2021-05-10',
      skills: [
        { name: 'PyTorch', level: 5, years: 8, primary: true, verified: true },
        { name: 'Python', level: 5, years: 10, verified: true },
        { name: 'LLM Engineering', level: 5, years: 4, verified: true },
      ],
    },
    {
      code: 'EMP-1009',
      fullName: 'Mei Lin',
      email: 'mei.lin@staffora.io',
      position: 'Staff ML Scientist',
      seniority: 'Staff',
      dept: 'AI-LAB',
      team: 'AI-MODELS',
      location: 'Singapore, SG',
      timezone: 'Asia/Singapore',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2022-04-22',
      skills: [
        { name: 'Python', level: 5, years: 7, primary: true, verified: true },
        { name: 'PyTorch', level: 4, years: 5, verified: true },
        { name: 'SQL Analytics', level: 4, years: 5, verified: true },
      ],
    },
    {
      code: 'EMP-1010',
      fullName: 'Omar Farooq',
      email: 'omar.farooq@staffora.io',
      position: 'Senior LLM Engineer',
      seniority: 'Senior',
      dept: 'AI-LAB',
      team: 'AI-AGENTS',
      location: 'Dubai, AE',
      timezone: 'Asia/Dubai',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2023-01-18',
      skills: [
        { name: 'LLM Engineering', level: 5, years: 3.5, primary: true, verified: true },
        { name: 'Python', level: 4, years: 6, verified: true },
        { name: 'TypeScript', level: 4, years: 4, verified: true },
      ],
    },
    {
      code: 'EMP-1011',
      fullName: 'Sofia Rossi',
      email: 'sofia.rossi@staffora.io',
      position: 'Applied AI Engineer',
      seniority: 'Mid',
      dept: 'AI-LAB',
      team: 'AI-AGENTS',
      location: 'Milan, IT',
      timezone: 'Europe/Rome',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2024-03-04',
      skills: [
        { name: 'Python', level: 4, years: 4, primary: true, verified: true },
        { name: 'LLM Engineering', level: 3, years: 2, verified: false },
        { name: 'Node.js', level: 3, years: 2.5, verified: false },
      ],
    },
    {
      code: 'EMP-1012',
      fullName: 'Sora Takahashi',
      email: 'sora.takahashi@staffora.io',
      position: 'Head of Spatial Design',
      seniority: 'Director',
      dept: 'PROD-DES',
      team: 'DES-SYS',
      location: 'Tokyo, JP',
      timezone: 'Asia/Tokyo',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2022-01-12',
      skills: [
        { name: 'Figma & Design Systems', level: 5, years: 9, primary: true, verified: true },
        { name: 'Motion Design (GSAP)', level: 5, years: 6, verified: true },
        { name: 'Three.js / WebGL', level: 3, years: 3, verified: true },
      ],
    },
    {
      code: 'EMP-1013',
      fullName: 'Lina Kowalski',
      email: 'lina.kowalski@staffora.io',
      position: 'Senior Motion Designer',
      seniority: 'Senior',
      dept: 'PROD-DES',
      team: 'DES-SYS',
      location: 'Warsaw, PL',
      timezone: 'Europe/Warsaw',
      hours: 36,
      status: 'ACTIVE',
      joinDate: '2023-05-08',
      skills: [
        { name: 'Motion Design (GSAP)', level: 5, years: 5.5, primary: true, verified: true },
        { name: 'Figma & Design Systems', level: 4, years: 6, verified: true },
        { name: 'React', level: 3, years: 3, verified: false },
      ],
    },
    {
      code: 'EMP-1014',
      fullName: 'Lucas Meyer',
      email: 'lucas.meyer@staffora.io',
      position: 'Principal Product Manager',
      seniority: 'Principal',
      dept: 'PROD-DES',
      team: 'DES-PROD',
      location: 'Zurich, CH',
      timezone: 'Europe/Zurich',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2022-09-01',
      linkUserEmail: 'pm@staffora.io',
      skills: [
        { name: 'Agile Delivery', level: 5, years: 9, primary: true, verified: true },
        { name: 'SQL Analytics', level: 3, years: 4, verified: true },
        { name: 'Figma & Design Systems', level: 3, years: 4, verified: false },
      ],
    },
    {
      code: 'EMP-1015',
      fullName: 'Chloe Bennett',
      email: 'chloe.bennett@staffora.io',
      position: 'Product Designer',
      seniority: 'Mid',
      dept: 'PROD-DES',
      team: 'DES-PROD',
      location: 'Toronto, CA',
      timezone: 'America/Toronto',
      hours: 40,
      status: 'ON_LEAVE',
      joinDate: '2024-01-20',
      skills: [
        { name: 'Figma & Design Systems', level: 4, years: 4, primary: true, verified: true },
        { name: 'Motion Design (GSAP)', level: 3, years: 2, verified: false },
      ],
    },
    {
      code: 'EMP-1016',
      fullName: 'Tariq Al-Mansoor',
      email: 'tariq.almansoor@staffora.io',
      position: 'Principal Cloud Architect',
      seniority: 'Principal',
      dept: 'CLOUD-OPS',
      team: 'OPS-K8S',
      location: 'Amsterdam, NL',
      timezone: 'Europe/Amsterdam',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2021-10-11',
      skills: [
        { name: 'Kubernetes', level: 5, years: 7, primary: true, verified: true },
        { name: 'Terraform', level: 5, years: 6.5, verified: true },
        { name: 'AWS Architecture', level: 5, years: 8, verified: true },
      ],
    },
    {
      code: 'EMP-1017',
      fullName: 'Vikram Patel',
      email: 'vikram.patel@staffora.io',
      position: 'Senior DevOps Engineer',
      seniority: 'Senior',
      dept: 'CLOUD-OPS',
      team: 'OPS-K8S',
      location: 'Bengaluru, IN',
      timezone: 'Asia/Kolkata',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2023-03-14',
      skills: [
        { name: 'Kubernetes', level: 4, years: 5, primary: true, verified: true },
        { name: 'AWS Architecture', level: 4, years: 5.5, verified: true },
        { name: 'Go', level: 3, years: 2.5, verified: false },
      ],
    },
    {
      code: 'EMP-1018',
      fullName: 'Grace Okafor',
      email: 'grace.okafor@staffora.io',
      position: 'Senior Site Reliability Engineer',
      seniority: 'Senior',
      dept: 'CLOUD-OPS',
      team: 'OPS-SRE',
      location: 'London, UK',
      timezone: 'Europe/London',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2022-11-28',
      skills: [
        { name: 'Terraform', level: 4, years: 5, primary: true, verified: true },
        { name: 'Kubernetes', level: 4, years: 4.5, verified: true },
        { name: 'PostgreSQL', level: 4, years: 5, verified: true },
      ],
    },
    {
      code: 'EMP-1019',
      fullName: 'Ethan Brooks',
      email: 'ethan.brooks@staffora.io',
      position: 'Cloud Platform Engineer',
      seniority: 'Mid',
      dept: 'CLOUD-OPS',
      team: 'OPS-SRE',
      location: 'Austin, US',
      timezone: 'America/Chicago',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2024-06-10',
      skills: [
        { name: 'AWS Architecture', level: 4, years: 3.5, primary: true, verified: true },
        { name: 'Terraform', level: 3, years: 2.5, verified: true },
        { name: 'Node.js', level: 3, years: 2, verified: false },
      ],
    },
    {
      code: 'EMP-1020',
      fullName: 'Priya Nair',
      email: 'priya.nair@staffora.io',
      position: 'Director of Data Engineering',
      seniority: 'Director',
      dept: 'DATA-ENG',
      team: 'DATA-PIPE',
      location: 'Singapore, SG',
      timezone: 'Asia/Singapore',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2021-09-06',
      skills: [
        { name: 'Data Engineering (dbt)', level: 5, years: 7, primary: true, verified: true },
        { name: 'PostgreSQL', level: 5, years: 9, verified: true },
        { name: 'Python', level: 4, years: 7, verified: true },
      ],
    },
    {
      code: 'EMP-1021',
      fullName: 'Jonas Weber',
      email: 'jonas.weber@staffora.io',
      position: 'Senior Analytics Engineer',
      seniority: 'Senior',
      dept: 'DATA-ENG',
      team: 'DATA-BI',
      location: 'Munich, DE',
      timezone: 'Europe/Berlin',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2023-04-03',
      skills: [
        { name: 'SQL Analytics', level: 5, years: 6, primary: true, verified: true },
        { name: 'Data Engineering (dbt)', level: 4, years: 4, verified: true },
        { name: 'Python', level: 4, years: 4.5, verified: true },
      ],
    },
    {
      code: 'EMP-1022',
      fullName: 'Budi Santoso',
      email: 'budi.santoso@staffora.io',
      position: 'Data Pipeline Engineer',
      seniority: 'Mid',
      dept: 'DATA-ENG',
      team: 'DATA-PIPE',
      location: 'Bandung, ID',
      timezone: 'Asia/Jakarta',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2024-04-15',
      skills: [
        { name: 'PostgreSQL', level: 4, years: 4, primary: true, verified: true },
        { name: 'Python', level: 4, years: 3.5, verified: true },
        { name: 'Laravel', level: 4, years: 4, verified: true },
      ],
    },
    {
      code: 'EMP-1023',
      fullName: 'Hannah Lindqvist',
      email: 'hannah.lindqvist@staffora.io',
      position: 'Principal Security Architect',
      seniority: 'Principal',
      dept: 'SEC-QA',
      team: 'SEC-APP',
      location: 'Copenhagen, DK',
      timezone: 'Europe/Copenhagen',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2022-02-07',
      skills: [
        { name: 'Application Security', level: 5, years: 8.5, primary: true, verified: true },
        { name: 'AWS Architecture', level: 4, years: 5, verified: true },
        { name: 'Go', level: 4, years: 4, verified: true },
      ],
    },
    {
      code: 'EMP-1024',
      fullName: 'Samuel Boateng',
      email: 'samuel.boateng@staffora.io',
      position: 'Lead QA Automation Engineer',
      seniority: 'Senior',
      dept: 'SEC-QA',
      team: 'QA-AUTO',
      location: 'Dublin, IE',
      timezone: 'Europe/Dublin',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2023-07-17',
      skills: [
        { name: 'Playwright / QA Auto', level: 5, years: 6, primary: true, verified: true },
        { name: 'TypeScript', level: 4, years: 5, verified: true },
        { name: 'Application Security', level: 3, years: 2.5, verified: false },
      ],
    },
    {
      code: 'EMP-1025',
      fullName: 'Devon Mercer',
      email: 'devon.mercer@staffora.io',
      position: 'Enterprise Resource Manager',
      seniority: 'Staff',
      dept: 'PROD-DES',
      team: 'DES-PROD',
      location: 'New York, US',
      timezone: 'America/New_York',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2022-06-15',
      linkUserEmail: 'resource@staffora.io',
      skills: [
        { name: 'Agile Delivery', level: 5, years: 8, primary: true, verified: true },
        { name: 'SQL Analytics', level: 4, years: 5, verified: true },
      ],
    },
    {
      code: 'EMP-1026',
      fullName: 'Nadia Kusuma',
      email: 'nadia.kusuma@staffora.io',
      position: 'People Operations Lead',
      seniority: 'Senior',
      dept: 'SEC-QA',
      team: 'SEC-APP',
      location: 'Jakarta, ID',
      timezone: 'Asia/Jakarta',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2022-10-03',
      linkUserEmail: 'hr@staffora.io',
      skills: [
        { name: 'Agile Delivery', level: 4, years: 6, primary: true, verified: true },
        { name: 'Application Security', level: 3, years: 3, verified: true },
      ],
    },
    {
      code: 'EMP-1027',
      fullName: 'Noah Alvarez',
      email: 'noah.alvarez@staffora.io',
      position: 'Junior Full-Stack Engineer',
      seniority: 'Junior',
      dept: 'ENG-PLAT',
      team: 'PLAT-WEB',
      location: 'Mexico City, MX',
      timezone: 'America/Mexico_City',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2025-05-12',
      skills: [
        { name: 'React', level: 3, years: 2, primary: true, verified: true },
        { name: 'TypeScript', level: 3, years: 2, verified: false },
        { name: 'Node.js', level: 2, years: 1.5, verified: false },
      ],
    },
    {
      code: 'EMP-1028',
      fullName: 'Farah Al-Jamil',
      email: 'farah.aljamil@staffora.io',
      position: 'Senior QA Engineer',
      seniority: 'Senior',
      dept: 'SEC-QA',
      team: 'QA-AUTO',
      location: 'Amman, JO',
      timezone: 'Asia/Amman',
      hours: 40,
      status: 'ACTIVE',
      joinDate: '2023-11-01',
      skills: [
        { name: 'Playwright / QA Auto', level: 4, years: 5, primary: true, verified: true },
        { name: 'TypeScript', level: 3, years: 3, verified: true },
      ],
    },
  ];

  const empByCode = new Map<string, string>();
  const adminUserId = userByEmail.get('admin@staffora.io')!;

  for (const e of employeeSpecs) {
    const emp = await client.employee.upsert({
      where: { employeeCode: e.code },
      create: {
        employeeCode: e.code,
        userId: e.linkUserEmail ? userByEmail.get(e.linkUserEmail) ?? null : null,
        fullName: e.fullName,
        email: e.email,
        position: e.position,
        seniority: e.seniority,
        employmentStatus: e.status,
        departmentId: deptByCode.get(e.dept)!,
        teamId: teamByCode.get(e.team)!,
        location: e.location,
        timezone: e.timezone,
        joinDate: new Date(`${e.joinDate}T00:00:00.000Z`),
        defaultWeeklyHours: e.hours,
        bio: `${e.position} in ${e.dept} (${e.location}).`,
      },
      update: {
        fullName: e.fullName,
        position: e.position,
        employmentStatus: e.status,
      },
    });
    empByCode.set(e.code, emp.id);

    // Working schedule
    const existingSched = await client.employeeWorkingSchedule.findFirst({
      where: { employeeId: emp.id },
    });
    if (!existingSched) {
      await client.employeeWorkingSchedule.create({
        data: {
          employeeId: emp.id,
          effectiveFrom: new Date(`${e.joinDate}T00:00:00.000Z`),
          hoursPerWeek: e.hours,
          workDaysJson: e.hours === 32 ? ['Mon', 'Tue', 'Wed', 'Thu'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
          notes: e.hours < 40 ? 'Reduced flexible weekly schedule' : 'Standard full-time schedule',
        },
      });
    }

    // Skills
    for (const sk of e.skills) {
      const skillId = skillByName.get(sk.name)!;
      await client.employeeSkill.upsert({
        where: { employeeId_skillId: { employeeId: emp.id, skillId } },
        create: {
          employeeId: emp.id,
          skillId,
          proficiencyLevel: sk.level,
          yearsExperience: sk.years,
          isPrimary: Boolean(sk.primary),
          verificationStatus: sk.verified ? 'VERIFIED' : 'SELF_REPORTED',
          verifiedByUserId: sk.verified ? adminUserId : null,
          verifiedAt: sk.verified ? new Date() : null,
        },
        update: {
          proficiencyLevel: sk.level,
          isPrimary: Boolean(sk.primary),
        },
      });
    }
  }

  // 7. Holidays & Employee Leaves
  const currentWeek = startOfIsoWeekUtc(new Date());
  const holidaySpecs = [
    { name: 'Global Innovation Recharge Day', date: addDaysUtc(currentWeek, 18), region: 'GLOBAL', hours: 8 },
    { name: 'Year-End Enterprise Closure', date: addDaysUtc(currentWeek, 32), region: 'GLOBAL', hours: 8 },
  ];
  for (const h of holidaySpecs) {
    await client.holiday.upsert({
      where: { name_date_region: { name: h.name, date: h.date, region: h.region } },
      create: { name: h.name, date: h.date, region: h.region, hoursDeducted: h.hours },
      update: {},
    });
  }

  // Add realistic leave entries (including one that intentionally clashes with an active assignment for Conflict Detection!)
  const leaveCount = await client.employeeLeave.count();
  if (leaveCount === 0) {
    await client.employeeLeave.createMany({
      data: [
        {
          employeeId: empByCode.get('EMP-1005')!, // Kenji Sato — approved PTO during active assignment -> UNAVAILABLE_EMPLOYEE conflict!
          leaveType: 'ANNUAL',
          startDate: addDaysUtc(currentWeek, 7),
          endDate: addDaysUtc(currentWeek, 11),
          hoursPerDay: 8,
          status: 'APPROVED',
          reason: 'Scheduled autumn family leave',
        },
        {
          employeeId: empByCode.get('EMP-1015')!, // Chloe Bennett — currently on sabbatical
          leaveType: 'SABBATICAL',
          startDate: addDaysUtc(currentWeek, -7),
          endDate: addDaysUtc(currentWeek, 28),
          hoursPerDay: 8,
          status: 'APPROVED',
          reason: 'Approved 5-week design sabbatical',
        },
        {
          employeeId: empByCode.get('EMP-1018')!, // Grace Okafor — training days
          leaveType: 'TRAINING',
          startDate: addDaysUtc(currentWeek, 14),
          endDate: addDaysUtc(currentWeek, 15),
          hoursPerDay: 8,
          status: 'APPROVED',
          reason: 'CNCF KubeCon SRE Certification',
        },
      ],
    });
  }

  // 8. Projects & Requirements
  const projectStart = addDaysUtc(currentWeek, -14);
  const projectEnd = addDaysUtc(currentWeek, 77);
  const projectSpecs = [
    {
      code: 'PRJ-ORION',
      name: 'Orion Spatial Digital Twin 2.0',
      clientName: 'Internal Core Platform',
      dept: 'ENG-PLAT',
      pmCode: 'EMP-1014',
      status: 'ACTIVE' as const,
      priority: 'CRITICAL' as const,
      accentColor: '#43D9FF',
      budgetHours: 2400,
      description: 'Next-generation 3D enterprise visualization engine with real-time WebGL instancing and live capacity telemetry.',
      requirements: [
        { skill: 'Three.js / WebGL', role: 'Lead Spatial Engineer', minProf: 4, headcount: 2, pct: 60 },
        { skill: 'Node.js', role: 'Senior Backend API Engineer', minProf: 4, headcount: 2, pct: 50 },
        { skill: 'Figma & Design Systems', role: 'Spatial UI Designer', minProf: 4, headcount: 1, pct: 40 },
      ],
    },
    {
      code: 'PRJ-HELIOS',
      name: 'Helios Predictive Workforce AI',
      clientName: 'Enterprise Intelligence Suite',
      dept: 'AI-LAB',
      pmCode: 'EMP-1014',
      status: 'ACTIVE' as const,
      priority: 'CRITICAL' as const,
      accentColor: '#8B7CFF',
      budgetHours: 1850,
      description: 'Agentic LLM & forecasting engine predicting skill shortages, burnout risk, and optimal staffing matches.',
      requirements: [
        { skill: 'LLM Engineering', role: 'Lead AI Systems Engineer', minProf: 4, headcount: 2, pct: 70 },
        { skill: 'PyTorch', role: 'Applied ML Scientist', minProf: 4, headcount: 1, pct: 60 },
        { skill: 'Python', role: 'ML Backend Engineer', minProf: 4, headcount: 2, pct: 50 },
      ],
    },
    {
      code: 'PRJ-AETHER',
      name: 'Aether Zero-Downtime Cloud Mesh',
      clientName: 'Global FinServe Corp',
      dept: 'CLOUD-OPS',
      pmCode: 'EMP-1025',
      status: 'ACTIVE' as const,
      priority: 'HIGH' as const,
      accentColor: '#FFBE5C',
      budgetHours: 1600,
      description: 'Multi-region Kubernetes federation, Terraform IaC automation, and sub-50ms failover pipelines.',
      requirements: [
        { skill: 'Kubernetes', role: 'Staff Cloud Architect', minProf: 4, headcount: 2, pct: 60 },
        { skill: 'Terraform', role: 'SRE Infrastructure Engineer', minProf: 4, headcount: 1, pct: 50 },
      ],
    },
    {
      code: 'PRJ-VELA',
      name: 'Vela Enterprise ERP Modernization',
      clientName: 'Meridian Logistics Group',
      dept: 'ENG-PLAT',
      pmCode: 'EMP-1014',
      status: 'ACTIVE' as const,
      priority: 'HIGH' as const,
      accentColor: '#31D6A0',
      budgetHours: 2100,
      description: 'High-throughput Laravel & PostgreSQL modernization with real-time supply-chain telemetry.',
      requirements: [
        { skill: 'Laravel', role: 'Senior Laravel Architect', minProf: 4, headcount: 2, pct: 60 },
        { skill: 'PostgreSQL', role: 'Database Performance Engineer', minProf: 4, headcount: 1, pct: 40 },
      ],
    },
    {
      code: 'PRJ-LYRA',
      name: 'Lyra Real-Time Lakehouse',
      clientName: 'Internal Data Platform',
      dept: 'DATA-ENG',
      pmCode: 'EMP-1025',
      status: 'ACTIVE' as const,
      priority: 'MEDIUM' as const,
      accentColor: '#60A5FA',
      budgetHours: 1300,
      description: 'Unified analytics lakehouse powering cross-org executive reporting and capacity forecasting.',
      requirements: [
        { skill: 'Data Engineering (dbt)', role: 'Lead Data Engineer', minProf: 4, headcount: 1, pct: 60 },
        { skill: 'SQL Analytics', role: 'Analytics Engineer', minProf: 4, headcount: 1, pct: 50 },
      ],
    },
    {
      code: 'PRJ-AEGIS',
      name: 'Aegis Zero-Trust SOC2 Shield',
      clientName: 'Enterprise Governance',
      dept: 'SEC-QA',
      pmCode: 'EMP-1025',
      status: 'PLANNING' as const,
      priority: 'HIGH' as const,
      accentColor: '#FF647C',
      budgetHours: 960,
      description: 'Automated RBAC security verification, continuous Playwright E2E regression, and SOC2 audit hardening.',
      requirements: [
        { skill: 'Application Security', role: 'Principal AppSec Lead', minProf: 5, headcount: 1, pct: 50 },
        { skill: 'Playwright / QA Auto', role: 'Automation Architect', minProf: 4, headcount: 2, pct: 50 },
      ],
    },
  ];

  const projByCode = new Map<string, string>();
  const reqByKey = new Map<string, string>();

  for (const p of projectSpecs) {
    const proj = await client.project.upsert({
      where: { code: p.code },
      create: {
        code: p.code,
        name: p.name,
        clientName: p.clientName,
        description: p.description,
        departmentId: deptByCode.get(p.dept)!,
        projectManagerId: empByCode.get(p.pmCode)!,
        status: p.status,
        priority: p.priority,
        accentColor: p.accentColor,
        startDate: projectStart,
        endDate: projectEnd,
        budgetHours: p.budgetHours,
      },
      update: { name: p.name, status: p.status, priority: p.priority },
    });
    projByCode.set(p.code, proj.id);

    const existingReqs = await client.projectRequirement.findMany({ where: { projectId: proj.id } });
    if (existingReqs.length === 0) {
      for (const r of p.requirements) {
        const createdReq = await client.projectRequirement.create({
          data: {
            projectId: proj.id,
            skillId: skillByName.get(r.skill)!,
            roleLabel: r.role,
            minProficiency: r.minProf,
            requiredHeadcount: r.headcount,
            requestedAllocationPct: r.pct,
            startDate: projectStart,
            endDate: projectEnd,
            isMandatory: true,
          },
        });
        reqByKey.set(`${p.code}:${r.skill}`, createdReq.id);
      }
    } else {
      for (const er of existingReqs) {
        const sk = await client.skill.findUnique({ where: { id: er.skillId } });
        if (sk) reqByKey.set(`${p.code}:${sk.name}`, er.id);
      }
    }
  }

  // 9. Project Assignments (creating realistic utilization spectrum + genuine conflicts!)
  const existingAssignmentsCount = await client.projectAssignment.count();
  if (existingAssignmentsCount === 0) {
    const assignmentSpecs: Array<{
      empCode: string;
      projCode: string;
      reqSkill?: string;
      role: string;
      pct: number;
      startOffsetDays?: number;
      endOffsetDays?: number;
      override?: boolean;
      overrideReason?: string;
    }> = [
      // Clara Lindholm -> OVERALLOCATED (65% Orion + 50% Helios = 115%) -> realistic OVERLAPPING_ASSIGNMENTS & INSUFFICIENT_CAPACITY conflict!
      { empCode: 'EMP-1004', projCode: 'PRJ-ORION', reqSkill: 'Three.js / WebGL', role: 'Lead Spatial Engineer', pct: 65 },
      { empCode: 'EMP-1004', projCode: 'PRJ-HELIOS', role: '3D Visualization Advisor', pct: 50, override: true, overrideReason: 'Executive fast-track Q4 launch' },
      // Kenji Sato -> 60% Orion (overlaps approved leave next week -> UNAVAILABLE_EMPLOYEE conflict!) + skill L3 vs L4 -> SKILL_MISMATCH!
      { empCode: 'EMP-1005', projCode: 'PRJ-ORION', reqSkill: 'Three.js / WebGL', role: 'Spatial UI Engineer', pct: 60 },
      // Elena Rostova -> 45% Orion + 30% Vela = 75% (Healthy)
      { empCode: 'EMP-1001', projCode: 'PRJ-ORION', reqSkill: 'Node.js', role: 'Backend Tech Lead', pct: 45 },
      { empCode: 'EMP-1001', projCode: 'PRJ-VELA', role: 'Architecture Reviewer', pct: 30 },
      // Raka Pratama -> 60% Vela (Laravel L5) -> 40% remaining!
      { empCode: 'EMP-1002', projCode: 'PRJ-VELA', reqSkill: 'Laravel', role: 'Senior Laravel Lead', pct: 60 },
      // Mateo Silva -> 50% Orion + 40% Vela = 90% (Fully Allocated)
      { empCode: 'EMP-1003', projCode: 'PRJ-ORION', reqSkill: 'Node.js', role: 'Distributed Systems Architect', pct: 50 },
      { empCode: 'EMP-1003', projCode: 'PRJ-VELA', reqSkill: 'PostgreSQL', role: 'PostgreSQL Performance Lead', pct: 40 },
      // Aisha Bello -> 25% Vela (Available! 75% remaining — great backend dev candidate!)
      { empCode: 'EMP-1006', projCode: 'PRJ-VELA', reqSkill: 'Laravel', role: 'Laravel Backend Engineer', pct: 25 },
      // Daniel Park -> 30% Orion (Available! 70% remaining, 32h/wk schedule)
      { empCode: 'EMP-1007', projCode: 'PRJ-ORION', role: 'API Developer', pct: 30 },
      // Dr. Marcus Vance -> 70% Helios + 45% Lyra = 115% (Overallocated!)
      { empCode: 'EMP-1008', projCode: 'PRJ-HELIOS', reqSkill: 'PyTorch', role: 'AI Principal Scientist', pct: 70 },
      { empCode: 'EMP-1008', projCode: 'PRJ-LYRA', role: 'ML Telemetry Advisor', pct: 45, override: true, overrideReason: 'Cross-team model integration sprint' },
      // Mei Lin -> 75% Helios
      { empCode: 'EMP-1009', projCode: 'PRJ-HELIOS', reqSkill: 'Python', role: 'Staff ML Scientist', pct: 75 },
      // Omar Farooq -> 85% Helios
      { empCode: 'EMP-1010', projCode: 'PRJ-HELIOS', reqSkill: 'LLM Engineering', role: 'Lead LLM Architect', pct: 85 },
      // Sofia Rossi -> 40% Helios (60% available!)
      { empCode: 'EMP-1011', projCode: 'PRJ-HELIOS', role: 'Applied AI Engineer', pct: 40 },
      // Sora Takahashi -> 55% Orion + 25% Helios = 80%
      { empCode: 'EMP-1012', projCode: 'PRJ-ORION', reqSkill: 'Figma & Design Systems', role: 'Spatial Design Lead', pct: 55 },
      { empCode: 'EMP-1012', projCode: 'PRJ-HELIOS', role: 'AI UX Advisor', pct: 25 },
      // Lina Kowalski -> 50% Orion (36h/wk)
      { empCode: 'EMP-1013', projCode: 'PRJ-ORION', role: 'Motion & GSAP Specialist', pct: 50 },
      // Lucas Meyer -> 50% Orion + 40% Helios = 90%
      { empCode: 'EMP-1014', projCode: 'PRJ-ORION', role: 'Product Owner', pct: 50 },
      { empCode: 'EMP-1014', projCode: 'PRJ-HELIOS', role: 'AI Product Lead', pct: 40 },
      // Tariq Al-Mansoor -> 70% Aether + 40% Orion = 110% (Overallocated!)
      { empCode: 'EMP-1016', projCode: 'PRJ-AETHER', reqSkill: 'Kubernetes', role: 'Lead Cloud Architect', pct: 70 },
      { empCode: 'EMP-1016', projCode: 'PRJ-ORION', role: 'Production Infra Advisor', pct: 40, override: true, overrideReason: 'Cluster migration window' },
      // Vikram Patel -> 80% Aether
      { empCode: 'EMP-1017', projCode: 'PRJ-AETHER', reqSkill: 'Kubernetes', role: 'Senior K8s Engineer', pct: 80 },
      // Grace Okafor -> 60% Aether
      { empCode: 'EMP-1018', projCode: 'PRJ-AETHER', reqSkill: 'Terraform', role: 'SRE Lead', pct: 60 },
      // Ethan Brooks -> 35% Aether (65% available!)
      { empCode: 'EMP-1019', projCode: 'PRJ-AETHER', role: 'Cloud Automation Engineer', pct: 35 },
      // Priya Nair -> 65% Lyra
      { empCode: 'EMP-1020', projCode: 'PRJ-LYRA', reqSkill: 'Data Engineering (dbt)', role: 'Data Architecture Lead', pct: 65 },
      // Jonas Weber -> 70% Lyra
      { empCode: 'EMP-1021', projCode: 'PRJ-LYRA', reqSkill: 'SQL Analytics', role: 'Senior Analytics Engineer', pct: 70 },
      // Budi Santoso -> 30% Lyra (70% available + Laravel L4!)
      { empCode: 'EMP-1022', projCode: 'PRJ-LYRA', role: 'Data Pipeline Engineer', pct: 30 },
      // Hannah Lindqvist -> 50% Aegis + 20% Aether = 70%
      { empCode: 'EMP-1023', projCode: 'PRJ-AEGIS', reqSkill: 'Application Security', role: 'Principal AppSec Lead', pct: 50 },
      { empCode: 'EMP-1023', projCode: 'PRJ-AETHER', role: 'Cloud Security Reviewer', pct: 20 },
      // Samuel Boateng -> 55% Aegis + 30% Orion = 85%
      { empCode: 'EMP-1024', projCode: 'PRJ-AEGIS', reqSkill: 'Playwright / QA Auto', role: 'QA Automation Lead', pct: 55 },
      { empCode: 'EMP-1024', projCode: 'PRJ-ORION', role: 'E2E Verification Lead', pct: 30 },
      // Devon Mercer -> 40% Vela
      { empCode: 'EMP-1025', projCode: 'PRJ-VELA', role: 'Delivery Governance', pct: 40 },
      // Noah Alvarez -> 20% Orion (80% available!)
      { empCode: 'EMP-1027', projCode: 'PRJ-ORION', role: 'Junior UI Developer', pct: 20 },
      // Farah Al-Jamil -> 35% Aegis (65% available!)
      { empCode: 'EMP-1028', projCode: 'PRJ-AEGIS', reqSkill: 'Playwright / QA Auto', role: 'QA Automation Engineer', pct: 35 },
    ];

    for (const a of assignmentSpecs) {
      const empId = empByCode.get(a.empCode)!;
      const emp = await client.employee.findUnique({ where: { id: empId } });
      const baseHours = Number(emp?.defaultWeeklyHours ?? 40);
      await client.projectAssignment.create({
        data: {
          employeeId: empId,
          projectId: projByCode.get(a.projCode)!,
          requirementId: a.reqSkill ? reqByKey.get(`${a.projCode}:${a.reqSkill}`) ?? null : null,
          roleOnProject: a.role,
          allocationPct: a.pct,
          allocatedHoursPerWeek: Number(((baseHours * a.pct) / 100).toFixed(2)),
          startDate: addDaysUtc(currentWeek, a.startOffsetDays ?? -7),
          endDate: addDaysUtc(currentWeek, a.endOffsetDays ?? 63),
          status: 'ACTIVE',
          overrideAuthorized: Boolean(a.override),
          overrideReason: a.overrideReason ?? null,
          createdByUserId: adminUserId,
        },
      });
    }
  }

  // 10. Compute real Capacity Records & Resource Conflicts for EVERY employee!
  for (const empId of empByCode.values()) {
    await recomputeEmployeeCapacityAndConflicts(client, empId);
  }

  // 11. Staffing Requests & Approvals
  const reqCount = await client.staffingRequest.count();
  if (reqCount === 0) {
    const pmUserId = userByEmail.get('pm@staffora.io')!;
    const rmUserId = userByEmail.get('resource@staffora.io')!;
    const dmUserId = userByEmail.get('dept@staffora.io')!;

    const sr1 = await client.staffingRequest.create({
      data: {
        requestCode: 'REQ-2026-0001',
        projectId: projByCode.get('PRJ-VELA')!,
        requirementId: reqByKey.get('PRJ-VELA:Laravel') ?? null,
        proposedEmployeeId: empByCode.get('EMP-1022')!, // Budi Santoso (Laravel L4, 30% used -> 70% free!)
        requestedByUserId: pmUserId,
        roleOnProject: 'Senior Laravel Integration Engineer',
        requiredSkillId: skillByName.get('Laravel')!,
        minProficiency: 4,
        requestedAllocationPct: 40,
        startDate: addDaysUtc(currentWeek, 7),
        endDate: addDaysUtc(currentWeek, 56),
        justification: 'Vela ERP phase 2 needs additional Laravel + PostgreSQL bandwidth for billing pipelines.',
        status: 'PENDING',
        projectedUtilizationPct: 70,
        validationSummaryJson: { valid: true, peakUtilizationPct: 70, conflicts: [] },
      },
    });
    await client.staffingApproval.create({
      data: {
        staffingRequestId: sr1.id,
        stepOrder: 1,
        reviewerRoleCode: 'PROJECT_MANAGER',
        reviewerUserId: pmUserId,
        action: 'SUBMITTED',
        comment: 'Submitted for Resource Manager capacity verification.',
      },
    });

    const sr2 = await client.staffingRequest.create({
      data: {
        requestCode: 'REQ-2026-0002',
        projectId: projByCode.get('PRJ-HELIOS')!,
        requirementId: reqByKey.get('PRJ-HELIOS:Python') ?? null,
        proposedEmployeeId: empByCode.get('EMP-1011')!, // Sofia Rossi (40% used -> 80% projected)
        requestedByUserId: pmUserId,
        roleOnProject: 'LLM Agent Pipeline Developer',
        requiredSkillId: skillByName.get('Python')!,
        minProficiency: 4,
        requestedAllocationPct: 40,
        startDate: addDaysUtc(currentWeek, 7),
        endDate: addDaysUtc(currentWeek, 63),
        justification: 'Expand Helios agent evaluation benchmarks ahead of Q1 enterprise rollout.',
        status: 'UNDER_REVIEW',
        projectedUtilizationPct: 80,
        validationSummaryJson: { valid: true, peakUtilizationPct: 80, conflicts: [] },
      },
    });
    await client.staffingApproval.createMany({
      data: [
        {
          staffingRequestId: sr2.id,
          stepOrder: 1,
          reviewerRoleCode: 'PROJECT_MANAGER',
          reviewerUserId: pmUserId,
          action: 'SUBMITTED',
          comment: 'High-priority Helios milestone support.',
        },
        {
          staffingRequestId: sr2.id,
          stepOrder: 2,
          reviewerRoleCode: 'DEPARTMENT_MANAGER',
          reviewerUserId: dmUserId,
          action: 'REVIEWED',
          comment: 'Department lead verified Python L4 readiness; pending final Resource Manager sign-off.',
        },
      ],
    });

    const sr3 = await client.staffingRequest.create({
      data: {
        requestCode: 'REQ-2026-0003',
        projectId: projByCode.get('PRJ-AEGIS')!,
        requirementId: reqByKey.get('PRJ-AEGIS:Playwright / QA Auto') ?? null,
        proposedEmployeeId: empByCode.get('EMP-1028')!, // Farah Al-Jamil (35% -> 75%)
        requestedByUserId: pmUserId,
        roleOnProject: 'E2E Security Regression Lead',
        requiredSkillId: skillByName.get('Playwright / QA Auto')!,
        minProficiency: 4,
        requestedAllocationPct: 40,
        startDate: addDaysUtc(currentWeek, 14),
        endDate: addDaysUtc(currentWeek, 70),
        justification: 'SOC2 Type II automated RBAC verification coverage.',
        status: 'PENDING',
        projectedUtilizationPct: 75,
        validationSummaryJson: { valid: true, peakUtilizationPct: 75, conflicts: [] },
      },
    });
    await client.staffingApproval.create({
      data: {
        staffingRequestId: sr3.id,
        stepOrder: 1,
        reviewerRoleCode: 'PROJECT_MANAGER',
        reviewerUserId: pmUserId,
        action: 'SUBMITTED',
        comment: 'Requesting QA automation allocation for Aegis launch.',
      },
    });

    const sr4 = await client.staffingRequest.create({
      data: {
        requestCode: 'REQ-2026-0004',
        projectId: projByCode.get('PRJ-ORION')!,
        proposedEmployeeId: empByCode.get('EMP-1016')!, // Tariq (already 110%!) -> REJECTED!
        requestedByUserId: pmUserId,
        roleOnProject: 'Extra DevOps Support',
        requestedAllocationPct: 25,
        startDate: addDaysUtc(currentWeek, 7),
        endDate: addDaysUtc(currentWeek, 35),
        justification: 'Requested temporary deployment automation support.',
        status: 'REJECTED',
        projectedUtilizationPct: 135,
        validationSummaryJson: { valid: false, peakUtilizationPct: 135 },
      },
    });
    await client.staffingApproval.createMany({
      data: [
        {
          staffingRequestId: sr4.id,
          stepOrder: 1,
          reviewerRoleCode: 'PROJECT_MANAGER',
          reviewerUserId: pmUserId,
          action: 'SUBMITTED',
          comment: 'Initial staffing request.',
        },
        {
          staffingRequestId: sr4.id,
          stepOrder: 2,
          reviewerRoleCode: 'RESOURCE_MANAGER',
          reviewerUserId: rmUserId,
          action: 'REJECTED',
          comment: 'Rejected: Tariq Al-Mansoor is already at 110% utilization. Please request Ethan Brooks (35% utilized) instead.',
        },
      ],
    });
  }

  // 12. Initial Notifications & Activity Logs
  const notifCount = await client.notification.count();
  if (notifCount === 0) {
    for (const userId of userByEmail.values()) {
      await client.notification.createMany({
        data: [
          {
            recipientUserId: userId,
            type: 'ALLOCATION_CONFLICT',
            severity: 'CRITICAL',
            title: '3 Overallocated Engineers Detected',
            message: 'Clara Lindholm (115%), Dr. Marcus Vance (115%), and Tariq Al-Mansoor (110%) exceed the 100% capacity threshold.',
            entityType: 'CONFLICT',
            actionUrl: '/conflicts',
          },
          {
            recipientUserId: userId,
            type: 'STAFFING_REQUEST',
            severity: 'WARNING',
            title: 'Pending Staffing Requests Awaiting Review',
            message: 'REQ-2026-0001 (Vela ERP), REQ-2026-0002 (Helios AI), and REQ-2026-0003 (Aegis) require resource approval.',
            entityType: 'STAFFING_REQUEST',
            actionUrl: '/staffing',
          },
          {
            recipientUserId: userId,
            type: 'CAPACITY_WARNING',
            severity: 'INFO',
            title: 'Leave Overlap Flagged for Kenji Sato',
            message: 'Approved annual leave next week overlaps PRJ-ORION active assignment (60%).',
            entityType: 'EMPLOYEE',
            entityId: empByCode.get('EMP-1005')!,
            actionUrl: '/capacity',
          },
        ],
      });
    }
  }

  const logCount = await client.activityLog.count();
  if (logCount === 0) {
    await client.activityLog.createMany({
      data: [
        {
          actorUserId: adminUserId,
          actorEmail: 'admin@staffora.io',
          actorRole: 'SUPER_ADMIN',
          action: 'SYSTEM_SEED_COMPLETED',
          entityType: 'ORGANIZATION',
          summary: 'Initialized Staffora Spatial Enterprise database with 6 departments, 28 employees, 6 projects, and live capacity ledger.',
          requestId: 'seed-init-001',
        },
        {
          actorUserId: userByEmail.get('resource@staffora.io')!,
          actorEmail: 'resource@staffora.io',
          actorRole: 'RESOURCE_MANAGER',
          action: 'STAFFING_REQUEST_REJECTED',
          entityType: 'STAFFING_REQUEST',
          summary: 'Rejected REQ-2026-0004 to prevent 135% overallocation on Tariq Al-Mansoor.',
          requestId: 'seed-init-002',
        },
        {
          actorUserId: userByEmail.get('pm@staffora.io')!,
          actorEmail: 'pm@staffora.io',
          actorRole: 'PROJECT_MANAGER',
          action: 'STAFFING_REQUEST_CREATED',
          entityType: 'STAFFING_REQUEST',
          summary: 'Submitted REQ-2026-0001 requesting Budi Santoso (40%) for PRJ-VELA.',
          requestId: 'seed-init-003',
        },
      ],
    });
  }

  return {
    departments: deptByCode.size,
    employees: empByCode.size,
    skills: skillByName.size,
    projects: projByCode.size,
    users: userByEmail.size,
  };
}

// Execute when run directly via `tsx prisma/seed.ts`
const isDirectRun =
  process.argv[1]?.endsWith('seed.ts') || process.argv[1]?.endsWith('seed.js');

if (isDirectRun) {
  seedDatabase(prisma)
    .then((summary) => {
      console.log('Seed completed successfully:', summary);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
