import type {
  HydratedWorkforceEmployee,
  SpatialVec3,
  WorkforceDepartmentRecord,
  WorkforceProjectRecord,
  WorkforceTeamRecord,
} from '@staffora/shared';
import type { UniverseCameraLevel } from '@/stores/workforceStore';

export interface LayoutDepartmentNode {
  readonly department: WorkforceDepartmentRecord;
  readonly center: SpatialVec3;
  readonly radius: number;
  readonly employeeCount: number;
  readonly teamCount: number;
  readonly avgWorkloadPct: number;
  readonly availableCount: number;
  readonly overallocatedCount: number;
  readonly topSkills: readonly { readonly name: string; readonly count: number }[];
}

export interface LayoutTeamNode {
  readonly team: WorkforceTeamRecord;
  readonly center: SpatialVec3;
  readonly radius: number;
  readonly employeeCount: number;
  readonly avgWorkloadPct: number;
}

export interface LayoutTeamLink {
  readonly id: string;
  readonly teamAId: string;
  readonly teamBId: string;
  readonly sharedProjectCount: number;
  readonly from: SpatialVec3;
  readonly to: SpatialVec3;
  readonly color: string;
}

export interface LayoutEmployeeNode {
  readonly employee: HydratedWorkforceEmployee;
  readonly position: SpatialVec3;
  readonly avatarHeight: number;
}

export interface LayoutProjectNode {
  readonly project: WorkforceProjectRecord;
  readonly position: SpatialVec3;
  readonly allocatedEmployeeCount: number;
}

export interface WorkforceUniverseLayout {
  readonly hubCenter: SpatialVec3;
  readonly hubRadius: number;
  readonly departments: readonly LayoutDepartmentNode[];
  readonly departmentMap: ReadonlyMap<string, LayoutDepartmentNode>;
  readonly teams: readonly LayoutTeamNode[];
  readonly teamMap: ReadonlyMap<string, LayoutTeamNode>;
  readonly teamLinks: readonly LayoutTeamLink[];
  readonly employees: readonly LayoutEmployeeNode[];
  readonly employeeMap: ReadonlyMap<string, LayoutEmployeeNode>;
  readonly projects: readonly LayoutProjectNode[];
  readonly projectMap: ReadonlyMap<string, LayoutProjectNode>;
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function computeWorkforceUniverseLayout(
  departments: readonly WorkforceDepartmentRecord[],
  teams: readonly WorkforceTeamRecord[],
  projects: readonly WorkforceProjectRecord[],
  employees: readonly HydratedWorkforceEmployee[],
): WorkforceUniverseLayout {
  const hubCenter: SpatialVec3 = { x: 0, y: 0, z: 0 };
  const hubRadius = 4.2;

  const totalCount = employees.length;
  const orbitRadius = totalCount > 700 ? 29.5 : totalCount > 250 ? 25.0 : 20.0;

  const empsByDept = new Map<string, HydratedWorkforceEmployee[]>();
  const empsByTeam = new Map<string, HydratedWorkforceEmployee[]>();
  const projectTeamSets = new Map<string, Set<string>>();
  const projectEmpCounts = new Map<string, number>();

  for (const emp of employees) {
    const dList = empsByDept.get(emp.departmentId);
    if (dList) dList.push(emp);
    else empsByDept.set(emp.departmentId, [emp]);

    const tList = empsByTeam.get(emp.teamId);
    if (tList) tList.push(emp);
    else empsByTeam.set(emp.teamId, [emp]);

    for (const alloc of emp.allocations) {
      projectEmpCounts.set(alloc.projectId, (projectEmpCounts.get(alloc.projectId) ?? 0) + 1);
      const tSet = projectTeamSets.get(alloc.projectId);
      if (tSet) tSet.add(emp.teamId);
      else projectTeamSets.set(alloc.projectId, new Set([emp.teamId]));
    }
  }

  const teamsByDept = new Map<string, WorkforceTeamRecord[]>();
  for (const team of teams) {
    const arr = teamsByDept.get(team.departmentId);
    if (arr) arr.push(team);
    else teamsByDept.set(team.departmentId, [team]);
  }

  const layoutDepartments: LayoutDepartmentNode[] = [];
  const departmentMap = new Map<string, LayoutDepartmentNode>();
  const layoutTeams: LayoutTeamNode[] = [];
  const teamMap = new Map<string, LayoutTeamNode>();
  const layoutEmployees: LayoutEmployeeNode[] = [];
  const employeeMap = new Map<string, LayoutEmployeeNode>();

  const deptCount = Math.max(1, departments.length);

  departments.forEach((dept, idx) => {
    const deptEmps = empsByDept.get(dept.id) ?? [];
    const deptTeams = teamsByDept.get(dept.id) ?? [];
    const angle = (idx / deptCount) * Math.PI * 2 - Math.PI / 2;

    // Department zone radius scales cleanly with headcount so sizes are visually comparable
    const radius = Math.min(11.8, Math.max(4.8, Math.sqrt(Math.max(1, deptEmps.length)) * 1.15 + 2.2));
    const center: SpatialVec3 = {
      x: Number((Math.cos(angle) * orbitRadius).toFixed(2)),
      y: 0,
      z: Number((Math.sin(angle) * orbitRadius).toFixed(2)),
    };

    const avgWorkloadPct =
      deptEmps.length > 0
        ? Math.round(deptEmps.reduce((sum, e) => sum + e.workloadPct, 0) / deptEmps.length)
        : 0;
    const availableCount = deptEmps.filter((e) => e.visualState === 'AVAILABLE').length;
    const overallocatedCount = deptEmps.filter((e) => e.visualState === 'OVERALLOCATED').length;

    const skillCounts = new Map<string, number>();
    for (const e of deptEmps) {
      skillCounts.set(e.primarySkill.name, (skillCounts.get(e.primarySkill.name) ?? 0) + 1);
    }
    const topSkills = Array.from(skillCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => ({ name, count }));

    const deptNode: LayoutDepartmentNode = {
      department: dept,
      center,
      radius,
      employeeCount: deptEmps.length,
      teamCount: deptTeams.length,
      avgWorkloadPct,
      availableCount,
      overallocatedCount,
      topSkills,
    };
    layoutDepartments.push(deptNode);
    departmentMap.set(dept.id, deptNode);

    // Position Team Clusters neatly inside the Department Zone
    const tCount = Math.max(1, deptTeams.length);
    const teamOrbit = tCount === 1 ? 0 : radius * 0.44;

    deptTeams.forEach((team, tIdx) => {
      const teamEmps = empsByTeam.get(team.id) ?? [];
      const tAngle = angle + (tIdx / tCount) * Math.PI * 2 + 0.35;
      const tCenter: SpatialVec3 = {
        x: Number((center.x + Math.cos(tAngle) * teamOrbit).toFixed(2)),
        y: 0,
        z: Number((center.z + Math.sin(tAngle) * teamOrbit).toFixed(2)),
      };
      const tRadius = Math.min(
        radius * 0.48,
        Math.max(1.9, Math.sqrt(Math.max(1, teamEmps.length)) * 0.72 + 0.9),
      );
      const teamAvg =
        teamEmps.length > 0
          ? Math.round(teamEmps.reduce((s, e) => s + e.workloadPct, 0) / teamEmps.length)
          : 0;

      const teamNode: LayoutTeamNode = {
        team,
        center: tCenter,
        radius: tRadius,
        employeeCount: teamEmps.length,
        avgWorkloadPct: teamAvg,
      };
      layoutTeams.push(teamNode);
      teamMap.set(team.id, teamNode);

      // Arrange employees deterministically inside their Team Cluster
      teamEmps.forEach((emp, eIdx) => {
        const rNorm = Math.sqrt((eIdx + 0.5) / Math.max(1, teamEmps.length));
        const theta = eIdx * GOLDEN_ANGLE + tIdx * 1.1;
        const localR = rNorm * Math.max(0.55, tRadius - 0.42);
        const pos: SpatialVec3 = {
          x: Number((tCenter.x + Math.cos(theta) * localR).toFixed(2)),
          y: 0,
          z: Number((tCenter.z + Math.sin(theta) * localR).toFixed(2)),
        };

        // Subtle height differentiation encodes workload & seniority while preserving avatar proportion
        const seniorityBoost =
          emp.seniority === 'Director' || emp.seniority === 'Principal'
            ? 0.28
            : emp.seniority === 'Staff'
              ? 0.16
              : emp.seniority === 'Senior'
                ? 0.08
                : 0;
        const avatarHeight = Number(
          (0.85 + Math.min(1.3, emp.workloadPct / 100) * 0.55 + seniorityBoost).toFixed(2),
        );

        const empNode: LayoutEmployeeNode = {
          employee: emp,
          position: pos,
          avatarHeight,
        };
        layoutEmployees.push(empNode);
        employeeMap.set(emp.id, empNode);
      });
    });
  });

  // Compute cross-team relationship links based on shared active projects
  const teamPairCounts = new Map<string, { a: string; b: string; count: number; color: string }>();
  for (const [projId, teamSet] of projectTeamSets.entries()) {
    const proj = projects.find((p) => p.id === projId);
    const list = Array.from(teamSet).sort();
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!;
        const b = list[j]!;
        const key = `${a}__${b}`;
        const existing = teamPairCounts.get(key);
        if (existing) existing.count += 1;
        else teamPairCounts.set(key, { a, b, count: 1, color: proj?.accentColor ?? '#25D9E8' });
      }
    }
  }

  const teamLinks: LayoutTeamLink[] = [];
  for (const [key, pair] of teamPairCounts.entries()) {
    const tA = teamMap.get(pair.a);
    const tB = teamMap.get(pair.b);
    if (!tA || !tB) continue;
    teamLinks.push({
      id: key,
      teamAId: pair.a,
      teamBId: pair.b,
      sharedProjectCount: pair.count,
      from: tA.center,
      to: tB.center,
      color: pair.color,
    });
  }

  // Elevated Orbital Project Constellation Hubs
  const layoutProjects: LayoutProjectNode[] = projects.map((project, idx) => {
    const sponsorDept = departmentMap.get(project.departmentId);
    const angle = (idx / Math.max(1, projects.length)) * Math.PI * 2 + 0.4;
    const baseR = orbitRadius * 0.56;
    const px = sponsorDept ? sponsorDept.center.x * 0.58 : Math.cos(angle) * baseR;
    const pz = sponsorDept ? sponsorDept.center.z * 0.58 : Math.sin(angle) * baseR;
    const py = 11.8 + (idx % 3) * 1.4;
    return {
      project,
      position: { x: Number(px.toFixed(2)), y: py, z: Number(pz.toFixed(2)) },
      allocatedEmployeeCount: projectEmpCounts.get(project.id) ?? 0,
    };
  });
  const projectMap = new Map(layoutProjects.map((p) => [p.project.id, p]));

  return {
    hubCenter,
    hubRadius,
    departments: layoutDepartments,
    departmentMap,
    teams: layoutTeams,
    teamMap,
    teamLinks,
    employees: layoutEmployees,
    employeeMap,
    projects: layoutProjects,
    projectMap,
  };
}

export function computeCameraPoseForLevel(
  level: UniverseCameraLevel,
  entityId: string | undefined,
  layout: WorkforceUniverseLayout,
): { position: SpatialVec3; target: SpatialVec3 } {
  const scaleFactor = layout.employees.length > 700 ? 1.32 : layout.employees.length > 250 ? 1.15 : 1;

  if (level === 'DEPARTMENT' && entityId) {
    const dept = layout.departmentMap.get(entityId);
    if (dept) {
      const dist = Math.max(12.5, dept.radius * 2.15);
      // Orient camera gently outward from center so central hub stays visible in background
      const mag = Math.hypot(dept.center.x, dept.center.z) || 1;
      const nx = dept.center.x / mag;
      const nz = dept.center.z / mag;
      return {
        target: { x: dept.center.x, y: 0.8, z: dept.center.z },
        position: {
          x: dept.center.x + nx * dist * 0.85 + nz * dist * 0.32,
          y: Math.max(10.5, dept.radius * 1.45),
          z: dept.center.z + nz * dist * 0.85 - nx * dist * 0.32,
        },
      };
    }
  }

  if (level === 'TEAM' && entityId) {
    const team = layout.teamMap.get(entityId);
    if (team) {
      const dist = Math.max(8.2, team.radius * 2.45);
      return {
        target: { x: team.center.x, y: 0.8, z: team.center.z },
        position: {
          x: team.center.x + dist * 0.65,
          y: Math.max(6.8, team.radius * 1.8),
          z: team.center.z + dist * 0.78,
        },
      };
    }
  }

  if (level === 'EMPLOYEE' && entityId) {
    const emp = layout.employeeMap.get(entityId);
    if (emp) {
      return {
        target: { x: emp.position.x, y: emp.avatarHeight * 0.72, z: emp.position.z },
        position: {
          x: emp.position.x + 4.4,
          y: emp.avatarHeight + 3.6,
          z: emp.position.z + 5.6,
        },
      };
    }
  }

  return {
    target: { x: 0, y: 1.4, z: 0 },
    position: { x: 0, y: 29 * scaleFactor, z: 44 * scaleFactor },
  };
}
