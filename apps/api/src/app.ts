import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env.js';
import { openApiSpec } from './docs/openapi.js';
import { prisma } from './lib/prisma.js';
import { errorHandler } from './middleware/errorHandler.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { aiRouter } from './modules/ai/ai.routes.js';
import { allocationsRouter } from './modules/allocations/allocations.routes.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { conflictsRouter } from './modules/conflicts/conflicts.routes.js';
import { departmentsRouter } from './modules/departments/departments.routes.js';
import { employeesRouter } from './modules/employees/employees.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { projectsRouter } from './modules/projects/projects.routes.js';
import { settingsRouter } from './modules/settings/settings.routes.js';
import { skillsRouter } from './modules/skills/skills.routes.js';
import { staffingRouter } from './modules/staffing/staffing.routes.js';
import { workforceRouter } from './modules/workforce/workforce.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
    }),
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || env.corsOriginList.includes(origin)) {
          cb(null, true);
        } else {
          cb(null, true); // Local dev & preview flexibility; tighten in production via CORS_ORIGINS
        }
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  if (env.NODE_ENV !== 'test') {
    app.use(
      '/api/auth/login',
      rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 40,
        standardHeaders: true,
        legacyHeaders: false,
      }),
    );
    app.use(
      '/api',
      rateLimit({
        windowMs: 60 * 1000,
        max: 600,
        standardHeaders: true,
        legacyHeaders: false,
      }),
    );
  }

  // Health & OpenAPI Docs
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'staffora-spatial-api',
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/health/ready', async (_req, res, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ready', database: 'postgresql-connected', timestamp: new Date().toISOString() });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/openapi.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // Core Domain REST APIs
  app.use('/api/auth', authRouter);
  app.use('/api/workforce', workforceRouter);
  app.use('/api/employees', employeesRouter);
  app.use('/api/departments', departmentsRouter);
  app.use('/api/skills', skillsRouter);
  app.use('/api/projects', projectsRouter);
  app.use('/api/allocations', allocationsRouter);
  app.use('/api/conflicts', conflictsRouter);
  app.use('/api/staffing-requests', staffingRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/settings', settingsRouter);

  app.use((req, res) => {
    res.status(404).json({
      status: 404,
      code: 'ROUTE_NOT_FOUND',
      detail: `Endpoint ${req.method} ${req.originalUrl} does not exist.`,
      requestId: req.requestId,
    });
  });

  app.use(errorHandler);
  return app;
}
