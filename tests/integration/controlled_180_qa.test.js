const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('../../backend-express/node_modules/dotenv').config({
  path: path.resolve(__dirname, '../../backend-express/.env'),
});
const jwt = require('../../backend-express/node_modules/jsonwebtoken');
const env = require('../../backend-express/src/config/env');
const { mysqlPool } = require('../../backend-express/src/config/db');

test.after(async () => {
  await mysqlPool.end();
});

const API = 'http://127.0.0.1:5000/api/v1';

async function req(urlPath, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${urlPath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

test('CONTROLLED QA 1: Master Exam has 100 sequential questions & Control Room lists all assigned DSATM students', async () => {
  const sa = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  assert.equal(sa.status, 200);
  const saToken = sa.data.token;

  const examsRes = await req('/exams', { token: saToken });
  const master = examsRes.data.exams.find((e) => e.title === 'DSATM – Programming Technology Assessment 2026');
  assert.ok(master, 'Master exam must exist');
  assert.equal(master.total_questions, 100);
  assert.equal(master.randomize_questions, 0);
  assert.equal(master.randomize_options, 0);
  assert.equal(master.attempt_limit, 1);

  const cr = await req(`/controlled/control-room/${master.id}`, { token: saToken });
  assert.equal(cr.status, 200);
  assert.ok(cr.data.summary.total_assigned >= 150, `Expected >=150 assigned DSATM students, got ${cr.data.summary.total_assigned}`);
});

test('CONTROLLED QA 2: Identity Verification, Check-in Gate, 100-Q Fixed Order, Violation Logging & Evaluation', async () => {
  const sa = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  const saToken = sa.data.token;
  const examsRes = await req('/exams', { token: saToken });
  const master = examsRes.data.exams.find((e) => e.title === 'DSATM – Programming Technology Assessment 2026');

  // Pick a real DSATM student from the imported roster (e.g., 1DT25IS141 Shriya Sriram)
  const [stRows] = await mysqlPool.query(
    "SELECT id, full_name, email, registration_number FROM users WHERE registration_number = '1DT25IS141' LIMIT 1"
  );
  assert.ok(stRows.length === 1);
  const stu = stRows[0];
  const stToken = jwt.sign({ sub: stu.id, role: 'student', institution_id: 1 }, env.jwtSecret, { expiresIn: '1h' });

  // 1. Wrong Student ID must fail verification (403)
  const badVerify = await req('/controlled/checkin/verify', {
    method: 'POST',
    token: stToken,
    body: { examination_id: master.id, full_name: stu.full_name, student_id: 'WRONG999', email: stu.email },
  });
  assert.equal(badVerify.status, 403);

  // 2. Starting exam before completing check-in must be blocked (403)
  const blockedStart = await req('/attempts/start', {
    method: 'POST',
    token: stToken,
    body: { examination_id: master.id },
  });
  assert.equal(blockedStart.status, 403);
  assert.equal(blockedStart.data.requires_checkin, true);

  // 3. Valid Identity Verification -> Accept Instructions -> Environment Checks
  const okVerify = await req('/controlled/checkin/verify', {
    method: 'POST',
    token: stToken,
    body: { examination_id: master.id, full_name: stu.full_name, student_id: stu.registration_number, email: stu.email },
  });
  assert.equal(okVerify.status, 200);

  const accInst = await req('/controlled/checkin/accept-instructions', {
    method: 'POST',
    token: stToken,
    body: { examination_id: master.id },
  });
  assert.equal(accInst.status, 200);

  const envOk = await req('/controlled/checkin/environment', {
    method: 'POST',
    token: stToken,
    body: { examination_id: master.id, checks: { browser: 'passed', network: 'passed', fullscreen: 'passed' }, all_passed: true },
  });
  assert.equal(envOk.status, 200);

  // 4. Start Exam -> Verify 100 questions, exact Q1 statement, answer keys hidden
  const start = await req('/attempts/start', { method: 'POST', token: stToken, body: { examination_id: master.id } });
  assert.equal(start.status, 200);
  const attemptId = start.data.attempt.id;
  assert.equal(start.data.questions.length, 100);
  assert.equal(start.data.questions[0].statement, 'What does HTML stand for?');
  assert.equal(start.data.questions[0].explanation, undefined);

  // 5. Log violation & verify count increments
  const viol = await req('/controlled/violations', {
    method: 'POST',
    token: stToken,
    body: { examination_id: master.id, attempt_id: attemptId, event_type: 'FULLSCREEN_EXIT' },
  });
  assert.equal(viol.status, 200);
  assert.equal(viol.data.violation_count, 1);

  // 6. Save Q1 answer & submit -> Verify score = 1 & duplicate submit = 409
  const optA = start.data.questions[0].options.find((o) => o.option_label === 'A');
  await req(`/attempts/${attemptId}/answer`, {
    method: 'PUT',
    token: stToken,
    body: { question_id: start.data.questions[0].id, selected_option_ids: [optA.id], is_marked_review: false },
  });
  const sub = await req(`/attempts/${attemptId}/submit`, { method: 'POST', token: stToken });
  assert.equal(sub.status, 200);
  assert.equal(Number(sub.data.attempt.obtained_marks), 1);

  const dup = await req(`/attempts/${attemptId}/submit`, { method: 'POST', token: stToken });
  assert.equal(dup.status, 409);
});

test('CONTROLLED QA 3: 180 Concurrent Student Sessions Capacity Benchmark (Isolated Test Exam)', async () => {
  // Create a dedicated isolated 10-question test exam and 180 test students to load-test 180 concurrent sessions
  const sa = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  const saToken = sa.data.token;

  const [students] = await mysqlPool.query(
    "SELECT id, full_name, email, registration_number FROM users WHERE role_id = 4 AND institution_id = 1 AND is_active = 1 AND registration_number IS NOT NULL LIMIT 180"
  );
  // Top up to 180 if fewer than 180 exist
  if (students.length < 180) {
    const needed = 180 - students.length;
    const ts = Date.now();
    for (let i = 0; i < needed; i += 1) {
      const em = `load180.${ts}.${i}@dsatm.edu.in`;
      const usn = `1DT25LD${String(i).padStart(3, '0')}`;
      const [ins] = await mysqlPool.query(
        "INSERT INTO users (role_id, institution_id, department_id, batch_id, full_name, email, password_hash, registration_number, is_active) VALUES (4, 1, 1, 1, ?, ?, 'hash', ?, 1)",
        [`Load Student ${i}`, em, usn]
      );
      students.push({ id: ins.insertId, full_name: `Load Student ${i}`, email: em, registration_number: usn });
    }
  }
  assert.equal(students.length, 180);

  const loadExam = await req('/controlled/exams/master', {
    method: 'POST',
    token: saToken,
    body: { title: 'Load Test 180 Concurrent Sessions', total_questions: 10, duration_minutes: 30 },
  });
  assert.equal(loadExam.status, 201);
  const examId = loadExam.data.id;

  const assignRes = await req(`/controlled/exams/${examId}/assign-all`, {
    method: 'POST',
    token: saToken,
    body: { student_ids: students.map((s) => s.id) },
  });
  assert.equal(assignRes.status, 200);
  assert.equal(assignRes.data.total_eligible, 180);

  const t0 = performance.now();
  const results = await Promise.all(
    students.map(async (stu) => {
      const tok = jwt.sign({ sub: stu.id, role: 'student', institution_id: 1 }, env.jwtSecret, { expiresIn: '1h' });
      const v = await req('/controlled/checkin/verify', {
        method: 'POST', token: tok,
        body: { examination_id: examId, full_name: stu.full_name, student_id: stu.registration_number || `ID${stu.id}`, email: stu.email },
      });
      if (v.status !== 200) return { ok: false, step: 'verify', status: v.status };
      await req('/controlled/checkin/accept-instructions', { method: 'POST', token: tok, body: { examination_id: examId } });
      await req('/controlled/checkin/environment', {
        method: 'POST', token: tok,
        body: { examination_id: examId, checks: { browser: 'passed', network: 'passed', fullscreen: 'passed' }, all_passed: true },
      });
      const st = await req('/attempts/start', { method: 'POST', token: tok, body: { examination_id: examId } });
      if (st.status !== 200) return { ok: false, step: 'start', status: st.status };
      const q1 = st.data.questions[0];
      const save = await req(`/attempts/${st.data.attempt.id}/answer`, {
        method: 'PUT', token: tok,
        body: { question_id: q1.id, selected_option_ids: [q1.options[0].id], is_marked_review: false },
      });
      return { ok: save.status === 200 };
    })
  );
  const elapsedMs = Number((performance.now() - t0).toFixed(2));
  const passedCount = results.filter((r) => r.ok).length;
  console.log('LOAD_TEST_180_METRICS:', JSON.stringify({ sessions: 180, passed: passedCount, elapsed_ms: elapsedMs }));
  assert.ok(passedCount >= 175, `Expected >=175/180 concurrent sessions to succeed, got ${passedCount}`);
});
