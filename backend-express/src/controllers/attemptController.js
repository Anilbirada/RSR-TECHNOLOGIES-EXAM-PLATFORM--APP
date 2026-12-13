const crypto = require('crypto');
const { mysqlPool } = require('../config/db');
const { createNotification, logAudit } = require('../services/auditService');
const { syncAttemptToPostgres } = require('../services/analyticsSyncService');

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function listStudentExams(req, res) {
  try {
    const studentId = req.user.id;
    const [rows] = await mysqlPool.query(
      `SELECT DISTINCT e.*, pc.name AS category_name,
              (SELECT COUNT(*) FROM exam_attempts ea WHERE ea.examination_id = e.id AND ea.student_id = ?) AS attempts_used,
              (SELECT ea2.id FROM exam_attempts ea2 WHERE ea2.examination_id = e.id AND ea2.student_id = ? AND ea2.status = 'in_progress' ORDER BY ea2.id DESC LIMIT 1) AS active_attempt_id,
              (SELECT ea3.id FROM exam_attempts ea3 WHERE ea3.examination_id = e.id AND ea3.student_id = ? AND ea3.status IN ('submitted', 'auto_submitted') ORDER BY ea3.id DESC LIMIT 1) AS latest_completed_attempt_id
       FROM examinations e
       JOIN programming_categories pc ON pc.id = e.category_id
       LEFT JOIN examination_assignments eas ON eas.examination_id = e.id
       WHERE e.status IN ('active', 'scheduled')
         AND (
           e.is_practice = 1
           OR eas.student_id = ?
           OR (? IS NOT NULL AND eas.batch_id = ?)
           OR (? IS NOT NULL AND eas.department_id = ?)
         )
       ORDER BY e.id DESC`,
      [
        studentId,
        studentId,
        studentId,
        studentId,
        req.user.batch_id,
        req.user.batch_id,
        req.user.department_id,
        req.user.department_id,
      ]
    );
    return res.json({ exams: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load assigned examinations', details: err.message });
  }
}

async function startOrResumeAttempt(req, res) {
  try {
    const examId = Number(req.body.examination_id);
    const studentId = req.user.id;

    const [examRows] = await mysqlPool.query(
      `SELECT e.*, pc.name AS category_name
       FROM examinations e
       JOIN programming_categories pc ON pc.id = e.category_id
       WHERE e.id = ? LIMIT 1`,
      [examId]
    );
    if (!examRows.length) return res.status(404).json({ error: 'Examination not found' });
    const exam = examRows[0];

    if (exam.status !== 'active') {
      return res.status(400).json({ error: 'Examination is not currently active' });
    }
    if (!exam.is_practice) {
      const [assignRows] = await mysqlPool.query(
        `SELECT id FROM examination_assignments
         WHERE examination_id = ?
           AND (student_id = ? OR (? IS NOT NULL AND batch_id = ?) OR (? IS NOT NULL AND department_id = ?))
         LIMIT 1`,
        [examId, studentId, req.user.batch_id, req.user.batch_id, req.user.department_id, req.user.department_id]
      );
      if (!assignRows.length) {
        return res.status(403).json({ error: 'Forbidden: examination is not assigned to you' });
      }
    }
    const now = new Date();
    if (exam.start_time && new Date(exam.start_time) > now) {
      return res.status(400).json({ error: 'Examination has not started yet' });
    }
    if (exam.end_time && new Date(exam.end_time) < now) {
      return res.status(400).json({ error: 'Examination window has ended' });
    }

    // Check existing in_progress attempt for recovery/resume
    const [inProgress] = await mysqlPool.query(
      `SELECT id FROM exam_attempts WHERE examination_id = ? AND student_id = ? AND status = 'in_progress' ORDER BY id DESC LIMIT 1`,
      [examId, studentId]
    );
    if (inProgress.length) {
      req.params.attemptId = inProgress[0].id;
      return getAttemptSession(req, res);
    }

    if (exam.is_master_exam) {
      const [ciRows] = await mysqlPool.query(
        `SELECT verified_at, instructions_accepted_at, permission_status
         FROM exam_checkins WHERE examination_id = ? AND student_id = ? LIMIT 1`,
        [examId, studentId]
      );
      if (!ciRows.length || !ciRows[0].verified_at || !ciRows[0].instructions_accepted_at || ciRows[0].permission_status !== 'passed') {
        return res.status(403).json({
          error: 'Complete DSATM identity verification, instructions acceptance, and pre-exam system checks before starting.',
          requires_checkin: true,
        });
      }
    }

    // Check attempt limit & permanent single-attempt enforcement
    const [countRows] = await mysqlPool.query(
      `SELECT COUNT(*) AS cnt, MAX(status) AS last_status FROM exam_attempts WHERE examination_id = ? AND student_id = ?`,
      [examId, studentId]
    );
    const attemptsUsed = countRows[0].cnt;
    if (attemptsUsed >= exam.attempt_limit) {
      return res.status(403).json({
        error: `Single-attempt policy: you have already used your allowed attempt (${attemptsUsed}/${exam.attempt_limit}) for this examination.`,
      });
    }

    const [eqRows] = await mysqlPool.query(
      `SELECT question_id FROM examination_questions WHERE examination_id = ? ORDER BY sort_order ASC`,
      [examId]
    );
    if (!eqRows.length) return res.status(400).json({ error: 'Examination has no questions configured' });

    let questionIds = eqRows.map((r) => r.question_id);
    if (exam.randomize_questions) {
      questionIds = shuffleArray(questionIds);
    }

    const singleLock = (exam.attempt_limit === 1 || exam.is_master_exam) ? 1 : null;
    const [ins] = await mysqlPool.query(
      `INSERT INTO exam_attempts (
        examination_id, student_id, attempt_number, single_attempt_lock, status, question_order_json,
        started_at, expires_at, total_questions, total_marks, ip_address, user_agent
      ) VALUES (?, ?, ?, ?, 'in_progress', ?, NOW(), DATE_ADD(NOW(), INTERVAL ? MINUTE), ?, ?, ?, ?)`,
      [
        examId,
        studentId,
        attemptsUsed + 1,
        singleLock,
        JSON.stringify(questionIds),
        exam.duration_minutes,
        questionIds.length,
        exam.total_marks,
        req.ip,
        String(req.headers['user-agent'] || '').slice(0, 250),
      ]
    );

    await mysqlPool.query(
      `INSERT INTO exam_activity_logs (attempt_id, event_type, details_json) VALUES (?, 'ATTEMPT_STARTED', ?)`,
      [ins.insertId, JSON.stringify({ ip: req.ip })]
    );
    await mysqlPool.query(
      `UPDATE exam_checkins SET exam_stage = 'attempting', last_heartbeat_at = NOW() WHERE examination_id = ? AND student_id = ?`,
      [examId, studentId]
    );

    req.params.attemptId = ins.insertId;
    return getAttemptSession(req, res);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to start examination', details: err.message });
  }
}

async function evaluateAttemptInternal(attemptId, status = 'submitted') {
  const conn = await mysqlPool.getConnection();
  try {
    await conn.beginTransaction();
    const [attRows] = await conn.query(
      `SELECT * FROM exam_attempts WHERE id = ? FOR UPDATE`,
      [attemptId]
    );
    if (!attRows.length) {
      await conn.rollback();
      return null;
    }
    const attempt = attRows[0];
    if (attempt.status !== 'in_progress') {
      await conn.commit();
      return attempt;
    }

    const [examRows] = await conn.query(`SELECT * FROM examinations WHERE id = ? LIMIT 1`, [attempt.examination_id]);
    const exam = examRows[0];
    const questionOrder = typeof attempt.question_order_json === 'string'
      ? JSON.parse(attempt.question_order_json)
      : attempt.question_order_json;

    const [questions] = await conn.query(
      `SELECT q.id, q.question_format, COALESCE(eq.marks_override, q.marks) AS marks, q.negative_marks
       FROM questions q
       LEFT JOIN examination_questions eq ON eq.question_id = q.id AND eq.examination_id = ?
       WHERE q.id IN (?)`,
      [attempt.examination_id, questionOrder]
    );
    const [options] = await conn.query(
      `SELECT id, question_id, is_correct FROM question_options WHERE question_id IN (?)`,
      [questionOrder]
    );
    const [savedAnswers] = await conn.query(
      `SELECT * FROM exam_answers WHERE attempt_id = ?`,
      [attemptId]
    );

    const qMap = new Map(questions.map((q) => [q.id, q]));
    const correctOptMap = new Map();
    for (const opt of options) {
      if (opt.is_correct) {
        if (!correctOptMap.has(opt.question_id)) correctOptMap.set(opt.question_id, new Set());
        correctOptMap.get(opt.question_id).add(opt.id);
      }
    }
    const ansMap = new Map(savedAnswers.map((a) => [a.question_id, a]));

    let attemptedCount = 0;
    let correctCount = 0;
    let incorrectCount = 0;
    let obtainedMarks = 0;

    for (const qId of questionOrder) {
      const q = qMap.get(qId);
      const ans = ansMap.get(qId);
      let selected = [];
      if (ans && ans.selected_option_ids_json) {
        selected = typeof ans.selected_option_ids_json === 'string'
          ? JSON.parse(ans.selected_option_ids_json)
          : ans.selected_option_ids_json;
      }

      if (!Array.isArray(selected) || selected.length === 0) {
        continue;
      }

      attemptedCount += 1;
      const correctSet = correctOptMap.get(qId) || new Set();
      const selectedSet = new Set(selected.map(Number));
      const isExactMatch =
        selectedSet.size === correctSet.size &&
        [...selectedSet].every((id) => correctSet.has(id));

      let marksAwarded = 0;
      if (isExactMatch) {
        correctCount += 1;
        marksAwarded = Number(q.marks);
      } else {
        incorrectCount += 1;
        marksAwarded = exam.negative_marking_enabled ? -Number(q.negative_marks || 0) : 0;
      }
      obtainedMarks += marksAwarded;

      await conn.query(
        `UPDATE exam_answers SET is_correct = ?, marks_awarded = ? WHERE attempt_id = ? AND question_id = ?`,
        [isExactMatch ? 1 : 0, marksAwarded, attemptId, qId]
      );
    }

    const totalMarks = Number(attempt.total_marks || exam.total_marks);
    const boundedMarks = Math.max(0, Number(obtainedMarks.toFixed(2)));
    const percentage = totalMarks > 0 ? Number(((boundedMarks / totalMarks) * 100).toFixed(2)) : 0;
    const passed = boundedMarks >= Number(exam.passing_marks) ? 1 : 0;

    const [timeRow] = await conn.query(
      `SELECT LEAST(TIMESTAMPDIFF(SECOND, started_at, NOW()), TIMESTAMPDIFF(SECOND, started_at, expires_at)) AS secs FROM exam_attempts WHERE id = ?`,
      [attemptId]
    );
    const timeConsumed = Math.max(1, Number(timeRow[0]?.secs || 1));

    await conn.query(
      `UPDATE exam_attempts SET
        status = ?, submitted_at = NOW(), time_consumed_seconds = ?,
        attempted_count = ?, correct_count = ?, incorrect_count = ?,
        obtained_marks = ?, percentage = ?, passed = ?
       WHERE id = ?`,
      [status, timeConsumed, attemptedCount, correctCount, incorrectCount, boundedMarks, percentage, passed, attemptId]
    );

    let certificateId = null;
    if (exam.certificate_enabled && passed && percentage >= Number(exam.certificate_min_percentage || 60)) {
      const certNum = `RSR-${new Date().getFullYear()}-${String(attemptId).padStart(6, '0')}`;
      const verifyId = crypto.randomBytes(6).toString('hex').toUpperCase();
      const [certRes] = await conn.query(
        `INSERT IGNORE INTO certificates (
          attempt_id, student_id, examination_id, institution_id, category_id,
          certificate_number, verification_id, obtained_marks, total_marks, percentage
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          attemptId,
          attempt.student_id,
          attempt.examination_id,
          exam.institution_id,
          exam.category_id,
          certNum,
          verifyId,
          boundedMarks,
          totalMarks,
          percentage,
        ]
      );
      certificateId = certRes.insertId || null;
    }

    await conn.query(
      `INSERT IGNORE INTO analytics_sync_outbox (attempt_id, payload_json, status)
       VALUES (?, ?, 'pending')`,
      [attemptId, JSON.stringify({ attempt_id: attemptId, percentage, passed })]
    );

    await conn.query(
      `INSERT INTO exam_activity_logs (attempt_id, event_type, details_json) VALUES (?, ?, ?)`,
      [attemptId, status === 'auto_submitted' ? 'AUTO_SUBMITTED' : 'SUBMITTED', JSON.stringify({ percentage, passed })]
    );
    await conn.query(
      `UPDATE exam_checkins SET exam_stage = 'submitted' WHERE examination_id = ? AND student_id = ?`,
      [attempt.examination_id, attempt.student_id]
    );

    await conn.commit();

    // Async side-effects (sync PG + notifications)
    syncAttemptToPostgres(attemptId).catch((e) => console.error('PG sync error:', e.message));

    await createNotification({
      userId: attempt.student_id,
      type: 'exam_completed',
      title: 'Examination Evaluated',
      message: `Your attempt for "${exam.title}" has been evaluated (${percentage}%).`,
      link: `/student/results/${attemptId}`,
    });

    if (certificateId) {
      await createNotification({
        userId: attempt.student_id,
        type: 'certificate_generated',
        title: 'Certificate Issued',
        message: `Congratulations! Your certificate for "${exam.title}" is ready to download.`,
        link: '/student/certificates',
      });
    }

    const [updated] = await mysqlPool.query('SELECT * FROM exam_attempts WHERE id = ? LIMIT 1', [attemptId]);
    return updated[0];
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function getAttemptSession(req, res) {
  try {
    const attemptId = Number(req.params.attemptId);
    const [rows] = await mysqlPool.query(
      `SELECT ea.*, e.title AS examination_title, e.instructions, e.duration_minutes,
              e.randomize_options, e.instant_result, e.show_explanations, e.passing_marks,
              e.is_master_exam, e.require_fullscreen, e.require_camera, e.require_microphone,
              e.require_screenshare, e.max_violations, e.allow_previous, e.published_snapshot_json,
              pc.name AS category_name,
              TIMESTAMPDIFF(SECOND, NOW(), ea.expires_at) AS remaining_seconds
       FROM exam_attempts ea
       JOIN examinations e ON e.id = ea.examination_id
       JOIN programming_categories pc ON pc.id = e.category_id
       WHERE ea.id = ? LIMIT 1`,
      [attemptId]
    );

    if (!rows.length) return res.status(404).json({ error: 'Attempt not found' });
    let attempt = rows[0];

    if (req.user.role === 'student' && attempt.student_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    // Server-validated timer expiration check
    if (attempt.status === 'in_progress' && Number(attempt.remaining_seconds) <= 0) {
      await evaluateAttemptInternal(attemptId, 'auto_submitted');
      const [reloaded] = await mysqlPool.query(
        `SELECT ea.*, e.title AS examination_title, e.instant_result, e.show_explanations, e.passing_marks, pc.name AS category_name
         FROM exam_attempts ea
         JOIN examinations e ON e.id = ea.examination_id
         JOIN programming_categories pc ON pc.id = e.category_id
         WHERE ea.id = ? LIMIT 1`,
        [attemptId]
      );
      attempt = reloaded[0];
      attempt.remaining_seconds = 0;
    }

    const questionOrder = typeof attempt.question_order_json === 'string'
      ? JSON.parse(attempt.question_order_json)
      : attempt.question_order_json;

    // Never expose is_correct or explanation while in_progress!
    const isFinished = attempt.status !== 'in_progress';
    const [questions] = await mysqlPool.query(
      `SELECT q.id, q.difficulty, q.question_format, q.title, q.statement, q.code_snippet, q.image_url,
              COALESCE(eq.marks_override, q.marks) AS marks, q.negative_marks, t.name AS topic_name, pc.name AS category_name
              ${isFinished && attempt.show_explanations ? ', q.explanation' : ''}
       FROM questions q
       JOIN topics t ON t.id = q.topic_id
       JOIN programming_categories pc ON pc.id = q.category_id
       LEFT JOIN examination_questions eq ON eq.question_id = q.id AND eq.examination_id = ?
       WHERE q.id IN (?)`,
      [attempt.examination_id, questionOrder]
    );

    const [options] = await mysqlPool.query(
      `SELECT id, question_id, option_label, option_text, sort_order
              ${isFinished && attempt.show_explanations ? ', is_correct' : ''}
       FROM question_options
       WHERE question_id IN (?)
       ORDER BY sort_order ASC, id ASC`,
      [questionOrder]
    );

    const [savedAnswers] = await mysqlPool.query(
      `SELECT question_id, selected_option_ids_json, is_marked_review, is_visited, is_correct, marks_awarded
       FROM exam_answers WHERE attempt_id = ?`,
      [attemptId]
    );

    const qMap = new Map(questions.map((q) => [q.id, { ...q, options: [] }]));
    for (const opt of options) {
      if (qMap.has(opt.question_id)) {
        qMap.get(opt.question_id).options.push(opt);
      }
    }
    if (attempt.randomize_options && !isFinished) {
      for (const qObj of qMap.values()) {
        qObj.options = shuffleArray(qObj.options);
      }
    }

    const orderedQuestions = questionOrder.map((qId) => qMap.get(qId)).filter(Boolean);
    const answersObj = {};
    for (const a of savedAnswers) {
      answersObj[a.question_id] = {
        selected_option_ids: typeof a.selected_option_ids_json === 'string'
          ? JSON.parse(a.selected_option_ids_json || '[]')
          : (a.selected_option_ids_json || []),
        is_marked_review: Boolean(a.is_marked_review),
        is_visited: Boolean(a.is_visited),
        is_correct: isFinished ? Boolean(a.is_correct) : undefined,
        marks_awarded: isFinished ? Number(a.marks_awarded) : undefined,
      };
    }

    return res.json({
      attempt: {
        id: attempt.id,
        examination_id: attempt.examination_id,
        examination_title: attempt.examination_title,
        category_name: attempt.category_name,
        instructions: attempt.instructions,
        status: attempt.status,
        started_at: attempt.started_at,
        expires_at: attempt.expires_at,
        submitted_at: attempt.submitted_at,
        remaining_seconds: Math.max(0, Number(attempt.remaining_seconds || 0)),
        total_questions: attempt.total_questions,
        total_marks: Number(attempt.total_marks),
        passing_marks: Number(attempt.passing_marks),
        instant_result: Boolean(attempt.instant_result),
        show_explanations: Boolean(attempt.show_explanations),
        is_master_exam: Boolean(attempt.is_master_exam),
        require_fullscreen: Boolean(attempt.require_fullscreen),
        require_camera: Boolean(attempt.require_camera),
        require_screenshare: Boolean(attempt.require_screenshare),
        max_violations: Number(attempt.max_violations || 5),
        allow_previous: attempt.allow_previous !== 0,
        ...(isFinished && attempt.instant_result
          ? {
              attempted_count: attempt.attempted_count,
              correct_count: attempt.correct_count,
              incorrect_count: attempt.incorrect_count,
              obtained_marks: Number(attempt.obtained_marks),
              percentage: Number(attempt.percentage),
              passed: Boolean(attempt.passed),
              time_consumed_seconds: attempt.time_consumed_seconds,
            }
          : {}),
      },
      questions: orderedQuestions,
      answers: answersObj,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load attempt session', details: err.message });
  }
}

async function saveAnswer(req, res) {
  try {
    const attemptId = Number(req.params.attemptId);
    const questionId = Number(req.body.question_id);
    const selectedIds = Array.isArray(req.body.selected_option_ids) ? req.body.selected_option_ids.map(Number) : [];
    const isMarkedReview = req.body.is_marked_review ? 1 : 0;

    const [rows] = await mysqlPool.query(
      `SELECT id, student_id, status, TIMESTAMPDIFF(SECOND, NOW(), expires_at) AS remaining_seconds
       FROM exam_attempts WHERE id = ? LIMIT 1`,
      [attemptId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Attempt not found' });
    const attempt = rows[0];

    if (attempt.student_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    if (attempt.status !== 'in_progress') {
      return res.status(409).json({ error: 'Examination already submitted; answers cannot be modified' });
    }
    if (Number(attempt.remaining_seconds) <= 0) {
      await evaluateAttemptInternal(attemptId, 'auto_submitted');
      return res.status(409).json({ error: 'Examination time expired and was auto-submitted', auto_submitted: true });
    }

    await mysqlPool.query(
      `INSERT INTO exam_answers (attempt_id, question_id, selected_option_ids_json, is_marked_review, is_visited)
       VALUES (?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE
         selected_option_ids_json = VALUES(selected_option_ids_json),
         is_marked_review = VALUES(is_marked_review),
         is_visited = 1`,
      [attemptId, questionId, JSON.stringify(selectedIds), isMarkedReview]
    );

    return res.json({ saved: true, remaining_seconds: Number(attempt.remaining_seconds) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to save answer', details: err.message });
  }
}

async function submitAttempt(req, res) {
  try {
    const attemptId = Number(req.params.attemptId);
    const [rows] = await mysqlPool.query('SELECT student_id, status FROM exam_attempts WHERE id = ? LIMIT 1', [attemptId]);
    if (!rows.length) return res.status(404).json({ error: 'Attempt not found' });
    if (rows[0].student_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    if (rows[0].status !== 'in_progress') {
      return res.status(409).json({ error: 'Duplicate submission prevented: attempt already submitted' });
    }

    const evaluated = await evaluateAttemptInternal(attemptId, 'submitted');
    await logAudit({
      userId: req.user.id,
      action: 'EXAM_SUBMITTED',
      entityType: 'exam_attempt',
      entityId: attemptId,
      ipAddress: req.ip,
    });

    return res.json({ message: 'Examination submitted successfully', attempt: evaluated });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to submit examination', details: err.message });
  }
}

async function logExamActivity(req, res) {
  try {
    const attemptId = Number(req.params.attemptId);
    await mysqlPool.query(
      `INSERT INTO exam_activity_logs (attempt_id, event_type, details_json) VALUES (?, ?, ?)`,
      [attemptId, String(req.body.event_type || 'CLIENT_EVENT').slice(0, 75), JSON.stringify(req.body.details || {})]
    );
    return res.json({ logged: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to log activity' });
  }
}

async function listStudentHistory(req, res) {
  try {
    const [rows] = await mysqlPool.query(
      `SELECT ea.*, e.title AS examination_title, e.instant_result, pc.name AS category_name
       FROM exam_attempts ea
       JOIN examinations e ON e.id = ea.examination_id
       JOIN programming_categories pc ON pc.id = e.category_id
       WHERE ea.student_id = ? AND ea.status IN ('submitted', 'auto_submitted')
       ORDER BY ea.submitted_at DESC`,
      [req.user.id]
    );
    return res.json({ history: rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load examination history' });
  }
}

module.exports = {
  listStudentExams,
  startOrResumeAttempt,
  getAttemptSession,
  saveAnswer,
  submitAttempt,
  logExamActivity,
  listStudentHistory,
  evaluateAttemptInternal,
};
