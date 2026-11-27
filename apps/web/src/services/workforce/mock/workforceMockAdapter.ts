import type {
  ProficiencyLevel,
  WorkforceAllocationRecord,
  WorkforceDepartmentRecord,
  WorkforceEmployeeRecord,
  WorkforceProjectRecord,
  WorkforceSkillItem,
  WorkforceSnapshotPayload,
  WorkforceTeamRecord,
} from '@staffora/shared';

/**
 * STRICTLY ISOLATED MOCK ADAPTER (Phase 2 Pre-Backend).
 * Replaced transparently by REST /api/v1/spatial/universe + WebSocket adapter
 * in backend integration phases without touching 3D rendering or UI components.
 * Contains ZERO confidential PII (no compensation, personal phone, or private HR notes).
 */

const SKILL_CATALOG = [
  { skillId: 'sk-ts', name: 'TypeScript', category: 'Engineering', colorHex: '#38BDF8' },
  { skillId: 'sk-webgl', name: 'Three.js / WebGL', category: 'Spatial 3D', colorHex: '#7867FF' },
  { skillId: 'sk-react', name: 'React Architecture', category: 'Frontend', colorHex: '#25D9E8' },
  { skillId: 'sk-nest', name: 'NestJS / Node', category: 'Backend', colorHex: '#35C98A' },
  { skillId: 'sk-pg', name: 'PostgreSQL', category: 'Data', colorHex: '#60A5FA' },
  { skillId: 'sk-python', name: 'Python / ML', category: 'AI & ML', colorHex: '#A78BFA' },
  { skillId: 'sk-llm', name: 'AI Systems', category: 'AI & ML', colorHex: '#34D399' },
  { skillId: 'sk-k8s', name: 'Kubernetes', category: 'Cloud', colorHex: '#4E9BFF' },
  { skillId: 'sk-sec', name: 'Zero-Trust Security', category: 'Security', colorHex: '#FF5C75' },
  { skillId: 'sk-ux', name: 'Spatial UX Design', category: 'Design', colorHex: '#F472B6' },
  { skillId: 'sk-ds', name: 'Design Systems', category: 'Design', colorHex: '#C084FC' },
  { skillId: 'sk-pm', name: 'Enterprise Delivery', category: 'Product', colorHex: '#FFB84D' },
] as const;

const DEPARTMENTS: readonly WorkforceDepartmentRecord[] = [
  {
    id: 'dept-spatial',
    code: 'ENG-3D',
    name: 'Spatial Engineering',
    leadDisplayName: 'Elena Rostova',
    description: 'Real-time WebGL engines, custom GLSL shaders, and digital twin geometry pipelines.',
    accentColor: '#7867FF',
    sectorIndex: 0,
  },
  {
    id: 'dept-platform',
    code: 'ENG-PLAT',
    name: 'Core Platform',
    leadDisplayName: 'Marcus Vance',
    description: 'Distributed APIs, PostgreSQL telemetry ledgers, and low-latency event streams.',
    accentColor: '#25D9E8',
    sectorIndex: 1,
  },
  {
    id: 'dept-ai',
    code: 'AI-INT',
    name: 'Applied Intelligence',
    leadDisplayName: 'Dr. Priya Nair',
    description: 'Workforce matching models, conflict forecasting, and tool-grounded AI copilots.',
    accentColor: '#35C98A',
    sectorIndex: 2,
  },
  {
    id: 'dept-design',
    code: 'DES-SYS',
    name: 'Spatial Design',
    leadDisplayName: 'Sora Takahashi',
    description: 'Enterprise design systems, spatial interaction ergonomics, and motion direction.',
    accentColor: '#C084FC',
    sectorIndex: 3,
  },
  {
    id: 'dept-cloud',
    code: 'INF-CLD',
    name: 'Cloud & Security',
    leadDisplayName: 'Devon Brooks',
    description: 'Multi-region Kubernetes orchestration, RBAC compliance, and zero-trust resilience.',
    accentColor: '#4E9BFF',
    sectorIndex: 4,
  },
  {
    id: 'dept-delivery',
    code: 'PMO-ENT',
    name: 'Enterprise Delivery',
    leadDisplayName: 'Clara Lindqvist',
    description: 'Global client implementations, staffing governance, and capacity strategy.',
    accentColor: '#FFB84D',
    sectorIndex: 5,
  },
];

const TEAMS: readonly WorkforceTeamRecord[] = [
  { id: 'team-render', code: 'TM-RND', name: 'Render Core', departmentId: 'dept-spatial', focusArea: 'InstancedMesh & LOD', accentColor: '#7867FF' },
  { id: 'team-shaders', code: 'TM-SHD', name: 'Shader Lab', departmentId: 'dept-spatial', focusArea: 'GLSL & Postprocessing', accentColor: '#9E8CFF' },
  { id: 'team-api', code: 'TM-API', name: 'API Mesh', departmentId: 'dept-platform', focusArea: 'NestJS & Graph Contracts', accentColor: '#25D9E8' },
  { id: 'team-data', code: 'TM-DAT', name: 'Ledger Data', departmentId: 'dept-platform', focusArea: 'PostgreSQL & Analytics', accentColor: '#5EEAF6' },
  { id: 'team-realtime', code: 'TM-RTC', name: 'Realtime Sync', departmentId: 'dept-platform', focusArea: 'WebSockets & Event Bus', accentColor: '#0EA5E9' },
  { id: 'team-ml', code: 'TM-MLO', name: 'Matching Engine', departmentId: 'dept-ai', focusArea: 'Skill & Capacity Scoring', accentColor: '#35C98A' },
  { id: 'team-copilot', code: 'TM-COP', name: 'AI Copilots', departmentId: 'dept-ai', focusArea: 'Grounded Tool Agents', accentColor: '#6EE7B7' },
  { id: 'team-ux', code: 'TM-UXI', name: 'Spatial UX', departmentId: 'dept-design', focusArea: '3D Ergonomics & A11y', accentColor: '#C084FC' },
  { id: 'team-tokens', code: 'TM-DSG', name: 'Design Systems', departmentId: 'dept-design', focusArea: 'Tokens & Glass Primitives', accentColor: '#F472B6' },
  { id: 'team-sre', code: 'TM-SRE', name: 'Cloud SRE', departmentId: 'dept-cloud', focusArea: 'Kubernetes & Observability', accentColor: '#4E9BFF' },
  { id: 'team-sec', code: 'TM-SEC', name: 'AppSec & IAM', departmentId: 'dept-cloud', focusArea: 'RBAC & Audit Governance', accentColor: '#FF5C75' },
  { id: 'team-strat', code: 'TM-STR', name: 'Resource Strategy', departmentId: 'dept-delivery', focusArea: 'Enterprise Rollouts', accentColor: '#FFB84D' },
  { id: 'team-gov', code: 'TM-GOV', name: 'Staffing PMO', departmentId: 'dept-delivery', focusArea: 'Approvals & Risk', accentColor: '#F59E0B' },
];

const PROJECTS: readonly WorkforceProjectRecord[] = [
  {
    id: 'prj-orion',
    code: 'PRJ-ORION',
    name: 'Orion Digital Twin v3',
    departmentId: 'dept-spatial',
    priority: 'CRITICAL',
    status: 'ACTIVE',
    accentColor: '#7867FF',
    readinessPct: 88,
  },
  {
    id: 'prj-nexus',
    code: 'PRJ-NEXUS',
    name: 'Nexus Capacity Mesh',
    departmentId: 'dept-platform',
    priority: 'HIGH',
    status: 'ACTIVE',
    accentColor: '#25D9E8',
    readinessPct: 92,
  },
  {
    id: 'prj-aegis',
    code: 'PRJ-AEGIS',
    name: 'Aegis Zero-Trust Fabric',
    departmentId: 'dept-cloud',
    priority: 'CRITICAL',
    status: 'ACTIVE',
    accentColor: '#FF5C75',
    readinessPct: 76,
  },
  {
    id: 'prj-helios',
    code: 'PRJ-HELIOS',
    name: 'Helios Workforce AI',
    departmentId: 'dept-ai',
    priority: 'HIGH',
    status: 'ACTIVE',
    accentColor: '#35C98A',
    readinessPct: 84,
  },
  {
    id: 'prj-lumina',
    code: 'PRJ-LUMINA',
    name: 'Lumina Design System 2',
    departmentId: 'dept-design',
    priority: 'MEDIUM',
    status: 'ACTIVE',
    accentColor: '#C084FC',
    readinessPct: 95,
  },
];

const FIRST_NAMES = [
  'Elena', 'Marcus', 'Priya', 'Sora', 'Devon', 'Clara', 'Julian', 'Maya', 'Liam', 'Aria',
  'Noah', 'Zara', 'Mateo', 'Nadia', 'Lucas', 'Hana', 'Tariq', 'Freya', 'Owen', 'Camila',
  'Kieran', 'Amina', 'Soren', 'Leila', 'Ethan', 'Yuki', 'Victor', 'Ananya', 'Dante', 'Chloe',
  'Rohan', 'Isabella', 'Gideon', 'Mei', 'Caleb', 'Sofia', 'Nikhil', 'Maren', 'Theo', 'Layla',
  'Adrian', 'Keiko',
];

const LAST_NAMES = [
  'Rostova', 'Vance', 'Nair', 'Takahashi', 'Brooks', 'Lindqvist', 'Mercer', 'Lin', 'Chen',
  'Okafor', 'Alvarez', 'Kowalski', 'Patel', 'Haddad', 'Johansson', 'Silva', 'Kim', 'Novak',
  'Morales', 'Bennett', 'Kapur', 'Sato', 'Delgado', 'Ferreira', 'Adebayo', 'Bauer', 'Singh',
  'Moreau', 'Costa', 'Fischer', 'Reyes', 'Nakamura', 'Vargas', 'Volkov', 'Ibrahim', 'Park',
];

const DEPT_ROLES: Record<string, readonly string[]> = {
  'dept-spatial': ['Principal 3D Engineer', 'Senior WebGL Architect', 'GLSL Shader Specialist', 'Graphics Systems Engineer'],
  'dept-platform': ['Staff Backend Engineer', 'Distributed Systems Lead', 'Senior TypeScript Engineer', 'Database Reliability Engineer'],
  'dept-ai': ['Applied AI Architect', 'Senior ML Systems Engineer', 'Optimization Scientist', 'LLM Tooling Engineer'],
  'dept-design': ['Principal Spatial Designer', 'Staff Design Systems Lead', 'Motion Interaction Designer', 'Accessibility Architect'],
  'dept-cloud': ['Principal Cloud Architect', 'Senior Security Engineer', 'Kubernetes Platform SRE', 'IAM Compliance Specialist'],
  'dept-delivery': ['Director of Resource Ops', 'Senior Program Strategist', 'Enterprise Staffing Lead', 'Workforce Operations Analyst'],
};

const DEPT_SKILL_INDICES: Record<string, readonly number[]> = {
  'dept-spatial': [1, 0, 2, 10],
  'dept-platform': [0, 3, 4, 7],
  'dept-ai': [5, 6, 4, 0],
  'dept-design': [9, 10, 2, 1],
  'dept-cloud': [7, 8, 3, 4],
  'dept-delivery': [11, 4, 6, 9],
};

const LOCATIONS = [
  { location: 'San Francisco, US', timezone: 'America/Los_Angeles' },
  { location: 'New York, US', timezone: 'America/New_York' },
  { location: 'London, UK', timezone: 'Europe/London' },
  { location: 'Berlin, DE', timezone: 'Europe/Berlin' },
  { location: 'Singapore, SG', timezone: 'Asia/Singapore' },
  { location: 'Tokyo, JP', timezone: 'Asia/Tokyo' },
  { location: 'Toronto, CA', timezone: 'America/Toronto' },
] as const;

const SENIORITIES: readonly WorkforceEmployeeRecord['seniority'][] = [
  'Director',
  'Principal',
  'Staff',
  'Senior',
  'Senior',
  'Mid',
  'Mid',
  'Junior',
];

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export function generateMockWorkforceSnapshot(
  scalePreset: WorkforceSnapshotPayload['scalePreset'] = 'STANDARD',
): WorkforceSnapshotPayload {
  const targetCount =
    scalePreset === 'ENTERPRISE_1200' ? 1200 : scalePreset === 'ENTERPRISE_600' ? 600 : 84;
  const rand = createRng(20261127 + targetCount * 31);

  const employees: WorkforceEmployeeRecord[] = [];
  const allocations: WorkforceAllocationRecord[] = [];

  const teamsByDept = new Map<string, WorkforceTeamRecord[]>();
  for (const team of TEAMS) {
    const arr = teamsByDept.get(team.departmentId);
    if (arr) arr.push(team);
    else teamsByDept.set(team.departmentId, [team]);
  }

  // Asymmetric realistic department weights so department size comparison is visually meaningful
  const deptWeights = [0.19, 0.23, 0.16, 0.13, 0.16, 0.13];
  const deptCounts = deptWeights.map((w) => Math.max(6, Math.round(targetCount * w)));
  const currentSum = deptCounts.reduce((a, b) => a + b, 0);
  deptCounts[1] = (deptCounts[1] ?? 10) + (targetCount - currentSum);

  let empIdx = 1;
  let allocSeq = 1;

  for (let dIdx = 0; dIdx < DEPARTMENTS.length; dIdx++) {
    const dept = DEPARTMENTS[dIdx]!;
    const count = deptCounts[dIdx] ?? 10;
    const deptTeams = teamsByDept.get(dept.id) ?? [];
    const skillPool = DEPT_SKILL_INDICES[dept.id] ?? [0, 1, 2, 3];
    const rolePool = DEPT_ROLES[dept.id] ?? ['Senior Engineer'];

    for (let i = 0; i < count; i++) {
      const id = `emp-${String(empIdx).padStart(4, '0')}`;
      const employeeCode = `EMP-${String(1000 + empIdx)}`;

      let displayName: string;
      if (i === 0) {
        displayName = dept.leadDisplayName;
      } else {
        const fn = FIRST_NAMES[(empIdx * 7 + i * 3) % FIRST_NAMES.length]!;
        const ln = LAST_NAMES[(empIdx * 11 + dIdx * 5) % LAST_NAMES.length]!;
        displayName = empIdx <= 84 ? `${fn} ${ln}` : `${fn} ${ln} #${empIdx}`;
      }

      const team = deptTeams[i % deptTeams.length]!;
      const roleTitle = rolePool[i % rolePool.length]!;
      const seniority = i === 0 ? 'Director' : SENIORITIES[(i + Math.floor(rand() * 3)) % SENIORITIES.length]!;
      const loc = LOCATIONS[(empIdx + dIdx) % LOCATIONS.length]!;

      // Build 3-4 distinct skills with realistic proficiency distribution
      const skills: WorkforceSkillItem[] = [];
      const primaryCatalog = SKILL_CATALOG[skillPool[i % skillPool.length]!]!;
      const primaryProf = (
        seniority === 'Director' || seniority === 'Principal'
          ? 5
          : seniority === 'Staff'
            ? 4 + (rand() > 0.55 ? 1 : 0)
            : seniority === 'Senior'
              ? 3 + (rand() > 0.35 ? 1 : 0)
              : seniority === 'Mid'
                ? 2 + (rand() > 0.4 ? 1 : 0)
                : 1 + (rand() > 0.4 ? 1 : 0)
      ) as ProficiencyLevel;

      skills.push({
        ...primaryCatalog,
        proficiency: Math.min(5, Math.max(1, primaryProf)) as ProficiencyLevel,
        isPrimary: true,
        verified: rand() > 0.16,
      });

      const usedSkillIds = new Set<string>([primaryCatalog.skillId]);
      const extraCount = 2 + (rand() > 0.55 ? 1 : 0);
      for (let k = 0; k < extraCount; k++) {
        const catalogIdx =
          k === 0
            ? skillPool[(i + 1) % skillPool.length]!
            : Math.floor(rand() * SKILL_CATALOG.length);
        const sk = SKILL_CATALOG[catalogIdx]!;
        if (usedSkillIds.has(sk.skillId)) continue;
        usedSkillIds.add(sk.skillId);
        const prof = Math.min(
          5,
          Math.max(1, Math.round(primaryProf - 1 + (rand() > 0.72 ? 1 : 0))),
        ) as ProficiencyLevel;
        skills.push({
          ...sk,
          proficiency: prof,
          isPrimary: false,
          verified: rand() > 0.3,
        });
      }

      const onLeave = rand() > 0.965;
      const leaveHours = !onLeave && rand() > 0.88 ? 8 : 0;

      employees.push({
        id,
        employeeCode,
        displayName,
        departmentId: dept.id,
        teamId: team.id,
        roleTitle,
        seniority,
        location: loc.location,
        timezone: loc.timezone,
        baseWeeklyHours: 40,
        leaveHours,
        onLeave,
        skills,
      });

      // Realistic workload distribution across all 5 visual intelligence bands:
      // Cyan (Available <=40), Green (Sufficient 41-75), Purple (Allocated 76-90), Amber (Nearing 91-100), Red (Over >100)
      const bandRoll = rand();
      const homeProj = PROJECTS.find((p) => p.departmentId === dept.id) ?? PROJECTS[0]!;
      const crossProj = PROJECTS[(dIdx + 1 + (i % 3)) % PROJECTS.length]!;

      if (!onLeave) {
        if (bandRoll < 0.17) {
          // Available (0–35%)
          if (rand() > 0.38) {
            allocations.push({
              id: `alloc-${allocSeq++}`,
              employeeId: id,
              projectId: homeProj.id,
              roleOnProject: roleTitle,
              allocationPct: Math.round(15 + rand() * 20),
              startDate: '2026-11-01',
              endDate: '2027-02-28',
            });
          }
        } else if (bandRoll < 0.48) {
          // Sufficient capacity (45–75%)
          allocations.push({
            id: `alloc-${allocSeq++}`,
            employeeId: id,
            projectId: homeProj.id,
            roleOnProject: roleTitle,
            allocationPct: Math.round(45 + rand() * 28),
            startDate: '2026-10-15',
            endDate: '2027-03-31',
          });
        } else if (bandRoll < 0.75) {
          // Allocated (78–90%) across 1–2 projects
          const p1 = Math.round(50 + rand() * 15);
          const p2 = Math.round(25 + rand() * 10);
          allocations.push({
            id: `alloc-${allocSeq++}`,
            employeeId: id,
            projectId: homeProj.id,
            roleOnProject: roleTitle,
            allocationPct: p1,
            startDate: '2026-10-01',
            endDate: '2027-04-15',
          });
          allocations.push({
            id: `alloc-${allocSeq++}`,
            employeeId: id,
            projectId: crossProj.id,
            roleOnProject: 'Cross-Team Advisor',
            allocationPct: p2,
            startDate: '2026-11-10',
            endDate: '2027-01-31',
          });
        } else if (bandRoll < 0.89) {
          // Nearing capacity (92–100%)
          allocations.push({
            id: `alloc-${allocSeq++}`,
            employeeId: id,
            projectId: homeProj.id,
            roleOnProject: roleTitle,
            allocationPct: 65,
            startDate: '2026-10-01',
            endDate: '2027-03-15',
          });
          allocations.push({
            id: `alloc-${allocSeq++}`,
            employeeId: id,
            projectId: crossProj.id,
            roleOnProject: 'Delivery Contributor',
            allocationPct: Math.round(28 + rand() * 7),
            startDate: '2026-11-01',
            endDate: '2027-02-20',
          });
        } else {
          // Overallocated (108–135%)
          allocations.push({
            id: `alloc-${allocSeq++}`,
            employeeId: id,
            projectId: homeProj.id,
            roleOnProject: roleTitle,
            allocationPct: 75,
            startDate: '2026-10-01',
            endDate: '2027-03-31',
          });
          allocations.push({
            id: `alloc-${allocSeq++}`,
            employeeId: id,
            projectId: crossProj.id,
            roleOnProject: 'Escalated Specialist',
            allocationPct: Math.round(35 + rand() * 25),
            startDate: '2026-11-01',
            endDate: '2027-01-31',
          });
        }
      }

      empIdx++;
    }
  }

  return {
    sourceMode: 'MOCK_ADAPTER',
    scalePreset,
    generatedAt: new Date().toISOString(),
    orgName: 'Staffora Global Enterprise',
    departments: DEPARTMENTS,
    teams: TEAMS,
    projects: PROJECTS,
    employees,
    allocations,
  };
}
