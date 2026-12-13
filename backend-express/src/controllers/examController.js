const { mysqlPool } = require('../config/db');
const { requireFields, sanitizeString } = require('../utils/validate');
const { logAudit, notifyUsers } = require('../services/auditService');

async function listTemplates(req, res) {
  try {
    const [rows] = await mysqlPool.query(
      `SELECT et.*, pc.name AS category_name
       FROM examination_templates et
       LEFT JOIN programming_categories pc ON pc.id = et.category_id
       ORDER BY et.id ASC`
    );
    return res.json({ templates: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load templates' });
  }
}

async function listExams(req, res) {
  try {
    const conditions = [];
    const params = [];

    if (req.user.role === 'institution_admin') {
      conditions.push('(e.institution_id = ? OR e.institution_id IS NULL)');
      params.push(req.user.institution_id);
    } else if (req.user.role === 'mentor') {
      conditions.push('(e.created_by = ? OR e.institution_id = ?)');
      params.push(req.user.id, req.user.institution_id);
    }

    if (req.query.category_id) {
      conditions.push('e.category_id = ?');
      params.push(Number(req.query.category_id));
    }
    if (req.query.status) {
      conditions.push('e.status = ?');
      params.push(req.query.status);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await mysqlPool.query(
      `SELECT e.*, pc.name AS category_name, u.full_name AS creator_name,
              (SELECT COUNT(*) FROM exam_attempts ea WHERE ea.examination_id = e.id AND ea.status != 'in_progress') AS completed_attempts,
              (SELECT COUNT(*) FROM examination_assignments eas WHERE eas.examination_id = e.id) AS assignment_count
       FROM examinations e
       JOIN programming_categories pc ON pc.id = e.category_id
       JOIN users u ON u.id = e.created_by
       ${whereClause}
       ORDER BY e.id DESC`,
      params
    );

    return res.json({ exams: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load examinations' });
  }
}

async function createExam(req, res) {
  const conn = await mysqlPool.getConnection();
  try {
    const errMsg = requireFields(req.body, ['title', 'category_id', 'total_questions', 'duration_minutes']);
    if (errMsg) return res.status(400).json({ error: errMsg });

    const categoryId = Number(req.body.category_id);
    const totalQuestionsRequested = Number(req.body.total_questions);
    const difficultyFilter = req.body.difficulty_filter || 'All';
    const topicIds = Array.isArray(req.body.topic_ids) ? req.body.topic_ids.map(Number) : [];
    const manualQuestionIds = Array.isArray(req.body.question_ids) ? req.body.question_ids.map(Number) : [];

    let selectedQuestions = [];
    if (manualQuestionIds.length > 0) {
      const [qRows] = await conn.query(
        `SELECT id, marks FROM questions WHERE id IN (?) AND is_active = 1 AND review_status = 'approved'`,
        [manualQuestionIds]
      );
      selectedQuestions = qRows;
    } else {
      const qConds = ['category_id = ?', 'is_active = 1', "review_status = 'approved'"];
      const qParams = [categoryId];
      if (difficultyFilter !== 'All') {
        qConds.push('difficulty = ?');
        qParams.push(difficultyFilter);
      }
      if (topicIds.length > 0) {
        qConds.push('topic_id IN (?)');
        qParams.push(topicIds);
      }
      const [qRows] = await conn.query(
        `SELECT id, marks FROM questions WHERE ${qConds.join(' AND ')} ORDER BY RAND() LIMIT ?`,
        [...qParams, totalQuestionsRequested]
      );
      selectedQuestions = qRows;
    }

    if (selectedQuestions.length === 0) {
      return res.status(400).json({ error: 'No active questions match the selected category/topic/difficulty filters.' });
    }

    const totalMarks = selectedQuestions.reduce((acc, q) => acc + Number(q.marks || 2), 0);
    const passingMarks = req.body.passing_marks !== undefined
      ? Number(req.body.passing_marks)
      : Number((totalMarks * 0.6).toFixed(2));

    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO examinations (
        institution_id, created_by, category_id, template_id, title, description, instructions,
        difficulty_filter, total_questions, duration_minutes, total_marks, passing_marks,
        negative_marking_enabled, randomize_questions, randomize_options, attempt_limit,
        instant_result, show_explanations, certificate_enabled, certificate_min_percentage,
        is_practice, status, start_time, end_time
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.role === 'super_admin' ? (req.body.institution_id || null) : req.user.institution_id,
        req.user.id,
        categoryId,
        req.body.template_id ? Number(req.body.template_id) : null,
        sanitizeString(req.body.title),
        req.body.description ? sanitizeString(req.body.description) : null,
        req.body.instructions ? String(req.body.instructions) : 'Read every question carefully. Answers auto-save automatically.',
        difficultyFilter,
        selectedQuestions.length,
        Number(req.body.duration_minutes),
        totalMarks,
        passingMarks,
        req.body.negative_marking_enabled ? 1 : 0,
        req.body.randomize_questions !== false ? 1 : 0,
        req.body.randomize_options !== false ? 1 : 0,
        Number(req.body.attempt_limit || 1),
        req.body.instant_result !== false ? 1 : 0,
        req.body.show_explanations !== false ? 1 : 0,
        req.body.certificate_enabled !== false ? 1 : 0,
        Number(req.body.certificate_min_percentage || 60),
        req.body.is_practice ? 1 : 0,
        req.body.status || 'active',
        req.body.start_time || null,
        req.body.end_time || null,
      ]
    );

    const examId = result.insertId;
    for (let i = 0; i < selectedQuestions.length; i += 1) {
      await conn.query(
        `INSERT INTO examination_questions (examination_id, question_id, sort_order) VALUES (?, ?, ?)`,
        [examId, selectedQuestions[i].id, i + 1]
      );
    }

    await conn.commit();

    await logAudit({
      userId: req.user.id,
      action: 'EXAM_CREATED',
      entityType: 'examination',
      entityId: examId,
      ipAddress: req.ip,
      details: { title: req.body.title, question_count: selectedQuestions.length },
    });

    return res.status(201).json({
      id: examId,
      total_questions: selectedQuestions.length,
      total_marks: totalMarks,
      message: 'Examination created successfully',
    });
  } catch (err) {
    await conn.rollback();
    return res.status(500).json({ error: 'Failed to create examination', details: err.message });
  } finally {
    conn.release();
  }
}

async function assertExamScope(examId, user) {
  const [rows] = await mysqlPool.query('SELECT id, title, institution_id, created_by FROM examinations WHERE id = ? LIMIT 1', [examId]);
  if (!rows.length) return { errorStatus: 404, error: 'Examination not found' };
  const exam = rows[0];
  if (user.role === 'institution_admin' && exam.institution_id && exam.institution_id !== user.institution_id) {
    return { errorStatus: 403, error: 'Forbidden: examination belongs to another institution' };
  }
  if (user.role === 'mentor' && exam.created_by !== user.id && exam.institution_id !== user.institution_id) {
    return { errorStatus: 403, error: 'Forbidden: unauthorized examination access' };
  }
  return { exam };
}

async function updateExamStatus(req, res) {
  try {
    const examId = Number(req.params.id);
    const scope = await assertExamScope(examId, req.user);
    if (scope.error) return res.status(scope.errorStatus).json({ error: scope.error });

    await mysqlPool.query(
      `UPDATE examinations SET
        status = COALESCE(?, status),
        start_time = COALESCE(?, start_time),
        end_time = COALESCE(?, end_time),
        instant_result = COALESCE(?, instant_result),
        show_explanations = COALESCE(?, show_explanations)
       WHERE id = ?`,
      [
        req.body.status || null,
        req.body.start_time || null,
        req.body.end_time || null,
        req.body.instant_result !== undefined ? (req.body.instant_result ? 1 : 0) : null,
        req.body.show_explanations !== undefined ? (req.body.show_explanations ? 1 : 0) : null,
        examId,
      ]
    );
    return res.json({ message: 'Examination updated' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update examination' });
  }
}

async function assignExam(req, res) {
  try {
    const examId = Number(req.params.id);
    const scope = await assertExamScope(examId, req.user);
    if (scope.error) return res.status(scope.errorStatus).json({ error: scope.error });
    const examRows = [scope.exam];

    const studentIds = Array.isArray(req.body.student_ids) ? req.body.student_ids.map(Number) : [];
    const batchIds = Array.isArray(req.body.batch_ids) ? req.body.batch_ids.map(Number) : [];
    const departmentIds = Array.isArray(req.body.department_ids) ? req.body.department_ids.map(Number) : [];

    if (!studentIds.length && !batchIds.length && !departmentIds.length) {
      return res.status(400).json({ error: 'Provide student_ids, batch_ids, or department_ids' });
    }

    const notifiedUserIds = new Set();

    for (const sid of studentIds) {
      await mysqlPool.query(
        `INSERT INTO examination_assignments (examination_id, student_id, assigned_by) VALUES (?, ?, ?)`,
        [examId, sid, req.user.id]
      );
      notifiedUserIds.add(sid);
    }

    for (const bid of batchIds) {
      await mysqlPool.query(
        `INSERT INTO examination_assignments (examination_id, batch_id, assigned_by) VALUES (?, ?, ?)`,
        [examId, bid, req.user.id]
      );
      const [students] = await mysqlPool.query('SELECT id FROM users WHERE batch_id = ? AND role_id = 4', [bid]);
      students.forEach((s) => notifiedUserIds.add(s.id));
    }

    for (const did of departmentIds) {
      await mysqlPool.query(
        `INSERT INTO examination_assignments (examination_id, department_id, assigned_by) VALUES (?, ?, ?)`,
        [examId, did, req.user.id]
      );
      const [students] = await mysqlPool.query('SELECT id FROM users WHERE department_id = ? AND role_id = 4', [did]);
      students.forEach((s) => notifiedUserIds.add(s.id));
    }

    await notifyUsers([...notifiedUserIds], {
      type: 'exam_assigned',
      title: 'New Examination Assigned',
      message: `You have been assigned "${examRows[0].title}".`,
      link: '/student/exams',
    });

    return res.status(201).json({ message: 'Examination assigned and students notified', notified_count: notifiedUserIds.size });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to assign examination', details: err.message });
  }
}

async function getExamAttempts(req, res) {
  try {
    const examId = Number(req.params.id);
    const scope = await assertExamScope(examId, req.user);
    if (scope.error) return res.status(scope.errorStatus).json({ error: scope.error });

    const [rows] = await mysqlPool.query(
      `SELECT ea.*, u.full_name AS student_name, u.email AS student_email, b.name AS batch_name
       FROM exam_attempts ea
       JOIN users u ON u.id = ea.student_id
       LEFT JOIN batches b ON b.id = u.batch_id
       WHERE ea.examination_id = ?
       ORDER BY ea.id DESC`,
      [examId]
    );
    return res.json({ attempts: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load exam attempts' });
  }
}

module.exports = {
  listTemplates,
  listExams,
  createExam,
  updateExamStatus,
  assignExam,
  getExamAttempts,
};
