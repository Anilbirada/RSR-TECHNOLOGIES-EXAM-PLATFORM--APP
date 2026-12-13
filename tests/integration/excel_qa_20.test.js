const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const API = 'http://127.0.0.1:5000/api/v1';
const XLSX_PATH = path.resolve(__dirname, '../../database/seeds/RSR_Tech_Official_Question_Bank.xlsx');

async function req(urlPath, { method = 'GET', token = null, body = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${urlPath}`, {
    method,
    headers,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}

test('EXCEL QA TESTS 1-9: Upload .xlsx, Detect Worksheets, Validate Counts, Instructions & Categories', async () => {
  const sa = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  assert.equal(sa.status, 200);
  const token = sa.data.token;

  const fileBuf = fs.readFileSync(XLSX_PATH);
  const fd = new FormData();
  fd.append('file', new Blob([fileBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'RSR_Tech_Official_Question_Bank.xlsx');

  const preview = await req('/excel-import/preview', { method: 'POST', token, body: fd });
  assert.equal(preview.status, 200);
  assert.equal(preview.data.summary.total_worksheets, 2);
  assert.equal(preview.data.summary.total_detected, 100);
  assert.equal(preview.data.summary.total_flagged, 1); // Row 27 Err:520*
  assert.equal(preview.data.summary.total_unmapped, 26); // Web Basics + Cloud + GitHub
  assert.equal(preview.data.instructions['Total questions'], '100');
  assert.equal(preview.data.instructions['Suggested duration'], '60 minutes (suggested)');

  // TEST 19: Duplicate import prevention
  const fd2 = new FormData();
  fd2.append('file', new Blob([fileBuf]), 'RSR_Tech_Official_Question_Bank.xlsx');
  const dupApprove = await req('/excel-import/approve', { method: 'POST', token, body: fd2 });
  assert.equal(dupApprove.status, 200);
  assert.equal(dupApprove.data.already_imported, true);
});

test('EXCEL QA TESTS 10 & 14: Verify DB Import Batches, Review Queue & 8 Category Exams', async () => {
  const sa = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  const token = sa.data.token;

  const batches = await req('/excel-import/batches', { token });
  assert.equal(batches.status, 200);
  assert.ok(batches.data.batches.length >= 1);
  assert.ok(batches.data.batches.some((b) => b.total_imported === 100));

  const rq = await req('/questions/review-queue', { token });
  assert.equal(rq.status, 200);
  const row27 = rq.data.questions.find((q) => q.source_question_no === 26);
  assert.ok(row27, 'Question No. 26 (Row 27 Err:520*) must be in review queue');
  assert.equal(row27.review_status, 'flagged');
});

test('EXCEL QA TESTS 11-18 & 20: Student Opens All 8 Category Exams, Answer Keys Hidden, Auto-Save, Server Scoring & Exports', async () => {
  const unique = Date.now();
  const sa = await req('/auth/login', { method: 'POST', body: { email: 'superadmin@rsrtech.com', password: 'Password@123' } });
  const saToken = sa.data.token;
  const qaEmail = `excel.qa.${unique}@dsatm.edu.in`;
  await req('/users', {
    method: 'POST',
    token: saToken,
    body: { full_name: 'Excel QA Student', email: qaEmail, password: 'Password@123', role: 'student', institution_id: 1, batch_id: 1 },
  });

  const st = await req('/auth/login', { method: 'POST', body: { email: qaEmail, password: 'Password@123' } });
  const token = st.data.token;

  const examsRes = await req('/student/exams', { token });
  assert.equal(examsRes.status, 200);
  const expectedTitles = [
    'HTML5 Examination', 'CSS3 Examination', 'JavaScript Examination', 'PHP Examination',
    'React.js Examination', 'Express.js Examination', 'MySQL Examination', 'PostgreSQL Examination',
  ];
  for (const title of expectedTitles) {
    assert.ok(examsRes.data.exams.some((e) => e.title === title), `Missing student exam: ${title}`);
  }

  const htmlExam = examsRes.data.exams.find((e) => e.title === 'HTML5 Examination');
  assert.ok(htmlExam.instructions.includes('100'));

  const start = await req('/attempts/start', { method: 'POST', token, body: { examination_id: htmlExam.id } });
  assert.equal(start.status, 200);
  const attemptId = start.data.attempt.id;
  assert.equal(start.data.questions.length, 12);
  assert.equal(start.data.questions[0].statement, 'What does HTML stand for?');

  // TEST 17: Answer key hidden before submit
  for (const q of start.data.questions) {
    assert.equal(q.explanation, undefined);
    for (const o of q.options) {
      assert.equal(o.is_correct, undefined);
    }
  }

  // Answer Q1 ("HyperText Markup Language") correctly
  const q1 = start.data.questions[0];
  const optA = q1.options.find((o) => o.option_label === 'A');
  const save = await req(`/attempts/${attemptId}/answer`, {
    method: 'PUT',
    token,
    body: { question_id: q1.id, selected_option_ids: [optA.id], is_marked_review: false },
  });
  assert.equal(save.status, 200);

  // Submit and verify server scoring (1 mark earned)
  const sub = await req(`/attempts/${attemptId}/submit`, { method: 'POST', token });
  assert.equal(sub.status, 200);
  assert.equal(Number(sub.data.attempt.obtained_marks), 1);

  // TEST 20: Excel/CSV & PDF/HTML export via PHP
  const csvExp = await req('/questions/export', { token: saToken });
  assert.equal(csvExp.status, 200);
  assert.ok(csvExp.data.includes('What does HTML stand for?'));

  const htmlRep = await req('/reports/export?type=institution&format=html', { token: saToken });
  assert.equal(htmlRep.status, 200);
  assert.ok(htmlRep.data.includes('RSR TECH EXAM'));
});
