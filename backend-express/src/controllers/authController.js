const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { mysqlPool } = require('../config/db');
const env = require('../config/env');
const { requireFields, isValidEmail, sanitizeString } = require('../utils/validate');
const { logAudit } = require('../services/auditService');

async function register(req, res) {
  try {
    const errMsg = requireFields(req.body, ['full_name', 'email', 'password']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const fullName = sanitizeString(req.body.full_name);
    const email = String(req.body.email).trim().toLowerCase();
    const password = String(req.body.password);
    const confirmPassword = req.body.confirm_password !== undefined ? String(req.body.confirm_password) : password;
    const regNumber = req.body.registration_number ? sanitizeString(req.body.registration_number).trim() : null;
    const phone = req.body.phone ? sanitizeString(req.body.phone).trim() : null;
    const course = req.body.course ? sanitizeString(req.body.course).trim() : null;
    const academicYear = req.body.academic_year ? sanitizeString(req.body.academic_year).trim() : null;
    const institutionCode = req.body.institution_code ? String(req.body.institution_code).trim() : null;

    if (!isValidEmail(email)) return res.status(400).json({ error: 'Invalid email address' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    if (password !== confirmPassword) return res.status(400).json({ error: 'Passwords do not match' });

    const [settingRows] = await mysqlPool.query(
      "SELECT setting_value FROM platform_settings WHERE setting_key = 'allow_student_self_registration' LIMIT 1"
    );
    if (settingRows.length && settingRows[0].setting_value === 'false') {
      return res.status(403).json({ error: 'Student self-registration is currently disabled by administrator' });
    }

    const [existing] = await mysqlPool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing.length) return res.status(409).json({ error: 'Email already registered' });

    if (regNumber) {
      const [dupReg] = await mysqlPool.query('SELECT id FROM users WHERE registration_number = ? LIMIT 1', [regNumber]);
      if (dupReg.length) return res.status(409).json({ error: 'Student ID / Registration Number already exists' });
    }

    let institutionId = req.body.institution_id ? Number(req.body.institution_id) : 1;
    if (institutionCode) {
      const [instRows] = await mysqlPool.query('SELECT id FROM institutions WHERE code = ? AND is_active = 1 LIMIT 1', [institutionCode]);
      if (instRows.length) institutionId = instRows[0].id;
    }

    const departmentId = req.body.department_id ? Number(req.body.department_id) : null;
    const bioMeta = [course ? `Course: ${course}` : null, academicYear ? `Year: ${academicYear}` : null]
      .filter(Boolean)
      .join(' | ') || null;

    const passwordHash = await bcrypt.hash(password, 12);
    const [result] = await mysqlPool.query(
      `INSERT INTO users (role_id, institution_id, department_id, full_name, email, password_hash, phone, registration_number, bio)
       VALUES (4, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [institutionId, departmentId, fullName, email, passwordHash, phone, regNumber, bioMeta]
    );

    await logAudit({
      userId: result.insertId,
      action: 'STUDENT_REGISTERED',
      entityType: 'user',
      entityId: result.insertId,
      ipAddress: req.ip,
      details: { email, registration_number: regNumber },
    });

    return res.status(201).json({ message: 'Registration successful. Please sign in.' });
  } catch (err) {
    return res.status(500).json({ error: 'Registration failed', details: err.message });
  }
}

async function login(req, res) {
  try {
    const errMsg = requireFields(req.body, ['email', 'password']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const email = String(req.body.email).trim().toLowerCase();
    const password = String(req.body.password);

    const [rows] = await mysqlPool.query(
      `SELECT u.id, u.full_name, u.email, u.password_hash, u.institution_id, u.department_id,
              u.batch_id, u.phone, u.registration_number, u.is_active, r.name AS role,
              inst.name AS institution_name, dept.name AS department_name, b.name AS batch_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN institutions inst ON inst.id = u.institution_id
       LEFT JOIN departments dept ON dept.id = u.department_id
       LEFT JOIN batches b ON b.id = u.batch_id
       WHERE u.email = ? LIMIT 1`,
      [email]
    );

    if (!rows.length) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is deactivated. Contact administrator.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      await logAudit({
        userId: user.id,
        action: 'LOGIN_FAILED',
        entityType: 'user',
        entityId: user.id,
        ipAddress: req.ip,
      });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    await mysqlPool.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);

    const token = jwt.sign(
      { sub: user.id, role: user.role, institution_id: user.institution_id },
      env.jwtSecret,
      { expiresIn: env.jwtExpiresIn }
    );

    await logAudit({
      userId: user.id,
      action: 'LOGIN_SUCCESS',
      entityType: 'user',
      entityId: user.id,
      ipAddress: req.ip,
    });

    delete user.password_hash;
    return res.json({ token, user });
  } catch (err) {
    return res.status(500).json({ error: 'Login failed', details: err.message });
  }
}

async function me(req, res) {
  try {
    const [rows] = await mysqlPool.query(
      `SELECT u.id, u.full_name, u.email, u.institution_id, u.department_id, u.batch_id,
              u.phone, u.registration_number, u.bio, u.last_login_at, r.name AS role,
              inst.name AS institution_name, dept.name AS department_name, b.name AS batch_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN institutions inst ON inst.id = u.institution_id
       LEFT JOIN departments dept ON dept.id = u.department_id
       LEFT JOIN batches b ON b.id = u.batch_id
       WHERE u.id = ? LIMIT 1`,
      [req.user.id]
    );
    return res.json({ user: rows[0] });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load profile' });
  }
}

async function updateProfile(req, res) {
  try {
    const fullName = req.body.full_name ? sanitizeString(req.body.full_name) : req.user.full_name;
    const phone = req.body.phone !== undefined ? sanitizeString(req.body.phone) : null;
    const bio = req.body.bio !== undefined ? sanitizeString(req.body.bio) : null;

    await mysqlPool.query(
      `UPDATE users SET full_name = ?, phone = COALESCE(?, phone), bio = COALESCE(?, bio) WHERE id = ?`,
      [fullName, phone, bio, req.user.id]
    );
    return me(req, res);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update profile' });
  }
}

async function forgotPassword(req, res) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Valid email is required' });

    const [rows] = await mysqlPool.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (!rows.length) {
      return res.json({ message: 'If the email exists, a reset token has been generated.' });
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await mysqlPool.query(
      `INSERT INTO password_resets (user_id, token_hash, expires_at)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))`,
      [rows[0].id, tokenHash]
    );

    await logAudit({
      userId: rows[0].id,
      action: 'PASSWORD_RESET_REQUESTED',
      entityType: 'user',
      entityId: rows[0].id,
      ipAddress: req.ip,
    });

    return res.json({
      message: 'Password reset token generated (valid for 30 minutes).',
      reset_token_preview: env.nodeEnv === 'development' ? rawToken : undefined,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to process password reset request' });
  }
}

async function resetPassword(req, res) {
  try {
    const errMsg = requireFields(req.body, ['token', 'new_password']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const newPassword = String(req.body.new_password);
    if (newPassword.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

    const tokenHash = crypto.createHash('sha256').update(String(req.body.token)).digest('hex');
    const [rows] = await mysqlPool.query(
      `SELECT id, user_id FROM password_resets
       WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW()
       ORDER BY id DESC LIMIT 1`,
      [tokenHash]
    );

    if (!rows.length) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await mysqlPool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, rows[0].user_id]);
    await mysqlPool.query('UPDATE password_resets SET used_at = NOW() WHERE id = ?', [rows[0].id]);

    await logAudit({
      userId: rows[0].user_id,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'user',
      entityId: rows[0].user_id,
      ipAddress: req.ip,
    });

    return res.json({ message: 'Password updated successfully' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to reset password' });
  }
}

module.exports = {
  register,
  login,
  me,
  updateProfile,
  forgotPassword,
  resetPassword,
};
