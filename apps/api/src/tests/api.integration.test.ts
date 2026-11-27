import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '.env.test'), override: true });

import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedDatabase } from '../../prisma/seed.js';
import { createApp } from '../app.js';
import { prisma } from '../lib/prisma.js';

const app = createApp();

let adminToken = '';
let employeeToken = '';
let pmToken = '';
let rmToken = '';

beforeAll(async () => {
  await seedDatabase(prisma);

  const login = async (email: string) => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'Staffora2026!' });
    expect(res.status).toBe(200);
    return res.body.data.accessToken as string;
  };

  adminToken = await login('admin@staffora.io');
  employeeToken = await login('employee@staffora.io');
  pmToken = await login('pm@staffora.io');
  rmToken = await login('resource@staffora.io');
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('STAFFORA SPATIAL Backend Integration Suite', () => {
  it('GET /api/health and /api/health/ready return healthy PostgreSQL readiness', async () => {
    const live = await request(app).get('/api/health');
    expect(live.status).toBe(200);
    expect(live.body.status).toBe('ok');

    const ready = await request(app).get('/api/health/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.database).toBe('postgresql-connected');
  });

  it('enforces authentication (401) and RBAC authorization (403) on backend', async () => {
    const unauth = await request(app).get('/api/employees');
    expect(unauth.status).toBe(401);

    // Employee role MUST NOT be allowed to create employees or manage users
    const empCreate = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${employeeToken}`)
      .send({
        fullName: 'Blocked Attempt',
        email: 'blocked@staffora.io',
        position: 'Engineer',
        departmentId: '00000000-0000-0000-0000-000000000000',
        joinDate: '2026-01-01',
      });
    expect(empCreate.status).toBe(403);

    // Project Manager MUST NOT be allowed to approve staffing requests
    const pmApprove = await request(app)
      .post('/api/staffing-requests/00000000-0000-0000-0000-000000000000/approve')
      .set('Authorization', `Bearer ${pmToken}`)
      .send({});
    expect(pmApprove.status).toBe(403);
  });

  it('supports login, rotating refresh token cookie, /me, and logout', async () => {
    const agent = request.agent(app);
    const loginRes = await agent
      .post('/api/auth/login')
      .send({ email: 'admin@staffora.io', password: 'Staffora2026!' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.roles).toContain('SUPER_ADMIN');

    const meRes = await agent
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe('admin@staffora.io');

    const refreshRes = await agent.post('/api/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);
  });

  it('performs full Employee CRUD + capacity calculation + soft delete', async () => {
    const deptsRes = await request(app)
      .get('/api/departments')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deptsRes.status).toBe(200);
    const deptId = deptsRes.body.data[0].id as string;

    const uniqueEmail = `qa.emp.${Date.now()}@staffora.io`;
    const createRes = await request(app)
      .post('/api/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        fullName: 'QA Integration Engineer',
        email: uniqueEmail,
        position: 'Senior QA Engineer',
        seniority: 'Senior',
        departmentId: deptId,
        location: 'Remote',
        joinDate: '2026-01-15',
        defaultWeeklyHours: 36,
      });
    expect(createRes.status).toBe(201);
    const empId = createRes.body.data.id as string;

    const detailRes = await request(app)
      .get(`/api/employees/${empId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.currentCapacity.baseCapacityHours).toBe(36);

    const patchRes = await request(app)
      .patch(`/api/employees/${empId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ position: 'Principal QA Engineer' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.position).toBe('Principal QA Engineer');

    const delRes = await request(app)
      .delete(`/api/employees/${empId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.deleted).toBe(true);
  });

  it('blocks unauthorized over-allocation via 6-point backend validation and detects conflicts', async () => {
    const [empsRes, projsRes] = await Promise.all([
      request(app).get('/api/employees?search=Clara').set('Authorization', `Bearer ${rmToken}`),
      request(app).get('/api/projects').set('Authorization', `Bearer ${rmToken}`),
    ]);
    const clara = empsRes.body.data[0];
    const targetProject = projsRes.body.data.find((p: { code: string }) => p.code === 'PRJ-VELA');
    expect(clara).toBeTruthy();
    expect(targetProject).toBeTruthy();

    // Clara is already at 115% -> adding 40% without override MUST fail 422!
    const blockedRes = await request(app)
      .post('/api/allocations')
      .set('Authorization', `Bearer ${rmToken}`)
      .send({
        employeeId: clara.id,
        projectId: targetProject.id,
        roleOnProject: 'Extra Advisor',
        allocationPct: 40,
        startDate: '2026-11-30',
        endDate: '2027-01-15',
      });
    expect(blockedRes.status).toBe(422);

    const conflictsRes = await request(app)
      .get('/api/conflicts')
      .set('Authorization', `Bearer ${rmToken}`);
    expect(conflictsRes.status).toBe(200);
    expect(conflictsRes.body.data.length).toBeGreaterThan(0);
  });

  it('executes transactional Staffing Request submission -> review -> approval -> assignment creation', async () => {
    const [empsRes, projsRes] = await Promise.all([
      request(app).get('/api/employees?search=Noah').set('Authorization', `Bearer ${pmToken}`),
      request(app).get('/api/projects').set('Authorization', `Bearer ${pmToken}`),
    ]);
    const noah = empsRes.body.data[0]; // 20% utilized -> 80% remaining!
    const targetProject = projsRes.body.data.find((p: { code: string }) => p.code === 'PRJ-VELA');

    const createReq = await request(app)
      .post('/api/staffing-requests')
      .set('Authorization', `Bearer ${pmToken}`)
      .send({
        projectId: targetProject.id,
        proposedEmployeeId: noah.id,
        roleOnProject: 'Frontend Integration Support',
        requestedAllocationPct: 30,
        startDate: '2026-12-01',
        endDate: '2027-01-20',
        justification: 'Support Vela ERP dashboard frontend milestone.',
      });
    expect(createReq.status).toBe(201);
    const reqId = createReq.body.data.id as string;

    const approveRes = await request(app)
      .post(`/api/staffing-requests/${reqId}/approve`)
      .set('Authorization', `Bearer ${rmToken}`)
      .send({ comment: 'Capacity verified at 50% projected load.' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.request.status).toBe('APPROVED');
    expect(approveRes.body.data.assignment.id).toBeTruthy();

    // Cleanup created test assignment so test DB stays tidy
    await request(app)
      .delete(`/api/allocations/${approveRes.body.data.assignment.id}`)
      .set('Authorization', `Bearer ${rmToken}`);
  });

  it('returns live Spatial 3D Universe, grounded AI query results, and CSV analytics export', async () => {
    const spatialRes = await request(app)
      .get('/api/workforce/spatial')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(spatialRes.status).toBe(200);
    expect(spatialRes.body.data.sourceMode).toBe('LIVE_API');
    expect(spatialRes.body.data.employees.length).toBeGreaterThanOrEqual(28);

    const aiRes = await request(app)
      .post('/api/ai/query')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ prompt: 'Show employees with advanced Laravel skills' });
    expect(aiRes.status).toBe(200);
    expect(aiRes.body.data.mode).toBe('LIVE_DATA_ANALYTICS_ENGINE');
    expect(aiRes.body.data.llmConfigured).toBe(false);
    expect(aiRes.body.data.supportingRecords.length).toBeGreaterThan(0);

    const csvRes = await request(app)
      .get('/api/analytics/export?report=department-capacity')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('departmentCode');
  });
});
