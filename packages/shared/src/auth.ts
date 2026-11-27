export type RoleCode =
  | 'SUPER_ADMIN'
  | 'HR_ADMIN'
  | 'RESOURCE_MANAGER'
  | 'PROJECT_MANAGER'
  | 'DEPARTMENT_MANAGER'
  | 'EMPLOYEE';

export type PermissionCode =
  | 'dashboard:read'
  | 'spatial:read'
  | 'employees:read'
  | 'employees:write'
  | 'employees:delete'
  | 'departments:read'
  | 'departments:write'
  | 'departments:delete'
  | 'skills:read'
  | 'skills:write'
  | 'skills:verify'
  | 'skills:map_self'
  | 'capacity:read'
  | 'capacity:write'
  | 'projects:read'
  | 'projects:write'
  | 'projects:delete'
  | 'allocations:read'
  | 'allocations:write'
  | 'allocations:override'
  | 'conflicts:read'
  | 'conflicts:resolve'
  | 'staffing:read'
  | 'staffing:create'
  | 'staffing:review'
  | 'staffing:approve'
  | 'ai:query'
  | 'analytics:read'
  | 'analytics:export'
  | 'notifications:read'
  | 'audit:read'
  | 'settings:read'
  | 'settings:write'
  | 'users:manage';

export const ROLE_META: Record<
  RoleCode,
  { readonly name: string; readonly description: string; readonly colorHex: string }
> = {
  SUPER_ADMIN: {
    name: 'Super Admin',
    description: 'Full platform control across users, roles, settings, workforce, and allocations.',
    colorHex: '#8B7CFF',
  },
  HR_ADMIN: {
    name: 'HR Admin',
    description: 'Manages employees, departments, teams, skills, schedules, and leaves.',
    colorHex: '#43D9FF',
  },
  RESOURCE_MANAGER: {
    name: 'Resource Manager',
    description: 'Oversees capacity planning, allocations, conflict resolution, and staffing approvals.',
    colorHex: '#31D6A0',
  },
  PROJECT_MANAGER: {
    name: 'Project Manager',
    description: 'Manages projects, staffing requirements, and submits staffing requests.',
    colorHex: '#FFBE5C',
  },
  DEPARTMENT_MANAGER: {
    name: 'Department Manager',
    description: 'Monitors department capacity, verifies skills, and reviews department staffing.',
    colorHex: '#60A5FA',
  },
  EMPLOYEE: {
    name: 'Employee',
    description: 'Views own profile, skills, assignments, schedule, and notifications.',
    colorHex: '#91A0B7',
  },
};

export const ROLE_PERMISSIONS: Record<RoleCode, readonly PermissionCode[]> = {
  SUPER_ADMIN: [
    'dashboard:read',
    'spatial:read',
    'employees:read',
    'employees:write',
    'employees:delete',
    'departments:read',
    'departments:write',
    'departments:delete',
    'skills:read',
    'skills:write',
    'skills:verify',
    'skills:map_self',
    'capacity:read',
    'capacity:write',
    'projects:read',
    'projects:write',
    'projects:delete',
    'allocations:read',
    'allocations:write',
    'allocations:override',
    'conflicts:read',
    'conflicts:resolve',
    'staffing:read',
    'staffing:create',
    'staffing:review',
    'staffing:approve',
    'ai:query',
    'analytics:read',
    'analytics:export',
    'notifications:read',
    'audit:read',
    'settings:read',
    'settings:write',
    'users:manage',
  ],
  HR_ADMIN: [
    'dashboard:read',
    'spatial:read',
    'employees:read',
    'employees:write',
    'employees:delete',
    'departments:read',
    'departments:write',
    'departments:delete',
    'skills:read',
    'skills:write',
    'skills:verify',
    'capacity:read',
    'capacity:write',
    'projects:read',
    'allocations:read',
    'conflicts:read',
    'staffing:read',
    'ai:query',
    'analytics:read',
    'analytics:export',
    'notifications:read',
    'audit:read',
    'settings:read',
  ],
  RESOURCE_MANAGER: [
    'dashboard:read',
    'spatial:read',
    'employees:read',
    'departments:read',
    'skills:read',
    'skills:verify',
    'capacity:read',
    'capacity:write',
    'projects:read',
    'allocations:read',
    'allocations:write',
    'allocations:override',
    'conflicts:read',
    'conflicts:resolve',
    'staffing:read',
    'staffing:create',
    'staffing:review',
    'staffing:approve',
    'ai:query',
    'analytics:read',
    'analytics:export',
    'notifications:read',
    'audit:read',
    'settings:read',
  ],
  PROJECT_MANAGER: [
    'dashboard:read',
    'spatial:read',
    'employees:read',
    'departments:read',
    'skills:read',
    'capacity:read',
    'projects:read',
    'projects:write',
    'allocations:read',
    'conflicts:read',
    'staffing:read',
    'staffing:create',
    'ai:query',
    'analytics:read',
    'analytics:export',
    'notifications:read',
  ],
  DEPARTMENT_MANAGER: [
    'dashboard:read',
    'spatial:read',
    'employees:read',
    'departments:read',
    'skills:read',
    'skills:verify',
    'capacity:read',
    'capacity:write',
    'projects:read',
    'allocations:read',
    'conflicts:read',
    'conflicts:resolve',
    'staffing:read',
    'staffing:review',
    'staffing:approve',
    'ai:query',
    'analytics:read',
    'notifications:read',
  ],
  EMPLOYEE: [
    'dashboard:read',
    'spatial:read',
    'employees:read',
    'departments:read',
    'skills:read',
    'skills:map_self',
    'capacity:read',
    'projects:read',
    'allocations:read',
    'notifications:read',
  ],
};

export interface AuthUserDTO {
  readonly id: string;
  readonly email: string;
  readonly fullName: string;
  readonly status: string;
  readonly roles: readonly RoleCode[];
  readonly permissions: readonly PermissionCode[];
  readonly employeeId: string | null;
  readonly departmentId: string | null;
  readonly preferences: Record<string, unknown>;
}
