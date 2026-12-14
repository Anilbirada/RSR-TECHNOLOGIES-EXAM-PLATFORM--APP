const test = require('node:test');
const assert = require('node:assert/strict');

const API_BASE = 'http://127.0.0.1:5000/api/v1';

async function login(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  assert.equal(res.status, 200, `Login failed for ${email}: ${JSON.stringify(data)}`);
  return data.token;
}

test('Institutional Analytics, Pass/Fail Reconciliation, PHP PDF/CSV & RBAC QA', async (t) => {
  const adminToken = await login('admin@rsrtech.com', 'Password@123');
  const studentToken = await login('1dt25is141@dsatm.edu.in', 'DSATM@2026');

  let analytics;

  await t.test('1. Institutional Analytics endpoint returns reconciled Pass/Fail & 180-student tracker', async () => {
    const res = await fetch(`${API_BASE}/analytics/institutional`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    analytics = await res.json();

    const s = analytics.summary;
    assert.ok(s.total_assigned > 0, 'Expected assigned DSATM students > 0');

    // Exact mutually exclusive reconciliation:
    // Assigned = Passed + Failed + Not Attempted + In Progress + Pending Evaluation
    const sum =
      s.passed + s.failed + s.not_attempted + s.in_progress + s.pending_evaluation;
    assert.equal(sum, s.total_assigned, `Reconciliation mismatch: ${sum} !== ${s.total_assigned}`);
    assert.equal(s.total_evaluated, s.passed + s.failed);
    assert.equal(analytics.tracker.length, s.total_assigned);

    // Leaderboard must only contain evaluated students (PASS/FAIL)
    for (const row of analytics.leaderboard) {
      assert.ok(row.result_status === 'PASS' || row.result_status === 'FAIL');
      assert.ok(row.rank >= 1);
    }

    // Department totals must reconcile to total_assigned
    const deptTotal = analytics.departments.reduce((acc, d) => acc + d.total_assigned, 0);
    assert.equal(deptTotal, s.total_assigned);

    // Batch totals must reconcile to total_assigned
    const batchTotal = analytics.batches.reduce((acc, b) => acc + b.assigned_students, 0);
    assert.equal(batchTotal, s.total_assigned);

    // All 10 mandatory technologies must be present
    assert.ok(analytics.technologies.length >= 10);
    const techNames = analytics.technologies.map((x) => x.technology);
    for (const reqTech of [
      'HTML5',
      'CSS3',
      'JavaScript',
      'PHP',
      'React.js',
      'Express.js',
      'MySQL',
      'PostgreSQL',
      'Cloud Deployment',
      'GitHub',
    ]) {
      assert.ok(techNames.includes(reqTech), `Missing technology: ${reqTech}`);
    }
  });

  await t.test('2. Individual Student Performance Report returns 10-technology breakdown', async () => {
    const firstStudent = analytics.tracker[0];
    assert.ok(firstStudent, 'Expected at least 1 student in tracker');
    const res = await fetch(
      `${API_BASE}/analytics/student-report/${firstStudent.student_id}?examination_id=${analytics.examination.id}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(res.status, 200);
    const report = await res.json();
    assert.equal(report.student.student_id, firstStudent.student_id);
    assert.equal(report.technologies.length, 10);
  });

  await t.test('3. Complete PDF (HTML) & Excel/CSV Export via PHP Engine', async () => {
    const htmlRes = await fetch(
      `${API_BASE}/reports/export?format=html&type=complete_exam&examination_id=${analytics.examination.id}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('DAYANANDA SAGAR ACADEMY OF TECHNOLOGY AND MANAGEMENT'));
    assert.ok(html.includes('Page 2 – Examination Performance Summary'));
    assert.ok(html.includes('Page 4 – Complete Evaluated Student Leaderboard'));
    assert.ok(html.includes('Page 5 – Complete Student Status Report'));
    assert.ok(html.includes('Page 8 – Technology-Wise Performance'));

    const csvRes = await fetch(
      `${API_BASE}/reports/export?format=csv&type=complete_exam&examination_id=${analytics.examination.id}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(csvRes.status, 200);
    const csv = await csvRes.text();
    assert.ok(csv.includes('Result Status (PASS/FAIL)'));
    assert.ok(csv.includes('TECHNOLOGY-WISE PERFORMANCE SUMMARY'));
  });

  await t.test('4. RBAC Enforcement blocks students from institutional reports', async () => {
    const r1 = await fetch(`${API_BASE}/analytics/institutional`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(r1.status, 403);

    const r2 = await fetch(`${API_BASE}/reports/export?format=csv&type=complete_exam`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(r2.status, 403);
  });
});
