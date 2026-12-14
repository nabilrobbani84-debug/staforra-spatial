import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { recordActivityLog } from '../../lib/audit.js';
import { Errors } from '../../lib/errors.js';
import { prisma } from '../../lib/prisma.js';
import {
  loadPrincipalContext,
  requireAuth,
  signAccessToken,
  type AuthenticatedRequest,
} from '../../middleware/auth.js';
import { asyncHandler } from '../../middleware/errorHandler.js';

export const authRouter = Router();

const REFRESH_COOKIE_NAME = 'staffora_rt';

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function shouldUseSecureCookie(req: Request): boolean {
  if (env.COOKIE_SECURE === 'true') return true;
  if (env.COOKIE_SECURE === 'false') return false;
  return req.secure || req.get('x-forwarded-proto') === 'https';
}

function setRefreshCookie(req: Request, res: Response, rawToken: string) {
  res.cookie(REFRESH_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(req),
    path: '/api/auth',
    maxAge: env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(req: Request, res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(req),
    path: '/api/auth',
  });
}

const loginSchema = z.object({
  email: z.string().email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(6),
});

const registerSchema = z.object({
  email: z.string().email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  fullName: z.string().trim().min(2).max(120),
});

async function issueSessionTokens(
  userId: string,
  userAgent: string | undefined,
  ipAddress: string | undefined,
  tokenFamilyId?: string,
) {
  const principal = await loadPrincipalContext(userId);
  if (!principal) throw Errors.unauthorized('Account inactive');

  const rawRefresh = crypto.randomBytes(48).toString('hex');
  const familyId = tokenFamilyId ?? crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.authSession.create({
    data: {
      userId,
      tokenFamilyId: familyId,
      refreshTokenHash: hashToken(rawRefresh),
      userAgent: userAgent ?? null,
      ipAddress: ipAddress ?? null,
      expiresAt,
    },
  });

  const accessToken = signAccessToken({
    sub: principal.userId,
    email: principal.email,
    roles: principal.roles,
  });

  return { principal, accessToken, rawRefresh };
}

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const body = registerSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email: body.email } });
    if (existing) {
      throw Errors.conflict('An account with this email already exists.');
    }

    const employeeRole = await prisma.role.findUnique({ where: { code: 'EMPLOYEE' } });
    if (!employeeRole) {
      throw Errors.badRequest('System roles are not initialized.');
    }

    const passwordHash = await bcrypt.hash(body.password, 10);
    const user = await prisma.user.create({
      data: {
        email: body.email,
        fullName: body.fullName,
        passwordHash,
        status: 'ACTIVE',
        userRoles: {
          create: { roleId: employeeRole.id },
        },
      },
    });

    const { principal, accessToken, rawRefresh } = await issueSessionTokens(
      user.id,
      req.header('user-agent'),
      req.ip,
    );

    await recordActivityLog(prisma, {
      principal,
      action: 'AUTH_REGISTER',
      entityType: 'USER',
      entityId: user.id,
      summary: `Registered new EMPLOYEE account for ${user.email}`,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    setRefreshCookie(req, res, rawRefresh);
    return res.status(201).json({
      data: {
        user: {
          id: principal.userId,
          email: principal.email,
          fullName: principal.fullName,
          status: 'ACTIVE',
          roles: principal.roles,
          permissions: principal.permissions,
          employeeId: principal.employeeId,
          departmentId: principal.departmentId,
          preferences: {},
        },
        accessToken,
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user || user.deletedAt) {
      throw Errors.unauthorized('Invalid email or password.');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw Errors.locked('Account temporarily locked due to repeated failed sign-in attempts.');
    }

    const ok = await bcrypt.compare(body.password, user.passwordHash);
    if (!ok) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= 6;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          lockedUntil: shouldLock ? new Date(Date.now() + 15 * 60 * 1000) : null,
        },
      });
      await recordActivityLog(prisma, {
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'USER',
        entityId: user.id,
        summary: `Failed sign-in attempt for ${user.email}`,
        ipAddress: req.ip,
        requestId: req.requestId,
      });
      throw Errors.unauthorized('Invalid email or password.');
    }

    if (user.status !== 'ACTIVE') {
      throw Errors.forbidden('Account is not active. Please contact your administrator.');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() },
    });

    const { principal, accessToken, rawRefresh } = await issueSessionTokens(
      user.id,
      req.header('user-agent'),
      req.ip,
    );

    await recordActivityLog(prisma, {
      principal,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'USER',
      entityId: user.id,
      summary: `${user.email} signed in successfully`,
      ipAddress: req.ip,
      requestId: req.requestId,
    });

    setRefreshCookie(req, res, rawRefresh);
    return res.json({
      data: {
        user: {
          id: principal.userId,
          email: principal.email,
          fullName: principal.fullName,
          status: user.status,
          roles: principal.roles,
          permissions: principal.permissions,
          employeeId: principal.employeeId,
          departmentId: principal.departmentId,
          preferences: (user.preferencesJson as Record<string, unknown>) ?? {},
        },
        accessToken,
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

authRouter.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const rawCookie = (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ?? '';
    if (!rawCookie) {
      throw Errors.unauthorized('Refresh session cookie missing.');
    }

    const tokenHash = hashToken(rawCookie);
    const session = await prisma.authSession.findUnique({ where: { refreshTokenHash: tokenHash } });
    if (!session) {
      clearRefreshCookie(req, res);
      throw Errors.unauthorized('Refresh session not found.');
    }

    // Token reuse detection
    if (session.consumedAt || session.revokedAt) {
      await prisma.authSession.updateMany({
        where: { tokenFamilyId: session.tokenFamilyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      clearRefreshCookie(req, res);
      throw Errors.unauthorized('Refresh token reuse detected. Session family revoked.');
    }

    if (session.expiresAt < new Date()) {
      clearRefreshCookie(req, res);
      throw Errors.unauthorized('Refresh session expired.');
    }

    await prisma.authSession.update({
      where: { id: session.id },
      data: { consumedAt: new Date() },
    });

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || user.status !== 'ACTIVE') {
      clearRefreshCookie(req, res);
      throw Errors.unauthorized('Account inactive.');
    }

    const { principal, accessToken, rawRefresh } = await issueSessionTokens(
      user.id,
      req.header('user-agent'),
      req.ip,
      session.tokenFamilyId,
    );

    setRefreshCookie(req, res, rawRefresh);
    return res.json({
      data: {
        user: {
          id: principal.userId,
          email: principal.email,
          fullName: principal.fullName,
          status: user.status,
          roles: principal.roles,
          permissions: principal.permissions,
          employeeId: principal.employeeId,
          departmentId: principal.departmentId,
          preferences: (user.preferencesJson as Record<string, unknown>) ?? {},
        },
        accessToken,
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

authRouter.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawCookie = (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ?? '';
    if (rawCookie) {
      await prisma.authSession.updateMany({
        where: { refreshTokenHash: hashToken(rawCookie), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    clearRefreshCookie(req, res);
    return res.json({
      data: { loggedOut: true },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

authRouter.post(
  '/logout-all',
  requireAuth,
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    await prisma.authSession.updateMany({
      where: { userId: req.principal.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    clearRefreshCookie(req, res);
    return res.json({
      data: { revokedAll: true },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler<AuthenticatedRequest>(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.principal.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        preferencesJson: true,
        notificationPrefsJson: true,
        lastLoginAt: true,
      },
    });
    if (!user) throw Errors.unauthorized();

    return res.json({
      data: {
        id: req.principal.userId,
        email: req.principal.email,
        fullName: req.principal.fullName,
        status: user.status,
        roles: req.principal.roles,
        permissions: req.principal.permissions,
        employeeId: req.principal.employeeId,
        departmentId: req.principal.departmentId,
        preferences: (user.preferencesJson as Record<string, unknown>) ?? {},
        notificationPreferences: (user.notificationPrefsJson as Record<string, unknown>) ?? {},
        lastLoginAt: user.lastLoginAt,
      },
      meta: { requestId: req.requestId, timestamp: new Date().toISOString() },
    });
  }),
);
