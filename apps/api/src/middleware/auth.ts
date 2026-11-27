import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { PermissionCode, RoleCode } from '@staffora/shared';
import { env } from '../config/env.js';
import { Errors } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

export interface PrincipalContext {
  userId: string;
  email: string;
  fullName: string;
  roles: RoleCode[];
  permissions: PermissionCode[];
  employeeId: string | null;
  departmentId: string | null;
  scopedDepartmentIds: string[];
}

export interface AuthenticatedRequest extends Request {
  principal: PrincipalContext;
}

interface AccessTokenPayload {
  sub: string;
  email: string;
  roles: RoleCode[];
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
}

export async function loadPrincipalContext(userId: string): Promise<PrincipalContext | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      employee: true,
      userRoles: {
        include: {
          role: {
            include: {
              rolePermissions: {
                include: { permission: true },
              },
            },
          },
        },
      },
    },
  });

  if (!user || user.deletedAt || user.status !== 'ACTIVE') {
    return null;
  }

  const roles = user.userRoles.map((ur) => ur.role.code as RoleCode);
  const permSet = new Set<PermissionCode>();
  const scopedDeptIds: string[] = [];

  for (const ur of user.userRoles) {
    if (ur.scopeDepartmentId) scopedDeptIds.push(ur.scopeDepartmentId);
    for (const rp of ur.role.rolePermissions) {
      permSet.add(rp.permission.code as PermissionCode);
    }
  }

  return {
    userId: user.id,
    email: user.email,
    fullName: user.fullName,
    roles,
    permissions: Array.from(permSet),
    employeeId: user.employee?.id ?? null,
    departmentId: user.employee?.departmentId ?? scopedDeptIds[0] ?? null,
    scopedDepartmentIds: scopedDeptIds,
  };
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.header('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(Errors.unauthorized('Missing or invalid Authorization Bearer token'));
    }
    const token = authHeader.slice(7).trim();
    let decoded: AccessTokenPayload;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      return next(Errors.unauthorized('Access token is invalid or expired'));
    }

    const principal = await loadPrincipalContext(decoded.sub);
    if (!principal) {
      return next(Errors.unauthorized('Account is inactive or no longer exists'));
    }

    (req as AuthenticatedRequest).principal = principal;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requirePermission(...required: PermissionCode[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const principal = (req as AuthenticatedRequest).principal;
    if (!principal) {
      return next(Errors.unauthorized());
    }
    if (principal.roles.includes('SUPER_ADMIN')) {
      return next();
    }
    const hasAll = required.every((perm) => principal.permissions.includes(perm));
    if (!hasAll) {
      return next(
        Errors.forbidden(`Missing required permission: ${required.join(', ')}`),
      );
    }
    return next();
  };
}

export function requireAnyPermission(...allowed: PermissionCode[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const principal = (req as AuthenticatedRequest).principal;
    if (!principal) return next(Errors.unauthorized());
    if (principal.roles.includes('SUPER_ADMIN')) return next();
    const hasAny = allowed.some((perm) => principal.permissions.includes(perm));
    if (!hasAny) {
      return next(Errors.forbidden(`Requires one of: ${allowed.join(', ')}`));
    }
    return next();
  };
}

export function requireRole(...roles: RoleCode[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const principal = (req as AuthenticatedRequest).principal;
    if (!principal) return next(Errors.unauthorized());
    if (!roles.some((r) => principal.roles.includes(r))) {
      return next(Errors.forbidden(`Requires role: ${roles.join(' or ')}`));
    }
    return next();
  };
}
