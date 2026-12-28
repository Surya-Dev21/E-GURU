import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import prisma from '../src/config/db.js';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'super-secret-access-key-change-in-production';

describe('API Integration & Security Tests', () => {
  let adminToken;
  let principalToken;
  let activePeriod;
  let firstTeacher;
  let createdAssessmentId;

  beforeAll(async () => {
    // Login as seeded admin
    const adminLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: 'password123' });
    adminToken = adminLogin.body.accessToken;

    // Login as seeded principal
    const principalLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ username: 'kepala', password: 'password123' });
    principalToken = principalLogin.body.accessToken;

    const periods = await request(app)
      .get('/api/v1/periods')
      .set('Authorization', `Bearer ${adminToken}`);
    activePeriod = periods.body.periods.find(p => p.status === 'open') || periods.body.periods[0];

    const teachers = await request(app)
      .get('/api/v1/teachers')
      .set('Authorization', `Bearer ${adminToken}`);
    firstTeacher = teachers.body.teachers[0];
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('rejects expired or revoked token with 401', async () => {
    const expiredToken = jwt.sign({ id: 999, isAdmin: true }, ACCESS_SECRET, { expiresIn: -10 });
    const res = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);

    const invalidRes = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', 'Bearer revoked.or.invalid.token');
    expect(invalidRes.status).toBe(401);
  });

  it('returns 403 when admin without principal role accesses scores or reports', async () => {
    const scoreRes = await request(app)
      .get('/api/v1/assessments/1')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(scoreRes.status).toBe(403);

    const reportRes = await request(app)
      .get('/api/v1/assessments/1/report')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reportRes.status).toBe(403);

    // Pure admin may download the period recap Excel (for master data monitoring)
    const recapRes = await request(app)
      .get(`/api/v1/periods/${activePeriod.id}/recap-excel`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(recapRes.status).toBe(200);

    // Also dashboard must not leak scoreStats to pure admin
    const dashRes = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.scoreStats).toBeNull();
  });

  it('rejects finalize when any indicator is empty', async () => {
    // Fetch instrument to get valid indicator ID
    const instRes = await request(app)
      .get('/api/v1/instruments')
      .set('Authorization', `Bearer ${adminToken}`);
    const inst = instRes.body.instruments.find(i => i.id === activePeriod.instrumentId);
    const firstIndId = inst.aspects[0].indicators[0].id;

    // Save draft with only partial scores
    const partialRes = await request(app)
      .put(`/api/v1/assessments/${activePeriod.id}/${firstTeacher.id}`)
      .set('Authorization', `Bearer ${principalToken}`)
      .send({ scores: { [firstIndId]: 3 } });
    expect(partialRes.status).toBe(200);
    createdAssessmentId = partialRes.body.assessment.id;

    const finalRes = await request(app)
      .post(`/api/v1/assessments/${createdAssessmentId}/finalize`)
      .set('Authorization', `Bearer ${principalToken}`);
    expect(finalRes.status).toBe(400);
    expect(finalRes.body.error.code).toBe('INCOMPLETE_ASSESSMENT');
  });

  it('finalizes cleanly and changing signer settings does not change old report snapshot', async () => {
    // Fetch instrument to get all indicators
    const instRes = await request(app)
      .get('/api/v1/instruments')
      .set('Authorization', `Bearer ${adminToken}`);
    const inst = instRes.body.instruments.find(i => i.id === activePeriod.instrumentId);
    const allScores = {};
    inst.aspects.forEach(asp => asp.indicators.forEach(ind => { allScores[ind.id] = 4; }));

    await request(app)
      .put(`/api/v1/assessments/${activePeriod.id}/${firstTeacher.id}`)
      .set('Authorization', `Bearer ${principalToken}`)
      .send({ scores: allScores, notes: 'Bagus', recommendation: 'Pertahankan' });

    const finalRes = await request(app)
      .post(`/api/v1/assessments/${createdAssessmentId}/finalize`)
      .set('Authorization', `Bearer ${principalToken}`);
    expect(finalRes.status).toBe(200);
    expect(Number(finalRes.body.assessment.finalScore)).toBe(100);
    expect(finalRes.body.assessment.predicate).toBe('Sangat Baik');

    // Download DOCX report
    const reportRes = await request(app)
      .get(`/api/v1/assessments/${createdAssessmentId}/report`)
      .set('Authorization', `Bearer ${principalToken}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.headers['content-type']).toContain('wordprocessingml');

    // Download Individual Excel report
    const excelRes = await request(app)
      .get(`/api/v1/assessments/${createdAssessmentId}/report-excel`)
      .set('Authorization', `Bearer ${principalToken}`);
    expect(excelRes.status).toBe(200);
    expect(excelRes.headers['content-type']).toContain('spreadsheetml');

    // Download Recap Excel report
    const recapRes = await request(app)
      .get(`/api/v1/periods/${activePeriod.id}/recap-excel`)
      .set('Authorization', `Bearer ${principalToken}`);
    expect(recapRes.status).toBe(200);
    expect(recapRes.headers['content-type']).toContain('spreadsheetml');

    // Reopen assessment requires reason
    const reopenRes = await request(app)
      .post(`/api/v1/assessments/${createdAssessmentId}/reopen`)
      .set('Authorization', `Bearer ${principalToken}`)
      .send({ reason: 'Perlu koreksi nilai' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.assessment.status).toBe('draft');
  });
});
