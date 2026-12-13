const bcrypt = require('bcryptjs');
const { mysqlPool } = require('../config/db');
const { requireFields, isValidEmail, sanitizeString } = require('../utils/validate');
const { logAudit } = require('../services/auditService');
const { callPhpEndpoint } = require('../services/phpBridgeService');

async function listInstitutions(req, res) {
  try {
    const isSuper = req.user.role === 'super_admin';
    const [rows] = await mysqlPool.query(
      isSuper
        ? `SELECT i.*,
                  (SELECT COUNT(*) FROM users u WHERE u.institution_id = i.id AND u.role_id = 4) AS student_count,
                  (SELECT COUNT(*) FROM users u WHERE u.institution_id = i.id AND u.role_id = 3) AS mentor_count
           FROM institutions i ORDER BY i.id DESC`
        : `SELECT i.*,
                  (SELECT COUNT(*) FROM users u WHERE u.institution_id = i.id AND u.role_id = 4) AS student_count,
                  (SELECT COUNT(*) FROM users u WHERE u.institution_id = i.id AND u.role_id = 3) AS mentor_count
           FROM institutions i WHERE i.id = ?`,
      isSuper ? [] : [req.user.institution_id]
    );
    return res.json({ institutions: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load institutions' });
  }
}

async function createInstitution(req, res) {
  try {
    const errMsg = requireFields(req.body, ['name', 'code', 'email']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const [result] = await mysqlPool.query(
      `INSERT INTO institutions (name, code, email, phone, address, subscription_plan, max_students)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        sanitizeString(req.body.name),
        sanitizeString(req.body.code).toUpperCase(),
        String(req.body.email).trim().toLowerCase(),
        req.body.phone ? sanitizeString(req.body.phone) : null,
        req.body.address ? sanitizeString(req.body.address) : null,
        req.body.subscription_plan || 'professional',
        Number(req.body.max_students || 1000),
      ]
    );

    await logAudit({
      userId: req.user.id,
      action: 'INSTITUTION_CREATED',
      entityType: 'institution',
      entityId: result.insertId,
      ipAddress: req.ip,
    });

    return res.status(201).json({ id: result.insertId, message: 'Institution created' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create institution', details: err.message });
  }
}

async function updateInstitution(req, res) {
  try {
    const instId = req.user.role === 'super_admin' ? Number(req.params.id) : req.user.institution_id;
    await mysqlPool.query(
      `UPDATE institutions
       SET name = COALESCE(?, name),
           email = COALESCE(?, email),
           phone = COALESCE(?, phone),
           address = COALESCE(?, address),
           subscription_plan = COALESCE(?, subscription_plan),
           max_students = COALESCE(?, max_students),
           is_active = COALESCE(?, is_active)
       WHERE id = ?`,
      [
        req.body.name ? sanitizeString(req.body.name) : null,
        req.body.email ? String(req.body.email).trim().toLowerCase() : null,
        req.body.phone ? sanitizeString(req.body.phone) : null,
        req.body.address ? sanitizeString(req.body.address) : null,
        req.body.subscription_plan || null,
        req.body.max_students !== undefined ? Number(req.body.max_students) : null,
        req.body.is_active !== undefined ? (req.body.is_active ? 1 : 0) : null,
        instId,
      ]
    );
    return res.json({ message: 'Institution updated' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update institution' });
  }
}

async function listDepartments(req, res) {
  try {
    const instId = req.user.role === 'super_admin' && req.query.institution_id
      ? Number(req.query.institution_id)
      : req.user.institution_id;
    const sql = req.user.role === 'super_admin' && !req.query.institution_id
      ? `SELECT d.*, i.name AS institution_name FROM departments d JOIN institutions i ON i.id = d.institution_id ORDER BY d.id DESC`
      : `SELECT d.*, i.name AS institution_name FROM departments d JOIN institutions i ON i.id = d.institution_id WHERE d.institution_id = ? ORDER BY d.id DESC`;
    const [rows] = await mysqlPool.query(sql, req.user.role === 'super_admin' && !req.query.institution_id ? [] : [instId]);
    return res.json({ departments: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load departments' });
  }
}

async function createDepartment(req, res) {
  try {
    const errMsg = requireFields(req.body, ['name', 'code']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const instId = req.user.role === 'super_admin' && req.body.institution_id
      ? Number(req.body.institution_id)
      : req.user.institution_id;

    const [result] = await mysqlPool.query(
      `INSERT INTO departments (institution_id, name, code) VALUES (?, ?, ?)`,
      [instId, sanitizeString(req.body.name), sanitizeString(req.body.code).toUpperCase()]
    );
    return res.status(201).json({ id: result.insertId, message: 'Department created' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create department', details: err.message });
  }
}

async function listBatches(req, res) {
  try {
    const isSuperAll = req.user.role === 'super_admin' && !req.query.institution_id;
    const instId = req.query.institution_id ? Number(req.query.institution_id) : req.user.institution_id;
    const [rows] = await mysqlPool.query(
      `SELECT b.*, d.name AS department_name, i.name AS institution_name,
              (SELECT COUNT(*) FROM users u WHERE u.batch_id = b.id AND u.role_id = 4) AS student_count
       FROM batches b
       JOIN institutions i ON i.id = b.institution_id
       LEFT JOIN departments d ON d.id = b.department_id
       ${isSuperAll ? '' : 'WHERE b.institution_id = ?'}
       ORDER BY b.id DESC`,
      isSuperAll ? [] : [instId]
    );
    return res.json({ batches: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load batches' });
  }
}

async function createBatch(req, res) {
  try {
    const errMsg = requireFields(req.body, ['name']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const instId = req.user.role === 'super_admin' && req.body.institution_id
      ? Number(req.body.institution_id)
      : req.user.institution_id;

    const [result] = await mysqlPool.query(
      `INSERT INTO batches (institution_id, department_id, name, academic_year) VALUES (?, ?, ?, ?)`,
      [
        instId,
        req.body.department_id ? Number(req.body.department_id) : null,
        sanitizeString(req.body.name),
        sanitizeString(req.body.academic_year || '2026-2027'),
      ]
    );
    return res.status(201).json({ id: result.insertId, message: 'Batch created' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create batch', details: err.message });
  }
}

async function listUsers(req, res) {
  try {
    const conditions = [];
    const params = [];

    if (req.user.role === 'institution_admin') {
      conditions.push('u.institution_id = ?');
      params.push(req.user.institution_id);
    } else if (req.user.role === 'mentor') {
      conditions.push(`(u.id IN (SELECT student_id FROM mentor_assignments WHERE mentor_id = ? AND student_id IS NOT NULL)
                        OR u.batch_id IN (SELECT batch_id FROM mentor_assignments WHERE mentor_id = ? AND batch_id IS NOT NULL))`);
      params.push(req.user.id, req.user.id);
    }

    if (req.query.role) {
      conditions.push('r.name = ?');
      params.push(req.query.role);
    }
    if (req.query.batch_id) {
      conditions.push('u.batch_id = ?');
      params.push(Number(req.query.batch_id));
    }
    if (req.query.search) {
      conditions.push('(u.full_name LIKE ? OR u.email LIKE ?)');
      params.push(`%${req.query.search}%`, `%${req.query.search}%`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await mysqlPool.query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.registration_number, u.is_active,
              u.institution_id, u.department_id, u.batch_id, u.last_login_at, u.created_at,
              r.name AS role, i.name AS institution_name, d.name AS department_name, b.name AS batch_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN institutions i ON i.id = u.institution_id
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN batches b ON b.id = u.batch_id
       ${whereClause}
       ORDER BY u.id DESC
       LIMIT 300`,
      params
    );

    return res.json({ users: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load users' });
  }
}

async function createUser(req, res) {
  try {
    const errMsg = requireFields(req.body, ['full_name', 'email', 'password', 'role']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const roleName = String(req.body.role);
    if (req.user.role === 'institution_admin' && roleName === 'super_admin') {
      return res.status(403).json({ error: 'Institution Admin cannot create Super Admin' });
    }

    const email = String(req.body.email).trim().toLowerCase();
    if (!isValidEmail(email)) return res.status(400).json({ error: 'Invalid email' });

    const [roleRows] = await mysqlPool.query('SELECT id FROM roles WHERE name = ? LIMIT 1', [roleName]);
    if (!roleRows.length) return res.status(400).json({ error: 'Invalid role' });

    const instId = req.user.role === 'super_admin'
      ? (req.body.institution_id ? Number(req.body.institution_id) : null)
      : req.user.institution_id;

    const passwordHash = await bcrypt.hash(String(req.body.password), 12);
    const [result] = await mysqlPool.query(
      `INSERT INTO users (role_id, institution_id, department_id, batch_id, full_name, email, password_hash, phone, registration_number)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        roleRows[0].id,
        instId,
        req.body.department_id ? Number(req.body.department_id) : null,
        req.body.batch_id ? Number(req.body.batch_id) : null,
        sanitizeString(req.body.full_name),
        email,
        passwordHash,
        req.body.phone ? sanitizeString(req.body.phone) : null,
        req.body.registration_number ? sanitizeString(req.body.registration_number) : null,
      ]
    );

    await logAudit({
      userId: req.user.id,
      action: 'USER_CREATED',
      entityType: 'user',
      entityId: result.insertId,
      ipAddress: req.ip,
      details: { role: roleName, email },
    });

    return res.status(201).json({ id: result.insertId, message: 'User created successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Email already exists' });
    }
    return res.status(500).json({ error: 'Failed to create user', details: err.message });
  }
}

async function toggleUserStatus(req, res) {
  try {
    const targetId = Number(req.params.id);
    if (targetId === req.user.id) {
      return res.status(400).json({ error: 'Cannot deactivate your own account' });
    }
    await mysqlPool.query(
      `UPDATE users SET is_active = NOT is_active WHERE id = ? ${req.user.role === 'institution_admin' ? 'AND institution_id = ?' : ''}`,
      req.user.role === 'institution_admin' ? [targetId, req.user.institution_id] : [targetId]
    );
    return res.json({ message: 'User status updated' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update user status' });
  }
}

async function assignMentor(req, res) {
  try {
    const errMsg = requireFields(req.body, ['mentor_id']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    await mysqlPool.query(
      `INSERT IGNORE INTO mentor_assignments (mentor_id, student_id, batch_id) VALUES (?, ?, ?)`,
      [
        Number(req.body.mentor_id),
        req.body.student_id ? Number(req.body.student_id) : null,
        req.body.batch_id ? Number(req.body.batch_id) : null,
      ]
    );
    return res.status(201).json({ message: 'Mentor assigned successfully' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to assign mentor' });
  }
}

async function importStudentsViaPhp(req, res) {
  try {
    const errMsg = requireFields(req.body, ['csv_content']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const instId = req.user.role === 'super_admin' && req.body.institution_id
      ? Number(req.body.institution_id)
      : req.user.institution_id;

    const result = await callPhpEndpoint('/api/students/import.php', {
      method: 'POST',
      body: {
        institution_id: instId,
        department_id: req.body.department_id ? Number(req.body.department_id) : null,
        batch_id: req.body.batch_id ? Number(req.body.batch_id) : null,
        csv_content: req.body.csv_content,
      },
    });

    await logAudit({
      userId: req.user.id,
      action: 'STUDENTS_BULK_IMPORTED_PHP',
      entityType: 'user',
      ipAddress: req.ip,
      details: result.data,
    });

    return res.json(result.data);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

async function getAuditLogs(req, res) {
  try {
    const [rows] = await mysqlPool.query(
      `SELECT al.*, u.full_name AS actor_name, u.email AS actor_email
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.user_id
       ORDER BY al.id DESC LIMIT 200`
    );
    return res.json({ audit_logs: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load audit logs' });
  }
}

async function getSettings(req, res) {
  try {
    const [rows] = await mysqlPool.query('SELECT setting_key, setting_value, updated_at FROM platform_settings');
    return res.json({ settings: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load settings' });
  }
}

async function updateSettings(req, res) {
  try {
    const entries = Object.entries(req.body || {});
    for (const [key, value] of entries) {
      await mysqlPool.query(
        `INSERT INTO platform_settings (setting_key, setting_value) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
        [sanitizeString(key), String(value)]
      );
    }
    await logAudit({
      userId: req.user.id,
      action: 'PLATFORM_SETTINGS_UPDATED',
      entityType: 'platform_settings',
      ipAddress: req.ip,
    });
    return res.json({ message: 'Settings updated' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update settings' });
  }
}

module.exports = {
  listInstitutions,
  createInstitution,
  updateInstitution,
  listDepartments,
  createDepartment,
  listBatches,
  createBatch,
  listUsers,
  createUser,
  toggleUserStatus,
  assignMentor,
  importStudentsViaPhp,
  getAuditLogs,
  getSettings,
  updateSettings,
};
