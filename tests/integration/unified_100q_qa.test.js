const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('../../backend-express/node_modules/dotenv').config({
  path: path.resolve(__dirname, '../../backend-express/.env'),
});
const jwt = require('../../backend-express/node_modules/jsonwebtoken');
const env = require('../../backend-express/src/config/env');
const { mysqlPool } = require('../../backend-express/src/config/db');

const API = 'http://127.0.0.1:5000/api/v1';

test.after(async () => {
  await mysqlPool.end();
});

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

test('UNIFIED 100-Q QA 1: Only ONE active exam (90 mins, 100 Qs, 10 per technology in fixed sequence)', async () => {
  const [stRows] = await mysqlPool.query(
    "SELECT id, full_name, email, registration_number FROM users WHERE registration_number = '1DT25IS017' LIMIT 1"
  );
  assert.equal(stRows.length, 1);
  const stu = stRows[0];
  const stToken = jwt.sign({ sub: stu.id, role: 'student', institution_id: 1 }, env.jwtSecret, { expiresIn: '1h' });

  const examsRes = await req('/student/exams', { token: stToken });
  assert.equal(examsRes.status, 200);
  assert.equal(examsRes.data.exams.length, 1, 'Expected ONLY ONE active examination');

  const exam = examsRes.data.exams[0];
  assert.equal(exam.title, 'DSATM – FULL STACK TECHNOLOGY ASSESSMENT');
  assert.equal(exam.duration_minutes, 90);
  assert.equal(exam.total_questions, 100);
  assert.equal(Number(exam.total_marks), 100);
  assert.equal(exam.attempt_limit, 1);
  assert.equal(exam.randomize_questions, 0);
  assert.equal(exam.randomize_options, 0);
  assert.ok(exam.snapshot_hash && exam.snapshot_hash.length === 64);

  // Check-in & start
  await req('/controlled/checkin/verify', {
    method: 'POST', token: stToken,
    body: { examination_id: exam.id, full_name: stu.full_name, student_id: stu.registration_number, email: stu.email },
  });
  await req('/controlled/checkin/accept-instructions', { method: 'POST', token: stToken, body: { examination_id: exam.id } });
  await req('/controlled/checkin/environment', {
    method: 'POST', token: stToken,
    body: { examination_id: exam.id, checks: { browser: 'passed', network: 'passed', fullscreen: 'passed' }, all_passed: true },
  });

  const start = await req('/attempts/start', { method: 'POST', token: stToken, body: { examination_id: exam.id } });
  assert.equal(start.status, 200);
  assert.ok(start.data.attempt.remaining_seconds > 5300 && start.data.attempt.remaining_seconds <= 5400);
  assert.equal(start.data.questions.length, 100);

  // Verify exact 10x10 distribution in strict sequence
  const expectedOrder = [
    'HTML5', 'CSS3', 'JavaScript', 'PHP', 'React.js',
    'Express.js', 'MySQL', 'PostgreSQL', 'Cloud Deployment', 'GitHub',
  ];
  for (let block = 0; block < 10; block += 1) {
    for (let i = 0; i < 10; i += 1) {
      const q = start.data.questions[block * 10 + i];
      assert.equal(q.category_name, expectedOrder[block], `Q${block * 10 + i + 1} expected ${expectedOrder[block]}, got ${q.category_name}`);
    }
  }

  // Save Q1 answer, then simulate refresh/resume -> MUST return same attemptId with saved answer
  const q1 = start.data.questions[0];
  const optA = q1.options.find((o) => o.option_label === 'A');
  await req(`/attempts/${start.data.attempt.id}/answer`, {
    method: 'PUT', token: stToken,
    body: { question_id: q1.id, selected_option_ids: [optA.id], is_marked_review: false },
  });

  const resume = await req('/attempts/start', { method: 'POST', token: stToken, body: { examination_id: exam.id } });
  assert.equal(resume.status, 200);
  assert.equal(resume.data.attempt.id, start.data.attempt.id);
  assert.deepEqual(resume.data.answers[q1.id].selected_option_ids, [optA.id]);

  // Submit & enforce strict 1-attempt lock (403 on retake + DB unique key)
  const sub = await req(`/attempts/${start.data.attempt.id}/submit`, { method: 'POST', token: stToken });
  assert.equal(sub.status, 200);
  assert.equal(Number(sub.data.attempt.obtained_marks), 1);

  const retake = await req('/attempts/start', { method: 'POST', token: stToken, body: { examination_id: exam.id } });
  assert.equal(retake.status, 403);

  await assert.rejects(
    mysqlPool.query(
      "INSERT INTO exam_attempts (examination_id, student_id, attempt_number, single_attempt_lock, status, question_order_json, started_at, expires_at) VALUES (?, ?, 2, 1, 'in_progress', '[]', NOW(), NOW())",
      [exam.id, stu.id]
    ),
    (err) => err.code === 'ER_DUP_ENTRY'
  );
});
