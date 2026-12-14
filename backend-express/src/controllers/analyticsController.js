const { mysqlPool, pgPool } = require('../config/db');
const { reconcilePendingAnalytics } = require('../services/analyticsSyncService');
const { callPhpEndpoint } = require('../services/phpBridgeService');
const {
  getInstitutionalAnalytics,
  getIndividualStudentReport,
} = require('../services/institutionalReportService');

async function getDashboardOverview(req, res) {
  try {
    const instFilter = req.user.role === 'super_admin' ? null : req.user.institution_id;

    const [[instCount]] = await mysqlPool.query('SELECT COUNT(*) AS cnt FROM institutions WHERE is_active = 1');
    const [[studentCount]] = await mysqlPool.query(
      `SELECT COUNT(*) AS cnt FROM users WHERE role_id = 4 AND is_active = 1 ${instFilter ? 'AND institution_id = ?' : ''}`,
      instFilter ? [instFilter] : []
    );
    const [[mentorCount]] = await mysqlPool.query(
      `SELECT COUNT(*) AS cnt FROM users WHERE role_id = 3 AND is_active = 1 ${instFilter ? 'AND institution_id = ?' : ''}`,
      instFilter ? [instFilter] : []
    );
    const [[questionCount]] = await mysqlPool.query('SELECT COUNT(*) AS cnt FROM questions WHERE is_active = 1');
    const [examStats] = await mysqlPool.query(
      `SELECT status, COUNT(*) AS cnt FROM examinations ${instFilter ? 'WHERE institution_id = ? OR institution_id IS NULL' : ''} GROUP BY status`,
      instFilter ? [instFilter] : []
    );

    const pgStatsRes = await pgPool.query(
      `SELECT COUNT(*)::int AS total_completed,
              COALESCE(ROUND(AVG(percentage), 2), 0) AS avg_score,
              COALESCE(ROUND((SUM(CASE WHEN passed THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(*), 0)) * 100, 2), 0) AS pass_rate
       FROM fact_exam_results
       ${instFilter ? 'WHERE institution_id = $1' : ''}`,
      instFilter ? [instFilter] : []
    );

    const langRes = await pgPool.query(
      `SELECT category_name,
              COUNT(*)::int AS attempts,
              COALESCE(ROUND(AVG(percentage), 2), 0) AS avg_percentage,
              COALESCE(ROUND(AVG(accuracy_percentage), 2), 0) AS avg_accuracy
       FROM fact_exam_results
       ${instFilter ? 'WHERE institution_id = $1' : ''}
       GROUP BY category_name
       ORDER BY attempts DESC`,
      instFilter ? [instFilter] : []
    );

    const weakTopicsRes = await pgPool.query(
      `SELECT category_name, topic_name,
              COUNT(*)::int AS total_responses,
              SUM(CASE WHEN is_correct THEN 1 ELSE 0 END)::int AS correct_responses,
              ROUND((SUM(CASE WHEN is_correct THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(*), 0)) * 100, 2) AS accuracy_percentage
       FROM fact_topic_responses
       ${instFilter ? 'WHERE institution_id = $1' : ''}
       GROUP BY category_name, topic_name
       ORDER BY accuracy_percentage ASC, total_responses DESC
       LIMIT 10`,
      instFilter ? [instFilter] : []
    );

    const [recentActivity] = await mysqlPool.query(
      `SELECT al.action, al.entity_type, al.created_at, u.full_name AS actor_name
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.user_id
       ORDER BY al.id DESC LIMIT 12`
    );

    const examCounts = { total: 0, active: 0, scheduled: 0, completed: 0, draft: 0 };
    for (const r of examStats) {
      examCounts[r.status] = r.cnt;
      examCounts.total += r.cnt;
    }

    return res.json({
      kpis: {
        total_institutions: instCount.cnt,
        total_students: studentCount.cnt,
        total_mentors: mentorCount.cnt,
        total_questions: questionCount.cnt,
        total_examinations: examCounts.total,
        active_examinations: examCounts.active,
        scheduled_examinations: examCounts.scheduled,
        completed_examinations: examCounts.completed,
        total_completed_attempts: pgStatsRes.rows[0]?.total_completed || 0,
        avg_examination_score: Number(pgStatsRes.rows[0]?.avg_score || 0),
        overall_pass_percentage: Number(pgStatsRes.rows[0]?.pass_rate || 0),
      },
      language_performance: langRes.rows,
      weak_topics: weakTopicsRes.rows,
      recent_activity: recentActivity,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load analytics overview', details: err.message });
  }
}

async function getStudentAnalytics(req, res) {
  try {
    const targetStudentId = req.user.role === 'student'
      ? req.user.id
      : Number(req.query.student_id || req.user.id);

    if (req.user.role !== 'student' && req.user.role !== 'super_admin' && req.query.student_id) {
      const [stRows] = await mysqlPool.query('SELECT institution_id FROM users WHERE id = ? LIMIT 1', [targetStudentId]);
      if (!stRows.length) return res.status(404).json({ error: 'Student not found' });
      if (stRows[0].institution_id !== req.user.institution_id) {
        return res.status(403).json({ error: 'Forbidden: student belongs to another institution' });
      }
    }

    const summaryRes = await pgPool.query(
      `SELECT COUNT(*)::int AS total_exams,
              SUM(CASE WHEN passed THEN 1 ELSE 0 END)::int AS passed_exams,
              COALESCE(ROUND(AVG(percentage), 2), 0) AS avg_percentage,
              COALESCE(ROUND(AVG(accuracy_percentage), 2), 0) AS avg_accuracy,
              COALESCE(MAX(percentage), 0) AS best_percentage
       FROM fact_exam_results
       WHERE student_id = $1`,
      [targetStudentId]
    );

    const byLangRes = await pgPool.query(
      `SELECT category_name,
              COUNT(*)::int AS attempts,
              ROUND(AVG(percentage), 2) AS avg_percentage,
              ROUND(AVG(accuracy_percentage), 2) AS avg_accuracy
       FROM fact_exam_results
       WHERE student_id = $1
       GROUP BY category_name
       ORDER BY avg_percentage DESC`,
      [targetStudentId]
    );

    const byTopicRes = await pgPool.query(
      `SELECT category_name, topic_name,
              COUNT(*)::int AS total_questions,
              SUM(CASE WHEN is_correct THEN 1 ELSE 0 END)::int AS correct_count,
              ROUND((SUM(CASE WHEN is_correct THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(*), 0)) * 100, 2) AS accuracy_percentage
       FROM fact_topic_responses
       WHERE student_id = $1
       GROUP BY category_name, topic_name
       ORDER BY accuracy_percentage ASC`,
      [targetStudentId]
    );

    const byDifficultyRes = await pgPool.query(
      `SELECT difficulty,
              COUNT(*)::int AS total_questions,
              SUM(CASE WHEN is_correct THEN 1 ELSE 0 END)::int AS correct_count,
              ROUND((SUM(CASE WHEN is_correct THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(*), 0)) * 100, 2) AS accuracy_percentage
       FROM fact_topic_responses
       WHERE student_id = $1
       GROUP BY difficulty`,
      [targetStudentId]
    );

    const trendRes = await pgPool.query(
      `SELECT attempt_id, examination_title, category_name, percentage, accuracy_percentage, submitted_at
       FROM fact_exam_results
       WHERE student_id = $1
       ORDER BY submitted_at ASC
       LIMIT 20`,
      [targetStudentId]
    );

    return res.json({
      summary: summaryRes.rows[0],
      by_language: byLangRes.rows,
      by_topic: byTopicRes.rows,
      by_difficulty: byDifficultyRes.rows,
      trends: trendRes.rows,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load student analytics', details: err.message });
  }
}

async function getLeaderboard(req, res) {
  try {
    const instFilter = req.user.role === 'super_admin' ? null : req.user.institution_id;
    const params = [];
    const conds = [];
    if (instFilter) {
      params.push(instFilter);
      conds.push(`institution_id = $${params.length}`);
    }
    if (req.query.category_name) {
      params.push(req.query.category_name);
      conds.push(`category_name = $${params.length}`);
    }
    const whereClause = conds.length ? `WHERE ${conds.join(' AND ')}` : '';

    const result = await pgPool.query(
      `SELECT student_id, student_name, batch_name, department_name,
              COUNT(*)::int AS exams_taken,
              ROUND(AVG(percentage), 2) AS avg_percentage,
              ROUND(AVG(accuracy_percentage), 2) AS avg_accuracy,
              SUM(obtained_marks)::numeric(10,2) AS total_marks_earned
       FROM fact_exam_results
       ${whereClause}
       GROUP BY student_id, student_name, batch_name, department_name
       ORDER BY avg_percentage DESC, total_marks_earned DESC
       LIMIT 25`,
      params
    );
    return res.json({ leaderboard: result.rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load leaderboard' });
  }
}

async function getBatchAndDepartmentAnalytics(req, res) {
  try {
    const instFilter = req.user.role === 'super_admin' ? null : req.user.institution_id;
    const batches = await pgPool.query(
      `SELECT batch_id, COALESCE(batch_name, 'Unassigned') AS batch_name,
              COUNT(*)::int AS attempts,
              ROUND(AVG(percentage), 2) AS avg_percentage,
              ROUND((SUM(CASE WHEN passed THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(*), 0)) * 100, 2) AS pass_rate
       FROM fact_exam_results
       ${instFilter ? 'WHERE institution_id = $1' : ''}
       GROUP BY batch_id, batch_name
       ORDER BY avg_percentage DESC`,
      instFilter ? [instFilter] : []
    );

    const departments = await pgPool.query(
      `SELECT department_id, COALESCE(department_name, 'General') AS department_name,
              COUNT(*)::int AS attempts,
              ROUND(AVG(percentage), 2) AS avg_percentage,
              ROUND((SUM(CASE WHEN passed THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(*), 0)) * 100, 2) AS pass_rate
       FROM fact_exam_results
       ${instFilter ? 'WHERE institution_id = $1' : ''}
       GROUP BY department_id, department_name
       ORDER BY avg_percentage DESC`,
      instFilter ? [instFilter] : []
    );

    return res.json({ batches: batches.rows, departments: departments.rows });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load batch/department analytics' });
  }
}

async function triggerSync(req, res) {
  try {
    const result = await reconcilePendingAnalytics();
    return res.json({ message: 'Analytics synchronization completed', ...result });
  } catch (err) {
    return res.status(500).json({ error: 'Synchronization failed', details: err.message });
  }
}

async function getInstitutionalDashboard(req, res) {
  try {
    const data = await getInstitutionalAnalytics(req.user, {
      examination_id: req.query.examination_id,
      department_id: req.query.department_id,
      batch_id: req.query.batch_id,
      student_id: req.query.student_id,
      date_from: req.query.date_from,
      date_to: req.query.date_to,
      institution_id: req.query.institution_id,
    });
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load institutional analytics', details: err.message });
  }
}

async function getStudentDetailedReport(req, res) {
  try {
    const studentId = Number(req.params.studentId);
    if (!studentId) return res.status(400).json({ error: 'Invalid studentId' });
    const report = await getIndividualStudentReport(req.user, studentId, req.query.examination_id);
    if (!report) return res.status(404).json({ error: 'Student report not found in your authorized scope' });
    return res.json(report);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load student performance report', details: err.message });
  }
}

async function exportReportViaPhp(req, res) {
  try {
    const format = req.query.format === 'html' ? 'html' : 'csv';
    const type = req.query.type || 'complete_exam';
    const instId = req.user.role === 'super_admin' ? (req.query.institution_id || '') : req.user.institution_id;

    const analytics = await getInstitutionalAnalytics(req.user, {
      examination_id: req.query.examination_id,
      department_id: req.query.department_id,
      batch_id: req.query.batch_id,
      student_id: req.query.student_id,
      date_from: req.query.date_from,
      date_to: req.query.date_to,
      institution_id: instId || undefined,
    });

    let individualReport = null;
    if (type === 'individual' && req.query.student_id) {
      individualReport = await getIndividualStudentReport(
        req.user,
        Number(req.query.student_id),
        req.query.examination_id || analytics.examination?.id
      );
    }

    const result = await callPhpEndpoint('/api/reports/generate.php', {
      method: 'POST',
      body: {
        report_type: type,
        format,
        generated_by: req.user.full_name || req.user.email,
        analytics,
        individual_report: individualReport,
      },
    });

    if (format === 'html') {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(result.text);
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="rsr_${type}_report.csv"`);
    return res.send(result.text);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
}

module.exports = {
  getDashboardOverview,
  getStudentAnalytics,
  getLeaderboard,
  getBatchAndDepartmentAnalytics,
  getInstitutionalDashboard,
  getStudentDetailedReport,
  triggerSync,
  exportReportViaPhp,
};
