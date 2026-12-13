const test = require('node:test');
const assert = require('node:assert/strict');

const API = 'http://127.0.0.1:5000/api/v1';

async function req(path, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

test('1. Health Check: Express + MySQL + PostgreSQL + PHP Bridge', async () => {
  const res = await req('/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.ok, true);
  assert.equal(res.data.databases.mysql, true);
  assert.equal(res.data.databases.postgresql, true);
  assert.equal(res.data.php_bridge, true);
});

test('2. Security: SQLi login attempt & unauthenticated access blocked', async () => {
  const sqli = await req('/auth/login', {
    method: 'POST',
    body: { email: "' OR 1=1 --", password: 'anything' },
  });
  assert.equal(sqli.status, 401);

  const unauth = await req('/questions');
  assert.equal(unauth.status, 401);
});

test('3. RBAC: All 4 roles authenticate and Student is blocked from Admin/Mentor routes', async () => {
  const sa = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  const ia = await req('/auth/login', { method: 'POST', body: { email: 'admin@rsrtech.com', password: 'Password@123' } });
  const mn = await req('/auth/login', { method: 'POST', body: { email: 'mentor@rsrtech.com', password: 'Password@123' } });
  const st = await req('/auth/login', { method: 'POST', body: { email: 'student@rsrtech.com', password: 'Password@123' } });

  assert.equal(sa.status, 200);
  assert.equal(ia.status, 200);
  assert.equal(mn.status, 200);
  assert.equal(st.status, 200);

  const studentBlockedAudit = await req('/audit-logs', { token: st.data.token });
  assert.equal(studentBlockedAudit.status, 403);

  const studentBlockedQuestions = await req('/questions', { token: st.data.token });
  assert.equal(studentBlockedQuestions.status, 403);

  const mentorBlockedAudit = await req('/audit-logs', { token: mn.data.token });
  assert.equal(mentorBlockedAudit.status, 403);

  const superAdminAudit = await req('/audit-logs', { token: sa.data.token });
  assert.equal(superAdminAudit.status, 200);
});

test('4. Question Bank + PHP CSV Import & Export', async () => {
  const mn = await req('/auth/login', { method: 'POST', body: { email: 'mentor@rsrtech.com', password: 'Password@123' } });
  const token = mn.data.token;

  const csv = 'category,topic,difficulty,question_format,title,statement,code_snippet,option_a,option_b,option_c,option_d,correct_option,explanation,marks,negative_marks,tags\n' +
    'JavaScript,Promises,Intermediate,single_choice,QA Promise Test,Which method handles rejected promises?,,.catch(),.map(),.filter(),.split(),A,Promise.prototype.catch handles rejections.,2,0.5,qa';

  const imp = await req('/questions/import', { method: 'POST', token, body: { csv_content: csv } });
  assert.equal(imp.status, 200);
  assert.equal(imp.data.inserted, 1);

  const exp = await req('/questions/export', { token });
  assert.equal(exp.status, 200);
  assert.ok(typeof exp.data === 'string' && exp.data.includes('QA Promise Test'));
});

test('5. Live Exam Flow: Answer Key Hidden Before Submit, Auto-Save, Scoring, Duplicate Lock, PG Sync & PHP Reports', async () => {
  const sa = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  const qaEmail = `e2e.qa.${Date.now()}@dsatm.edu.in`;
  await req('/users', {
    method: 'POST',
    token: sa.data.token,
    body: { full_name: 'E2E QA Student', email: qaEmail, password: 'Password@123', role: 'student', institution_id: 1, batch_id: 1 },
  });
  const st = await req('/auth/login', { method: 'POST', body: { email: qaEmail, password: 'Password@123' } });
  const token = st.data.token;

  const examsRes = await req('/student/exams', { token });
  assert.equal(examsRes.status, 200);
  const targetExam = examsRes.data.exams.find((e) => e.category_name === 'JavaScript') || examsRes.data.exams[0];
  assert.ok(targetExam, 'Expected at least one assigned exam for student');

  const startRes = await req('/attempts/start', { method: 'POST', token, body: { examination_id: targetExam.id } });
  assert.equal(startRes.status, 200);
  const attemptId = startRes.data.attempt.id;
  const questions = startRes.data.questions;
  assert.ok(questions.length > 0);

  // Verify answer keys & explanations are NOT exposed before submission
  for (const q of questions) {
    assert.equal(q.explanation, undefined);
    for (const opt of q.options) {
      assert.equal(opt.is_correct, undefined);
    }
  }

  // Save answer for first question
  const saveRes = await req(`/attempts/${attemptId}/answer`, {
    method: 'PUT',
    token,
    body: { question_id: questions[0].id, selected_option_ids: [questions[0].options[0].id], is_marked_review: false },
  });
  assert.equal(saveRes.status, 200);
  assert.equal(saveRes.data.saved, true);

  // Submit exam
  const submitRes = await req(`/attempts/${attemptId}/submit`, { method: 'POST', token });
  assert.equal(submitRes.status, 200);
  assert.equal(submitRes.data.attempt.status, 'submitted');

  // Duplicate submission must be blocked (409)
  const dupSubmit = await req(`/attempts/${attemptId}/submit`, { method: 'POST', token });
  assert.equal(dupSubmit.status, 409);

  // Verify PostgreSQL analytics updated
  const stAnalytics = await req('/analytics/student', { token });
  assert.equal(stAnalytics.status, 200);
  assert.ok(stAnalytics.data.summary.total_exams >= 1);

  // Verify PHP report generation
  const mn = await req('/auth/login', { method: 'POST', body: { email: 'mentor@rsrtech.com', password: 'Password@123' } });
  const csvReport = await req('/reports/export?type=institution&format=csv', { token: mn.data.token });
  assert.equal(csvReport.status, 200);
  assert.ok(csvReport.data.includes('Attempt ID'));
});

test('6. Certificate Verification & PHP Certificate Rendering', async () => {
  const arjun = await req('/auth/login', { method: 'POST', body: { email: 'arjun@rsrtech.com', password: 'Password@123' } });
  const certs = await req('/certificates/my', { token: arjun.data.token });
  assert.equal(certs.status, 200);
  assert.ok(certs.data.certificates.length >= 1);

  const cert = certs.data.certificates[0];
  const verify = await req(`/certificates/verify/${cert.verification_id}`);
  assert.equal(verify.status, 200);
  assert.equal(verify.data.valid, true);

  const render = await req(`/certificates/${cert.id}/download`, { token: arjun.data.token });
  assert.equal(render.status, 200);
  assert.ok(render.data.includes('Certificate of Achievement'));
});
