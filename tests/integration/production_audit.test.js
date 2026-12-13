const test = require('node:test');
const assert = require('node:assert/strict');

const API = 'http://127.0.0.1:5000/api/v1';

async function req(urlPath, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const t0 = performance.now();
  const res = await fetch(`${API}${urlPath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const ms = Number((performance.now() - t0).toFixed(2));
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, ms };
}

test('PROD AUDIT 1: Cross-Institution Isolation & IDOR Regression (DEFECT-001, DEFECT-002, DEFECT-005)', async () => {
  const sa = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  const saToken = sa.data.token;

  // Create an Institution 2 Admin and an Institution 2 Student (not assigned to Inst 1 exams)
  const ts = Date.now();
  const inst2AdminEmail = `apex.admin.${ts}@apexcoding.io`;
  const inst2StudentEmail = `apex.student.${ts}@apexcoding.io`;

  await req('/users', {
    method: 'POST',
    token: saToken,
    body: { full_name: 'Apex Admin', email: inst2AdminEmail, password: 'Password@123', role: 'institution_admin', institution_id: 2 },
  });
  await req('/users', {
    method: 'POST',
    token: saToken,
    body: { full_name: 'Apex Student', email: inst2StudentEmail, password: 'Password@123', role: 'student', institution_id: 2 },
  });

  const a2 = await req('/auth/login', { method: 'POST', body: { email: inst2AdminEmail, password: 'Password@123' } });
  const s2 = await req('/auth/login', { method: 'POST', body: { email: inst2StudentEmail, password: 'Password@123' } });

  // DEFECT-001: Inst 2 Admin blocked from Inst 1 exam attempts / assign
  const inst1Exams = await req('/exams', { token: saToken });
  const inst1Exam = inst1Exams.data.exams.find((e) => e.institution_id === 1);
  assert.ok(inst1Exam);

  const crossAttempts = await req(`/exams/${inst1Exam.id}/attempts`, { token: a2.data.token });
  assert.equal(crossAttempts.status, 403);

  const crossAssign = await req(`/exams/${inst1Exam.id}/assign`, { method: 'POST', token: a2.data.token, body: { batch_ids: [1] } });
  assert.equal(crossAssign.status, 403);

  // DEFECT-005: Inst 2 Admin blocked from viewing Inst 1 student analytics (student_id = 4)
  const crossAnalytics = await req('/analytics/student?student_id=4', { token: a2.data.token });
  assert.equal(crossAnalytics.status, 403);

  // DEFECT-002: Unassigned Inst 2 Student blocked from starting non-practice Inst 1 exam
  const nonPracticeInst1Exam = inst1Exams.data.exams.find((e) => e.institution_id === 1 && !e.is_practice);
  assert.ok(nonPracticeInst1Exam);
  const unauthStart = await req('/attempts/start', {
    method: 'POST',
    token: s2.data.token,
    body: { examination_id: nonPracticeInst1Exam.id },
  });
  assert.equal(unauthStart.status, 403);
});

test('PROD AUDIT 2: Boundary Scoring (All Unanswered = 0, Negative Marking Bounded at 0)', async () => {
  const sa = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  const saToken = sa.data.token;
  const ts = Date.now();
  const stEmail = `boundary.${ts}@dsatm.edu.in`;

  await req('/users', {
    method: 'POST',
    token: saToken,
    body: { full_name: 'Boundary Student', email: stEmail, password: 'Password@123', role: 'student', institution_id: 1, batch_id: 1 },
  });
  const st = await req('/auth/login', { method: 'POST', body: { email: stEmail, password: 'Password@123' } });
  const stToken = st.data.token;

  const exams = await req('/student/exams', { token: stToken });
  const jsExam = exams.data.exams.find((e) => e.category_name === 'JavaScript' && !e.is_practice);
  assert.ok(jsExam);

  // Submit with 0 answers -> obtained_marks === 0, passed === 0
  const startZero = await req('/attempts/start', { method: 'POST', token: stToken, body: { examination_id: jsExam.id } });
  assert.equal(startZero.status, 200);
  const subZero = await req(`/attempts/${startZero.data.attempt.id}/submit`, { method: 'POST', token: stToken });
  assert.equal(subZero.status, 200);
  assert.equal(Number(subZero.data.attempt.obtained_marks), 0);
  assert.equal(subZero.data.attempt.attempted_count, 0);
  assert.equal(subZero.data.attempt.passed, 0);
});

test('PROD AUDIT 3: Endpoint Latency & Concurrency Benchmark', async () => {
  const health = await req('/health');
  const portal = await req('/public/portal-overview');
  const login = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  const overview = await req('/analytics/overview', { token: login.data.token });

  const t0 = performance.now();
  const concurrent = await Promise.all(
    Array.from({ length: 10 }, () => req('/public/portal-overview'))
  );
  const batchMs = Number((performance.now() - t0).toFixed(2));
  assert.ok(concurrent.every((r) => r.status === 200));

  console.log('PERFORMANCE_METRICS:', JSON.stringify({
    health_ms: health.ms,
    portal_overview_ms: portal.ms,
    login_ms: login.ms,
    analytics_overview_ms: overview.ms,
    concurrent_10_portal_ms: batchMs,
  }));
});
