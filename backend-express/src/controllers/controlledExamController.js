const { mysqlPool } = require('../config/db');
const { importRosterFromBuffer } = require('../services/rosterImportService');
const { logAudit, notifyUsers } = require('../services/auditService');
const { evaluateAttemptInternal } = require('./attemptController');

async function importStudentRoster(req, res) {
  try {
    if (!req.file) return res.status(400).json({ error: 'Upload an Excel or CSV student roster file' });
    const instId = req.user.role === 'super_admin' ? Number(req.body.institution_id || 1) : req.user.institution_id;
    const deptId = req.body.department_id ? Number(req.body.department_id) : 1;

    const result = await importRosterFromBuffer(req.file.buffer, req.file.originalname, req.user.id, instId, deptId);
    await logAudit({
      userId: req.user.id,
      action: 'DSATM_ROSTER_IMPORTED',
      entityType: 'student_roster_import',
      entityId: result.import_id,
      ipAddress: req.ip,
      details: { imported: result.imported_count, duplicates: result.duplicate_count, flagged: result.flagged_count },
    });
    return res.status(201).json(result);
  } catch (err) {
    return res.status(500).json({ error: 'Roster import failed', details: err.message });
  }
}

async function listRosterStudents(req, res) {
  try {
    const instId = req.user.role === 'super_admin' && req.query.institution_id
      ? Number(req.query.institution_id)
      : (req.user.institution_id || 1);
    const examId = req.query.examination_id ? Number(req.query.examination_id) : null;

    const [students] = await mysqlPool.query(
      `SELECT u.id, u.full_name, u.email, u.registration_number, u.phone, u.bio, u.is_active,
              d.name AS department_name, b.name AS batch_name,
              ${examId ? `(SELECT COUNT(*) FROM examination_assignments ea WHERE ea.examination_id = ? AND ea.student_id = u.id) AS is_assigned` : '0 AS is_assigned'}
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN batches b ON b.id = u.batch_id
       WHERE u.role_id = 4 AND u.institution_id = ?
       ORDER BY u.registration_number ASC, u.id ASC`,
      examId ? [examId, instId] : [instId]
    );
    return res.json({ students });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load roster students' });
  }
}

async function createMasterExamination(req, res) {
  const conn = await mysqlPool.getConnection();
  try {
    const title = req.body.title || 'DSATM – Programming Technology Assessment 2026';
    const durationMinutes = Number(req.body.duration_minutes || 60);
    const instId = req.user.role === 'super_admin' ? Number(req.body.institution_id || 1) : req.user.institution_id;
    const totalRequested = Number(req.body.total_questions || 100);

    // Pull official imported questions in fixed sequential order (no randomization)
    const [qRows] = await conn.query(
      `SELECT q.id, q.source_question_no, q.title, q.statement, q.code_snippet, q.marks, q.negative_marks,
              q.difficulty, q.question_format, t.name AS topic_name, pc.name AS category_name
       FROM questions q
       JOIN topics t ON t.id = q.topic_id
       JOIN programming_categories pc ON pc.id = q.category_id
       WHERE q.is_active = 1 AND q.review_status IN ('approved', 'unmapped')
       ORDER BY COALESCE(q.source_question_no, 9999) ASC, q.id ASC
       LIMIT ?`,
      [totalRequested]
    );

    if (!qRows.length) return res.status(400).json({ error: 'No questions available to create master examination' });

    const qIds = qRows.map((q) => q.id);
    const [optRows] = await conn.query(
      `SELECT id, question_id, option_label, option_text, sort_order FROM question_options WHERE question_id IN (?) ORDER BY sort_order ASC, id ASC`,
      [qIds]
    );
    const optMap = new Map();
    optRows.forEach((o) => {
      if (!optMap.has(o.question_id)) optMap.set(o.question_id, []);
      optMap.get(o.question_id).push(o);
    });

    const immutableSnapshot = qRows.map((q, idx) => ({
      ...q,
      question_number: idx + 1,
      options: optMap.get(q.id) || [],
    }));

    const totalMarks = qRows.reduce((s, q) => s + Number(q.marks || 1), 0);
    const passingMarks = req.body.passing_marks !== undefined ? Number(req.body.passing_marks) : Number((totalMarks * 0.5).toFixed(2));
    const instructions = req.body.instructions || [
      '• Total questions: ' + qRows.length,
      '• Options per question: 4',
      '• Examination duration: ' + durationMinutes + ' minutes (Server-controlled)',
      '• Marking: ' + totalMarks + ' marks total; 1 attempt per student',
      '• Question order is fixed (1 to ' + qRows.length + '), one question per screen',
      '• Browser full-screen mode is required; tab switches and focus exits are logged',
    ].join('\n');

    await conn.beginTransaction();
    const [ins] = await conn.query(
      `INSERT INTO examinations (
        institution_id, created_by, category_id, title, description, instructions, published_snapshot_json,
        difficulty_filter, total_questions, duration_minutes, total_marks, passing_marks,
        negative_marking_enabled, randomize_questions, randomize_options,
        require_fullscreen, require_camera, require_microphone, require_screenshare,
        max_violations, auto_submit_on_violation, allow_previous,
        attempt_limit, instant_result, show_explanations, certificate_enabled,
        is_practice, is_master_exam, status
      ) VALUES (?, ?, 3, ?, ?, ?, ?, 'All', ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 1, 0, 1, 'active')`,
      [
        instId,
        req.user.id,
        title,
        `Official DSATM Controlled Online Assessment (${qRows.length} sequential questions, 1 attempt).`,
        instructions,
        JSON.stringify(immutableSnapshot),
        qRows.length,
        durationMinutes,
        totalMarks,
        passingMarks,
        req.body.negative_marking_enabled ? 1 : 0,
        req.body.require_fullscreen !== false ? 1 : 0,
        req.body.require_camera ? 1 : 0,
        req.body.require_microphone ? 1 : 0,
        req.body.require_screenshare ? 1 : 0,
        Number(req.body.max_violations || 5),
        req.body.auto_submit_on_violation ? 1 : 0,
        req.body.allow_previous !== false ? 1 : 0,
        req.body.instant_result !== false ? 1 : 0,
        req.body.show_explanations ? 1 : 0,
      ]
    );

    const examId = ins.insertId;
    for (let i = 0; i < qRows.length; i += 1) {
      await conn.query(
        'INSERT INTO examination_questions (examination_id, question_id, sort_order) VALUES (?, ?, ?)',
        [examId, qRows[i].id, i + 1]
      );
    }

    await conn.commit();
    await logAudit({
      userId: req.user.id,
      action: 'MASTER_EXAM_PUBLISHED',
      entityType: 'examination',
      entityId: examId,
      ipAddress: req.ip,
      details: { total_questions: qRows.length, duration_minutes: durationMinutes },
    });

    return res.status(201).json({ id: examId, title, total_questions: qRows.length, total_marks: totalMarks });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: 'Failed to create master examination', details: err.message });
  } finally {
    conn.release();
  }
}

async function assignExamToAllStudents(req, res) {
  const conn = await mysqlPool.getConnection();
  try {
    const examId = Number(req.params.id);
    const [examRows] = await conn.query('SELECT id, title, institution_id FROM examinations WHERE id = ? LIMIT 1', [examId]);
    if (!examRows.length) return res.status(404).json({ error: 'Examination not found' });
    const exam = examRows[0];

    const instId = exam.institution_id || req.user.institution_id || 1;
    const studentIdsFilter = Array.isArray(req.body.student_ids) && req.body.student_ids.length
      ? req.body.student_ids.map(Number)
      : null;

    const [eligible] = await conn.query(
      `SELECT id FROM users WHERE role_id = 4 AND is_active = 1 AND institution_id = ? ${studentIdsFilter ? 'AND id IN (?)' : ''}`,
      studentIdsFilter ? [instId, studentIdsFilter] : [instId]
    );

    await conn.beginTransaction();
    let newlyAssigned = 0;
    const notifyIds = [];
    for (const s of eligible) {
      const [exists] = await conn.query(
        'SELECT id FROM examination_assignments WHERE examination_id = ? AND student_id = ? LIMIT 1',
        [examId, s.id]
      );
      if (!exists.length) {
        await conn.query(
          'INSERT INTO examination_assignments (examination_id, student_id, assigned_by) VALUES (?, ?, ?)',
          [examId, s.id, req.user.id]
        );
        newlyAssigned += 1;
        notifyIds.push(s.id);
      }
      await conn.query(
        `INSERT IGNORE INTO exam_checkins (examination_id, student_id, exam_stage) VALUES (?, ?, 'waiting')`,
        [examId, s.id]
      );
    }
    await conn.commit();

    if (notifyIds.length) {
      await notifyUsers(notifyIds, {
        type: 'exam_assigned',
        title: 'DSATM Master Examination Assigned',
        message: `You are assigned "${exam.title}". Complete verification and pre-exam checks before starting.`,
        link: `/student/controlled-exam/${examId}`,
      });
    }

    await logAudit({
      userId: req.user.id,
      action: 'EXAM_ASSIGNED_TO_ALL_STUDENTS',
      entityType: 'examination',
      entityId: examId,
      ipAddress: req.ip,
      details: { total_eligible: eligible.length, newly_assigned: newlyAssigned },
    });

    return res.json({
      examination_id: examId,
      examination_title: exam.title,
      total_eligible: eligible.length,
      newly_assigned: newlyAssigned,
      already_assigned: eligible.length - newlyAssigned,
      message: `Examination assigned to ${eligible.length} eligible students.`,
    });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: 'Failed to assign examination to all students', details: err.message });
  } finally {
    conn.release();
  }
}

async function removeStudentAssignment(req, res) {
  try {
    const examId = Number(req.params.id);
    const studentId = Number(req.params.studentId);
    const [att] = await mysqlPool.query(
      'SELECT id FROM exam_attempts WHERE examination_id = ? AND student_id = ? LIMIT 1',
      [examId, studentId]
    );
    if (att.length) return res.status(409).json({ error: 'Cannot remove assignment after student has started attempt' });

    await mysqlPool.query('DELETE FROM examination_assignments WHERE examination_id = ? AND student_id = ?', [examId, studentId]);
    await mysqlPool.query('DELETE FROM exam_checkins WHERE examination_id = ? AND student_id = ?', [examId, studentId]);
    return res.json({ message: 'Assignment removed' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to remove assignment' });
  }
}

// Student Pre-Exam Verification & Environment Checks
async function verifyStudentCheckin(req, res) {
  try {
    const examId = Number(req.body.examination_id);
    const fullName = String(req.body.full_name || '').trim().toLowerCase();
    const studentIdCode = String(req.body.student_id || '').trim().toUpperCase();
    const email = String(req.body.email || '').trim().toLowerCase();

    if (!examId || !fullName || !studentIdCode || !email) {
      return res.status(400).json({ error: 'All verification fields are required' });
    }

    const [userRows] = await mysqlPool.query(
      `SELECT id, full_name, email, registration_number, is_active, batch_id, department_id
       FROM users WHERE id = ? LIMIT 1`,
      [req.user.id]
    );
    const u = userRows[0];
    if (!u || !u.is_active) return res.status(403).json({ error: 'Student account is inactive' });

    if (
      u.full_name.trim().toLowerCase() !== fullName ||
      u.email.trim().toLowerCase() !== email ||
      String(u.registration_number || '').trim().toUpperCase() !== studentIdCode
    ) {
      return res.status(403).json({ error: 'Identity verification failed: details do not match your registered roster record.' });
    }

    const [assign] = await mysqlPool.query(
      `SELECT id FROM examination_assignments
       WHERE examination_id = ?
         AND (student_id = ? OR (? IS NOT NULL AND batch_id = ?) OR (? IS NOT NULL AND department_id = ?))
       LIMIT 1`,
      [examId, u.id, u.batch_id, u.batch_id, u.department_id, u.department_id]
    );
    if (!assign.length) return res.status(403).json({ error: 'You are not assigned to this examination.' });

    const [completed] = await mysqlPool.query(
      `SELECT id FROM exam_attempts WHERE examination_id = ? AND student_id = ? AND status IN ('submitted', 'auto_submitted') LIMIT 1`,
      [examId, u.id]
    );
    if (completed.length) return res.status(409).json({ error: 'You have already completed this examination.' });

    await mysqlPool.query(
      `INSERT INTO exam_checkins (examination_id, student_id, exam_stage, verified_at)
       VALUES (?, ?, 'verifying', NOW())
       ON DUPLICATE KEY UPDATE verified_at = NOW(), exam_stage = IF(exam_stage IN ('attempting', 'submitted'), exam_stage, 'verifying')`,
      [examId, u.id]
    );

    const [examRows] = await mysqlPool.query(
      `SELECT id, title, instructions, total_questions, duration_minutes, total_marks, passing_marks,
              require_fullscreen, require_camera, require_microphone, require_screenshare, allow_previous
       FROM examinations WHERE id = ? LIMIT 1`,
      [examId]
    );

    return res.json({ verified: true, examination: examRows[0] });
  } catch (err) {
    return res.status(500).json({ error: 'Verification failed', details: err.message });
  }
}

async function acceptExamInstructions(req, res) {
  try {
    const examId = Number(req.body.examination_id);
    await mysqlPool.query(
      `UPDATE exam_checkins
       SET instructions_accepted_at = NOW(), instruction_version = 'DSATM-2026-v1', exam_stage = 'precheck'
       WHERE examination_id = ? AND student_id = ?`,
      [examId, req.user.id]
    );
    return res.json({ accepted: true, timestamp: new Date().toISOString() });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to record instruction acceptance' });
  }
}

async function saveEnvironmentChecks(req, res) {
  try {
    const examId = Number(req.body.examination_id);
    const checks = req.body.checks || {};
    const allPassed = Boolean(req.body.all_passed);

    await mysqlPool.query(
      `UPDATE exam_checkins
       SET env_checks_json = ?,
           permission_status = ?,
           exam_stage = ?,
           last_heartbeat_at = NOW()
       WHERE examination_id = ? AND student_id = ?`,
      [JSON.stringify(checks), allPassed ? 'passed' : 'failed', allPassed ? 'ready' : 'precheck', examId, req.user.id]
    );
    return res.json({ saved: true, permission_status: allPassed ? 'passed' : 'failed' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save environment checks' });
  }
}

async function recordExamViolation(req, res) {
  try {
    const examId = Number(req.body.examination_id);
    const attemptId = req.body.attempt_id ? Number(req.body.attempt_id) : null;
    const eventType = String(req.body.event_type || 'FOCUS_LOST').slice(0, 75);

    await mysqlPool.query(
      `UPDATE exam_checkins
       SET violation_count = violation_count + 1,
           last_heartbeat_at = NOW(),
           exam_stage = IF(violation_count + 1 >= 3, 'flagged', exam_stage)
       WHERE examination_id = ? AND student_id = ?`,
      [examId, req.user.id]
    );

    const [[ci]] = await mysqlPool.query(
      'SELECT violation_count FROM exam_checkins WHERE examination_id = ? AND student_id = ? LIMIT 1',
      [examId, req.user.id]
    );
    const count = ci ? ci.violation_count : 1;

    await mysqlPool.query(
      `INSERT INTO exam_violations (attempt_id, examination_id, student_id, event_type, violation_number, details_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [attemptId, examId, req.user.id, eventType, count, JSON.stringify(req.body.details || {})]
    );

    const [[ex]] = await mysqlPool.query(
      'SELECT max_violations, auto_submit_on_violation FROM examinations WHERE id = ? LIMIT 1',
      [examId]
    );

    let autoSubmitted = false;
    if (ex && ex.auto_submit_on_violation && count >= ex.max_violations && attemptId) {
      await evaluateAttemptInternal(attemptId, 'auto_submitted');
      await mysqlPool.query(
        "UPDATE exam_checkins SET exam_stage = 'submitted' WHERE examination_id = ? AND student_id = ?",
        [examId, req.user.id]
      );
      autoSubmitted = true;
    }

    return res.json({ recorded: true, violation_count: count, auto_submitted: autoSubmitted });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to record violation' });
  }
}

async function getLiveControlRoom(req, res) {
  try {
    const examId = Number(req.params.examId);
    const [examRows] = await mysqlPool.query('SELECT id, title, total_questions, duration_minutes, status FROM examinations WHERE id = ? LIMIT 1', [examId]);
    if (!examRows.length) return res.status(404).json({ error: 'Examination not found' });

    const [rows] = await mysqlPool.query(
      `SELECT u.id AS student_id, u.full_name AS student_name, u.registration_number, u.email,
              d.name AS department_name,
              COALESCE(ec.exam_stage, 'waiting') AS exam_stage,
              ec.verified_at, ec.instructions_accepted_at, COALESCE(ec.permission_status, 'pending') AS permission_status,
              COALESCE(ec.violation_count, 0) AS violation_count,
              ea.id AS attempt_id, ea.status AS attempt_status, ea.started_at, ea.submitted_at,
              ea.obtained_marks, ea.total_marks, ea.percentage, ea.passed,
              GREATEST(0, COALESCE(TIMESTAMPDIFF(SECOND, NOW(), ea.expires_at), 0)) AS remaining_seconds
       FROM examination_assignments eas
       JOIN users u ON u.id = eas.student_id
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN exam_checkins ec ON ec.examination_id = eas.examination_id AND ec.student_id = u.id
       LEFT JOIN exam_attempts ea ON ea.examination_id = eas.examination_id AND ea.student_id = u.id
       WHERE eas.examination_id = ?
       ORDER BY u.registration_number ASC, u.id ASC`,
      [examId]
    );

    const summary = {
      total_assigned: rows.length,
      verified: rows.filter((r) => Boolean(r.verified_at)).length,
      waiting: rows.filter((r) => r.exam_stage === 'waiting').length,
      precheck: rows.filter((r) => r.exam_stage === 'verifying' || r.exam_stage === 'precheck').length,
      ready: rows.filter((r) => r.exam_stage === 'ready').length,
      attempting: rows.filter((r) => r.attempt_status === 'in_progress' || r.exam_stage === 'attempting').length,
      submitted: rows.filter((r) => r.attempt_status === 'submitted' || r.attempt_status === 'auto_submitted' || r.exam_stage === 'submitted').length,
      disconnected: rows.filter((r) => r.exam_stage === 'disconnected').length,
      flagged: rows.filter((r) => r.violation_count >= 3 || r.exam_stage === 'flagged').length,
    };

    const [violations] = await mysqlPool.query(
      `SELECT ev.*, u.full_name AS student_name, u.registration_number
       FROM exam_violations ev
       JOIN users u ON u.id = ev.student_id
       WHERE ev.examination_id = ?
       ORDER BY ev.id DESC LIMIT 100`,
      [examId]
    );

    return res.json({ examination: examRows[0], summary, students: rows, recent_violations: violations });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load control room', details: err.message });
  }
}

module.exports = {
  importStudentRoster,
  listRosterStudents,
  createMasterExamination,
  assignExamToAllStudents,
  removeStudentAssignment,
  verifyStudentCheckin,
  acceptExamInstructions,
  saveEnvironmentChecks,
  recordExamViolation,
  getLiveControlRoom,
};
