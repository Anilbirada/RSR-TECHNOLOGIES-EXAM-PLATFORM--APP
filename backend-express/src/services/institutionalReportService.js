const { mysqlPool, pgPool } = require('../config/db');

const MANDATORY_TECH_ORDER = [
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
];

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * Resolve scope filters based on authenticated user role.
 */
async function resolveRoleScope(user) {
  const instId = user.role === 'super_admin' ? null : user.institution_id;
  let mentorBatchIds = null;
  let mentorDeptIds = null;

  if (user.role === 'mentor') {
    const [maRows] = await mysqlPool.query(
      'SELECT batch_id, department_id FROM mentor_assignments WHERE mentor_id = ?',
      [user.id]
    );
    if (maRows.length > 0) {
      mentorBatchIds = maRows.map((r) => r.batch_id).filter(Boolean);
      mentorDeptIds = maRows.map((r) => r.department_id).filter(Boolean);
    }
  }

  return { instId, mentorBatchIds, mentorDeptIds };
}

/**
 * Fetch available examinations, departments, and batches for filter dropdowns.
 */
async function getFilterMetadata(user) {
  const { instId } = await resolveRoleScope(user);

  const [exams] = await mysqlPool.query(
    `SELECT id, title, total_questions, duration_minutes, total_marks, passing_marks, is_master_exam, status
     FROM examinations
     ${instId ? 'WHERE institution_id = ? OR institution_id IS NULL' : ''}
     ORDER BY is_master_exam DESC, id DESC`,
    instId ? [instId] : []
  );

  const [departments] = await mysqlPool.query(
    `SELECT id, name, code FROM departments
     ${instId ? 'WHERE institution_id = ?' : ''}
     ORDER BY name ASC`,
    instId ? [instId] : []
  );

  const [batches] = await mysqlPool.query(
    `SELECT id, name, academic_year, department_id FROM batches
     ${instId ? 'WHERE institution_id = ?' : ''}
     ORDER BY name ASC`,
    instId ? [instId] : []
  );

  return { exams, departments, batches };
}

/**
 * Core Institutional Performance Analytics Engine.
 * Reconciles MySQL authoritative assignments/attempts/answers with PostgreSQL sync status.
 */
async function getInstitutionalAnalytics(user, filters = {}) {
  const { instId, mentorBatchIds, mentorDeptIds } = await resolveRoleScope(user);

  // Pick target examination (explicit, or master exam, or latest active/published exam)
  let targetExamId = filters.examination_id ? Number(filters.examination_id) : null;
  const meta = await getFilterMetadata(user);
  if (!targetExamId && meta.exams.length > 0) {
    const master = meta.exams.find((e) => e.is_master_exam) || meta.exams[0];
    targetExamId = master.id;
  }

  const targetExam = meta.exams.find((e) => Number(e.id) === Number(targetExamId)) || null;
  if (!targetExam) {
    return {
      examination: null,
      filters: meta,
      summary: {
        total_assigned: 0,
        total_attempted: 0,
        passed: 0,
        failed: 0,
        not_attempted: 0,
        in_progress: 0,
        pending_evaluation: 0,
        total_evaluated: 0,
        total_submitted: 0,
        submitted_manual: 0,
        auto_submitted: 0,
        pass_percentage: 0,
        fail_percentage: 0,
        avg_score: 0,
        avg_percentage: 0,
        highest_score: 0,
        lowest_score: 0,
      },
      leaderboard: [],
      tracker: [],
      departments: [],
      batches: [],
      technologies: [],
      sync_status: { pending_outbox: 0, last_refreshed_at: new Date().toISOString() },
    };
  }

  // Query all eligible assigned students for this examination (deduplicated per student)
  const stuConds = ['u.role_id = 4', 'u.is_active = 1'];
  const stuParams = [targetExam.id];

  if (instId) {
    stuConds.push('u.institution_id = ?');
    stuParams.push(instId);
  } else if (filters.institution_id) {
    stuConds.push('u.institution_id = ?');
    stuParams.push(Number(filters.institution_id));
  }

  if (filters.department_id) {
    stuConds.push('u.department_id = ?');
    stuParams.push(Number(filters.department_id));
  }
  if (filters.batch_id) {
    stuConds.push('u.batch_id = ?');
    stuParams.push(Number(filters.batch_id));
  }
  if (filters.student_id) {
    stuConds.push('u.id = ?');
    stuParams.push(Number(filters.student_id));
  }

  if (mentorBatchIds && mentorBatchIds.length > 0 && mentorDeptIds && mentorDeptIds.length > 0) {
    stuConds.push(`(u.batch_id IN (${mentorBatchIds.map(() => '?').join(',')}) OR u.department_id IN (${mentorDeptIds.map(() => '?').join(',')}))`);
    stuParams.push(...mentorBatchIds, ...mentorDeptIds);
  } else if (mentorBatchIds && mentorBatchIds.length > 0) {
    stuConds.push(`u.batch_id IN (${mentorBatchIds.map(() => '?').join(',')})`);
    stuParams.push(...mentorBatchIds);
  }

  // Exclude obvious synthetic/test accounts only when requested or keep valid roster accounts
  const [assignedStudents] = await mysqlPool.query(
    `SELECT DISTINCT
            u.id AS student_id,
            u.full_name AS student_name,
            u.email,
            u.registration_number AS student_code,
            u.institution_id,
            COALESCE(inst.name, 'DSATM') AS institution_name,
            u.department_id,
            COALESCE(d.name, 'Unassigned') AS department_name,
            u.batch_id,
            COALESCE(b.name, 'Unassigned') AS batch_name
     FROM users u
     JOIN examination_assignments ea
       ON ea.examination_id = ?
      AND (
        ea.student_id = u.id
        OR (ea.batch_id IS NOT NULL AND ea.batch_id = u.batch_id)
        OR (ea.department_id IS NOT NULL AND ea.department_id = u.department_id)
      )
     LEFT JOIN institutions inst ON inst.id = u.institution_id
     LEFT JOIN departments d ON d.id = u.department_id
     LEFT JOIN batches b ON b.id = u.batch_id
     WHERE ${stuConds.join(' AND ')}
     ORDER BY u.full_name ASC`,
    stuParams
  );

  // Fetch all attempts for this examination
  const [attemptRows] = await mysqlPool.query(
    `SELECT id, student_id, attempt_number, status, started_at, submitted_at,
            time_consumed_seconds, total_questions, attempted_count, correct_count,
            incorrect_count, obtained_marks, total_marks, percentage, passed
     FROM exam_attempts
     WHERE examination_id = ?
     ORDER BY id DESC`,
    [targetExam.id]
  );

  // Keep latest relevant attempt per student (preferring submitted/auto_submitted over in_progress/expired)
  const attemptByStudent = new Map();
  const statusPriority = { submitted: 4, auto_submitted: 4, in_progress: 3, expired: 1 };
  for (const att of attemptRows) {
    const existing = attemptByStudent.get(att.student_id);
    if (!existing) {
      attemptByStudent.set(att.student_id, att);
    } else {
      const pNew = statusPriority[att.status] || 0;
      const pOld = statusPriority[existing.status] || 0;
      if (pNew > pOld) attemptByStudent.set(att.student_id, att);
    }
  }

  const passingMarks = Number(targetExam.passing_marks || 0);
  const maxMarks = Number(targetExam.total_marks || targetExam.total_questions || 100);

  // Build canonical tracker records
  const trackerAll = assignedStudents.map((stu, idx) => {
    const att = attemptByStudent.get(stu.student_id);
    let examStatus = 'NOT_ATTEMPTED';
    let resultStatus = 'NOT_ATTEMPTED';
    let obtainedMarks = null;
    let percentage = null;
    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = targetExam.total_questions;
    let accuracy = 0;
    let timeTaken = 0;
    let startedAt = null;
    let submittedAt = null;
    let attemptId = null;

    if (att) {
      attemptId = att.id;
      startedAt = att.started_at;
      submittedAt = att.submitted_at;
      timeTaken = Number(att.time_consumed_seconds || 0);

      if (att.status === 'in_progress') {
        examStatus = 'IN_PROGRESS';
        resultStatus = 'IN_PROGRESS';
      } else if (att.status === 'submitted' || att.status === 'auto_submitted') {
        examStatus = att.status === 'auto_submitted' ? 'AUTO_SUBMITTED' : 'SUBMITTED';
        if (!att.submitted_at) {
          resultStatus = 'PENDING_EVALUATION';
        } else {
          obtainedMarks = Number(att.obtained_marks || 0);
          const totalQ = Number(att.total_questions || targetExam.total_questions || 0);
          const attemptedC = Number(att.attempted_count || 0);
          correctCount = Number(att.correct_count || 0);
          incorrectCount = Number(att.incorrect_count || 0);
          unansweredCount = Math.max(0, totalQ - attemptedC);
          percentage = maxMarks > 0 ? round2((obtainedMarks / maxMarks) * 100) : Number(att.percentage || 0);
          accuracy = attemptedC > 0 ? round2((correctCount / attemptedC) * 100) : 0;
          resultStatus = obtainedMarks >= passingMarks ? 'PASS' : 'FAIL';
        }
      }
    }

    return {
      serial_no: idx + 1,
      attempt_id: attemptId,
      student_id: stu.student_id,
      student_name: stu.student_name,
      student_code: stu.student_code || '—',
      email: stu.email,
      institution_name: stu.institution_name,
      department_id: stu.department_id,
      department_name: stu.department_name,
      batch_id: stu.batch_id,
      batch_name: stu.batch_name,
      examination_id: targetExam.id,
      examination_title: targetExam.title,
      assignment_status: 'Assigned',
      exam_status: examStatus,
      result_status: resultStatus,
      obtained_marks: obtainedMarks,
      max_marks: maxMarks,
      percentage,
      correct_count: correctCount,
      incorrect_count: incorrectCount,
      unanswered_count: unansweredCount,
      accuracy_percentage: accuracy,
      time_consumed_seconds: timeTaken,
      started_at: startedAt,
      submitted_at: submittedAt,
    };
  });

  // Apply optional date range filter on submitted_at (when date_from/date_to provided)
  let tracker = trackerAll;
  if (filters.date_from) {
    const df = new Date(filters.date_from).getTime();
    tracker = tracker.filter((r) => !r.submitted_at || new Date(r.submitted_at).getTime() >= df);
  }
  if (filters.date_to) {
    const dt = new Date(filters.date_to).getTime() + 86400000;
    tracker = tracker.filter((r) => !r.submitted_at || new Date(r.submitted_at).getTime() <= dt);
  }

  // Reconciled counts (mutually exclusive)
  const passedRows = tracker.filter((r) => r.result_status === 'PASS');
  const failedRows = tracker.filter((r) => r.result_status === 'FAIL');
  const notAttemptedRows = tracker.filter((r) => r.result_status === 'NOT_ATTEMPTED');
  const inProgressRows = tracker.filter((r) => r.result_status === 'IN_PROGRESS');
  const pendingRows = tracker.filter((r) => r.result_status === 'PENDING_EVALUATION');
  const evaluatedRows = [...passedRows, ...failedRows];

  const submittedManual = tracker.filter((r) => r.exam_status === 'SUBMITTED').length;
  const autoSubmitted = tracker.filter((r) => r.exam_status === 'AUTO_SUBMITTED').length;

  const evalScores = evaluatedRows.map((r) => Number(r.obtained_marks || 0));
  const evalPcts = evaluatedRows.map((r) => Number(r.percentage || 0));

  const summary = {
    total_assigned: tracker.length,
    total_attempted: tracker.length - notAttemptedRows.length,
    passed: passedRows.length,
    failed: failedRows.length,
    not_attempted: notAttemptedRows.length,
    in_progress: inProgressRows.length,
    pending_evaluation: pendingRows.length,
    total_evaluated: evaluatedRows.length,
    total_submitted: submittedManual + autoSubmitted,
    submitted_manual: submittedManual,
    auto_submitted: autoSubmitted,
    pass_percentage: evaluatedRows.length > 0 ? round2((passedRows.length / evaluatedRows.length) * 100) : 0,
    fail_percentage: evaluatedRows.length > 0 ? round2((failedRows.length / evaluatedRows.length) * 100) : 0,
    avg_score: evalScores.length > 0 ? round2(evalScores.reduce((a, b) => a + b, 0) / evalScores.length) : 0,
    avg_percentage: evalPcts.length > 0 ? round2(evalPcts.reduce((a, b) => a + b, 0) / evalPcts.length) : 0,
    highest_score: evalScores.length > 0 ? Math.max(...evalScores) : 0,
    lowest_score: evalScores.length > 0 ? Math.min(...evalScores) : 0,
  };

  // Ranked Leaderboard (all evaluated students, standard tie-ranking by obtained_marks + accuracy)
  const sortedEval = [...evaluatedRows].sort((a, b) => {
    if (b.obtained_marks !== a.obtained_marks) return b.obtained_marks - a.obtained_marks;
    if (b.accuracy_percentage !== a.accuracy_percentage) return b.accuracy_percentage - a.accuracy_percentage;
    return a.time_consumed_seconds - b.time_consumed_seconds;
  });

  let currentRank = 0;
  let prevKey = null;
  const leaderboard = sortedEval.map((r, i) => {
    const tieKey = `${r.obtained_marks}|${r.accuracy_percentage}`;
    if (tieKey !== prevKey) {
      currentRank = i + 1;
      prevKey = tieKey;
    }
    return { rank: currentRank, ...r };
  });

  // Department-wise analytics
  const deptMap = new Map();
  for (const r of tracker) {
    const key = r.department_name;
    if (!deptMap.has(key)) {
      deptMap.set(key, {
        department_id: r.department_id,
        department_name: key,
        total_assigned: 0,
        attempted: 0,
        passed: 0,
        failed: 0,
        not_attempted: 0,
        in_progress: 0,
        scores: [],
      });
    }
    const d = deptMap.get(key);
    d.total_assigned += 1;
    if (r.result_status === 'PASS') {
      d.passed += 1;
      d.attempted += 1;
      d.scores.push(r.obtained_marks);
    } else if (r.result_status === 'FAIL') {
      d.failed += 1;
      d.attempted += 1;
      d.scores.push(r.obtained_marks);
    } else if (r.result_status === 'IN_PROGRESS') {
      d.in_progress += 1;
      d.attempted += 1;
    } else {
      d.not_attempted += 1;
    }
  }
  const departments = Array.from(deptMap.values()).map((d) => {
    const evaluated = d.passed + d.failed;
    return {
      department_id: d.department_id,
      department_name: d.department_name,
      total_assigned: d.total_assigned,
      attempted: d.attempted,
      passed: d.passed,
      failed: d.failed,
      not_attempted: d.not_attempted,
      in_progress: d.in_progress,
      pass_percentage: evaluated > 0 ? round2((d.passed / evaluated) * 100) : 0,
      fail_percentage: evaluated > 0 ? round2((d.failed / evaluated) * 100) : 0,
      avg_marks: d.scores.length > 0 ? round2(d.scores.reduce((a, b) => a + b, 0) / d.scores.length) : 0,
      highest_marks: d.scores.length > 0 ? Math.max(...d.scores) : 0,
      lowest_marks: d.scores.length > 0 ? Math.min(...d.scores) : 0,
    };
  });

  // Batch-wise analytics
  const batchMap = new Map();
  for (const r of tracker) {
    const key = r.batch_name;
    if (!batchMap.has(key)) {
      batchMap.set(key, {
        batch_id: r.batch_id,
        batch_name: key,
        total_assigned: 0,
        completed: 0,
        passed: 0,
        failed: 0,
        not_attempted: 0,
        in_progress: 0,
        scores: [],
      });
    }
    const b = batchMap.get(key);
    b.total_assigned += 1;
    if (r.result_status === 'PASS') {
      b.passed += 1;
      b.completed += 1;
      b.scores.push(r.obtained_marks);
    } else if (r.result_status === 'FAIL') {
      b.failed += 1;
      b.completed += 1;
      b.scores.push(r.obtained_marks);
    } else if (r.result_status === 'IN_PROGRESS') {
      b.in_progress += 1;
    } else {
      b.not_attempted += 1;
    }
  }
  const batches = Array.from(batchMap.values()).map((b) => {
    const evaluated = b.passed + b.failed;
    return {
      batch_id: b.batch_id,
      batch_name: b.batch_name,
      total_students: b.total_assigned,
      assigned_students: b.total_assigned,
      completed: b.completed,
      passed: b.passed,
      failed: b.failed,
      not_attempted: b.not_attempted,
      in_progress: b.in_progress,
      pass_percentage: evaluated > 0 ? round2((b.passed / evaluated) * 100) : 0,
      avg_score: b.scores.length > 0 ? round2(b.scores.reduce((a, b2) => a + b2, 0) / b.scores.length) : 0,
      highest_score: b.scores.length > 0 ? Math.max(...b.scores) : 0,
      lowest_score: b.scores.length > 0 ? Math.min(...b.scores) : 0,
    };
  });

  // Technology-wise performance across all 10 categories for this examination
  const evaluatedAttemptIds = evaluatedRows.map((r) => r.attempt_id).filter(Boolean);
  const [examQuestions] = await mysqlPool.query(
    `SELECT pc.name AS category_name, COUNT(*) AS question_count
     FROM examination_questions eq
     JOIN questions q ON q.id = eq.question_id
     JOIN programming_categories pc ON pc.id = q.category_id
     WHERE eq.examination_id = ?
     GROUP BY pc.name`,
    [targetExam.id]
  );
  const qCountByTech = new Map(examQuestions.map((q) => [q.category_name, Number(q.question_count)]));

  let techStatsMap = new Map();
  let topicStatsByTech = new Map();
  let topStudentsByTech = new Map();

  if (evaluatedAttemptIds.length > 0) {
    const placeholders = evaluatedAttemptIds.map(() => '?').join(',');
    const [ansRows] = await mysqlPool.query(
      `SELECT pc.name AS category_name,
              t.name AS topic_name,
              ea.attempt_id,
              att.student_id,
              u.full_name AS student_name,
              ea.is_correct,
              ea.selected_option_ids_json
       FROM exam_answers ea
       JOIN exam_attempts att ON att.id = ea.attempt_id
       JOIN users u ON u.id = att.student_id
       JOIN questions q ON q.id = ea.question_id
       JOIN programming_categories pc ON pc.id = q.category_id
       LEFT JOIN topics t ON t.id = q.topic_id
       WHERE ea.attempt_id IN (${placeholders})`,
      evaluatedAttemptIds
    );

    for (const row of ansRows) {
      const cat = row.category_name;
      if (!techStatsMap.has(cat)) {
        techStatsMap.set(cat, { total_responses: 0, correct: 0, incorrect: 0 });
      }
      const ts = techStatsMap.get(cat);
      ts.total_responses += 1;
      if (row.is_correct === 1) ts.correct += 1;
      else if (row.is_correct === 0) ts.incorrect += 1;

      const tKey = `${cat}|||${row.topic_name || 'General'}`;
      if (!topicStatsByTech.has(tKey)) {
        topicStatsByTech.set(tKey, { category_name: cat, topic_name: row.topic_name || 'General', total: 0, correct: 0 });
      }
      const top = topicStatsByTech.get(tKey);
      top.total += 1;
      if (row.is_correct === 1) top.correct += 1;

      const sKey = `${cat}|||${row.student_id}`;
      if (!topStudentsByTech.has(sKey)) {
        topStudentsByTech.set(sKey, { category_name: cat, student_name: row.student_name, correct: 0, total: 0 });
      }
      const st = topStudentsByTech.get(sKey);
      st.total += 1;
      if (row.is_correct === 1) st.correct += 1;
    }
  }

  const allTechNames = Array.from(new Set([...MANDATORY_TECH_ORDER, ...qCountByTech.keys(), ...techStatsMap.keys()]));
  const technologies = allTechNames.map((techName) => {
    const qCount = qCountByTech.get(techName) || 0;
    const stats = techStatsMap.get(techName) || { total_responses: 0, correct: 0, incorrect: 0 };
    const evalCount = evaluatedAttemptIds.length || 1;
    const avgCorrect = evaluatedAttemptIds.length > 0 ? round2(stats.correct / evalCount) : 0;
    const avgIncorrect = evaluatedAttemptIds.length > 0 ? round2(stats.incorrect / evalCount) : 0;
    const avgAccuracy = stats.total_responses > 0 ? round2((stats.correct / stats.total_responses) * 100) : 0;

    const weakestTopics = Array.from(topicStatsByTech.values())
      .filter((t) => t.category_name === techName)
      .map((t) => ({ topic_name: t.topic_name, accuracy: round2((t.correct / t.total) * 100) }))
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 2);

    const strongestStudents = Array.from(topStudentsByTech.values())
      .filter((s) => s.category_name === techName)
      .map((s) => ({ student_name: s.student_name, correct: s.correct, total: s.total }))
      .sort((a, b) => b.correct - a.correct)
      .slice(0, 3);

    return {
      technology: techName,
      total_questions: qCount,
      avg_correct: avgCorrect,
      avg_incorrect: avgIncorrect,
      avg_accuracy: avgAccuracy,
      weakest_topics: weakestTopics,
      strongest_students: strongestStudents,
    };
  });

  // Check PostgreSQL outbox sync state
  const [[outboxCount]] = await mysqlPool.query(
    "SELECT COUNT(*) AS cnt FROM analytics_sync_outbox WHERE status = 'pending'"
  );
  let pgCount = 0;
  try {
    const pgRes = await pgPool.query('SELECT COUNT(*)::int AS cnt FROM fact_exam_results');
    pgCount = pgRes.rows[0]?.cnt || 0;
  } catch {
    pgCount = 0;
  }

  return {
    examination: targetExam,
    filters: meta,
    summary,
    leaderboard,
    tracker,
    departments,
    batches,
    technologies,
    sync_status: {
      pending_outbox: Number(outboxCount?.cnt || 0),
      pg_synced_results: pgCount,
      last_refreshed_at: new Date().toISOString(),
    },
  };
}

/**
 * Individual Student Detailed Performance Report across all 10 technologies.
 */
async function getIndividualStudentReport(user, studentId, examinationId) {
  const analytics = await getInstitutionalAnalytics(user, {
    examination_id: examinationId,
    student_id: studentId,
  });

  const studentRow = analytics.tracker[0];
  if (!studentRow) {
    return null;
  }

  // Per-technology breakdown for this student's attempt
  const techBreakdown = [];
  if (studentRow.attempt_id) {
    const [rows] = await mysqlPool.query(
      `SELECT pc.name AS technology,
              COUNT(*) AS total_questions,
              SUM(CASE WHEN ea.is_correct = 1 THEN 1 ELSE 0 END) AS correct_count,
              SUM(CASE WHEN ea.is_correct = 0 THEN 1 ELSE 0 END) AS incorrect_count
       FROM exam_answers ea
       JOIN questions q ON q.id = ea.question_id
       JOIN programming_categories pc ON pc.id = q.category_id
       WHERE ea.attempt_id = ?
       GROUP BY pc.name`,
      [studentRow.attempt_id]
    );
    const map = new Map(rows.map((r) => [r.technology, r]));
    for (const tech of MANDATORY_TECH_ORDER) {
      const r = map.get(tech);
      const total = Number(r?.total_questions || 0);
      const correct = Number(r?.correct_count || 0);
      const incorrect = Number(r?.incorrect_count || 0);
      techBreakdown.push({
        technology: tech,
        total_questions: total,
        correct_count: correct,
        incorrect_count: incorrect,
        accuracy_percentage: total > 0 ? round2((correct / total) * 100) : 0,
      });
    }
  } else {
    for (const tech of MANDATORY_TECH_ORDER) {
      techBreakdown.push({
        technology: tech,
        total_questions: 10,
        correct_count: 0,
        incorrect_count: 0,
        accuracy_percentage: 0,
      });
    }
  }

  return {
    examination: analytics.examination,
    student: studentRow,
    technologies: techBreakdown,
    generated_at: new Date().toISOString(),
  };
}

module.exports = {
  getInstitutionalAnalytics,
  getIndividualStudentReport,
  MANDATORY_TECH_ORDER,
};
