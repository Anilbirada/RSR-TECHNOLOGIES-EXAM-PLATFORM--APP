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

test('HOMEPAGE QA 1: Public Portal Overview loads 8 categories, published exams, institutions & departments from DB', async () => {
  const res = await req('/public/portal-overview');
  assert.equal(res.status, 200);
  assert.equal(res.data.categories.length, 8);
  assert.ok(res.data.published_exams.length >= 8);
  assert.ok(res.data.institutions.length >= 1);
  assert.ok(res.data.departments.length >= 1);
});

test('HOMEPAGE QA 2: Enhanced Student Registration, Duplicate Email/ID Check & Password Reset', async () => {
  const unique = Date.now();
  const email = `qa.student.${unique}@dsatm.edu.in`;
  const regNum = `DSATM26QA${unique}`;

  // Mismatch password rejected
  const mismatch = await req('/auth/register', {
    method: 'POST',
    body: { full_name: 'QA Student', email, password: 'Password@123', confirm_password: 'Other@123', registration_number: regNum },
  });
  assert.equal(mismatch.status, 400);

  // Valid registration
  const regOk = await req('/auth/register', {
    method: 'POST',
    body: {
      full_name: 'QA Student',
      email,
      password: 'Password@123',
      confirm_password: 'Password@123',
      registration_number: regNum,
      phone: '9876543210',
      institution_id: 1,
      department_id: 1,
      course: 'B.E. CSE',
      academic_year: '2026-2027',
    },
  });
  assert.equal(regOk.status, 201);

  // Duplicate email rejected
  const dupEmail = await req('/auth/register', {
    method: 'POST',
    body: { full_name: 'QA Student 2', email, password: 'Password@123', confirm_password: 'Password@123', registration_number: `${regNum}X` },
  });
  assert.equal(dupEmail.status, 409);

  // Duplicate Student ID rejected
  const dupId = await req('/auth/register', {
    method: 'POST',
    body: { full_name: 'QA Student 3', email: `other.${unique}@dsatm.edu.in`, password: 'Password@123', confirm_password: 'Password@123', registration_number: regNum },
  });
  assert.equal(dupId.status, 409);

  // Login succeeds with student role
  const loginRes = await req('/auth/login', { method: 'POST', body: { email, password: 'Password@123' } });
  assert.equal(loginRes.status, 200);
  assert.equal(loginRes.data.user.role, 'student');

  // Password reset token request + reset
  const fg = await req('/auth/forgot-password', { method: 'POST', body: { email } });
  assert.equal(fg.status, 200);
  assert.ok(fg.data.reset_token_preview);

  const rst = await req('/auth/reset-password', {
    method: 'POST',
    body: { token: fg.data.reset_token_preview, new_password: 'NewPassword@123' },
  });
  assert.equal(rst.status, 200);

  const loginNew = await req('/auth/login', { method: 'POST', body: { email, password: 'NewPassword@123' } });
  assert.equal(loginNew.status, 200);
});

test('HOMEPAGE QA 3: Invalid Certificate Verification returns 404', async () => {
  const res = await req('/certificates/verify/INVALID-CERT-9999');
  assert.equal(res.status, 404);
  assert.equal(res.data.valid, false);
});
