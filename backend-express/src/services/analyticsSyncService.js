const { mysqlPool, pgPool } = require('../config/db');

async function syncAttemptToPostgres(attemptId) {
  const [attemptRows] = await mysqlPool.query(
    `SELECT ea.id AS attempt_id, ea.examination_id, ex.title AS examination_title,
            ea.student_id, u.full_name AS student_name,
            u.institution_id, inst.name AS institution_name,
            u.department_id, dept.name AS department_name,
            u.batch_id, b.name AS batch_name,
            ex.category_id, pc.name AS category_name,
            ea.total_questions, ea.attempted_count, ea.correct_count, ea.incorrect_count,
            ea.obtained_marks, ea.total_marks, ea.percentage, ea.passed,
            ea.time_consumed_seconds, ea.submitted_at
     FROM exam_attempts ea
     JOIN examinations ex ON ex.id = ea.examination_id
     JOIN users u ON u.id = ea.student_id
     JOIN programming_categories pc ON pc.id = ex.category_id
     LEFT JOIN institutions inst ON inst.id = u.institution_id
     LEFT JOIN departments dept ON dept.id = u.department_id
     LEFT JOIN batches b ON b.id = u.batch_id
     WHERE ea.id = ? AND ea.status IN ('submitted', 'auto_submitted')
     LIMIT 1`,
    [attemptId]
  );

  if (!attemptRows.length) return false;
  const row = attemptRows[0];
  const accuracy = row.attempted_count > 0
    ? Number(((row.correct_count / row.attempted_count) * 100).toFixed(2))
    : 0;

  const [answerRows] = await mysqlPool.query(
    `SELECT ans.question_id, pc.name AS category_name, t.name AS topic_name,
            q.difficulty, COALESCE(ans.is_correct, 0) AS is_correct, ans.marks_awarded
     FROM exam_answers ans
     JOIN questions q ON q.id = ans.question_id
     JOIN programming_categories pc ON pc.id = q.category_id
     JOIN topics t ON t.id = q.topic_id
     WHERE ans.attempt_id = ?`,
    [attemptId]
  );

  const client = await pgPool.connect();
  try {
    await client.query('BEGIN');

    await client.query(
      `INSERT INTO fact_exam_results (
        attempt_id, examination_id, examination_title, student_id, student_name,
        institution_id, institution_name, department_id, department_name,
        batch_id, batch_name, category_id, category_name,
        total_questions, attempted_count, correct_count, incorrect_count,
        obtained_marks, total_marks, percentage, accuracy_percentage,
        passed, time_consumed_seconds, submitted_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, $12, $13,
        $14, $15, $16, $17,
        $18, $19, $20, $21,
        $22, $23, $24
      )
      ON CONFLICT (attempt_id) DO UPDATE SET
        obtained_marks = EXCLUDED.obtained_marks,
        percentage = EXCLUDED.percentage,
        accuracy_percentage = EXCLUDED.accuracy_percentage,
        passed = EXCLUDED.passed`,
      [
        row.attempt_id,
        row.examination_id,
        row.examination_title,
        row.student_id,
        row.student_name,
        row.institution_id,
        row.institution_name,
        row.department_id,
        row.department_name,
        row.batch_id,
        row.batch_name,
        row.category_id,
        row.category_name,
        row.total_questions,
        row.attempted_count,
        row.correct_count,
        row.incorrect_count,
        row.obtained_marks,
        row.total_marks,
        row.percentage,
        accuracy,
        Boolean(row.passed),
        row.time_consumed_seconds,
        row.submitted_at,
      ]
    );

    await client.query('DELETE FROM fact_topic_responses WHERE attempt_id = $1', [attemptId]);

    for (const ans of answerRows) {
      await client.query(
        `INSERT INTO fact_topic_responses (
          attempt_id, student_id, institution_id, category_name, topic_name,
          difficulty, is_correct, marks_awarded, submitted_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          attemptId,
          row.student_id,
          row.institution_id,
          ans.category_name,
          ans.topic_name,
          ans.difficulty,
          Boolean(ans.is_correct),
          ans.marks_awarded,
          row.submitted_at,
        ]
      );
    }

    const instKey = row.institution_id || 0;

    await client.query(
      `INSERT INTO agg_language_performance (institution_id, category_name, total_attempts, passed_attempts, avg_percentage, avg_accuracy, updated_at)
       SELECT COALESCE(institution_id, 0), category_name,
              COUNT(*), SUM(CASE WHEN passed THEN 1 ELSE 0 END),
              ROUND(AVG(percentage), 2), ROUND(AVG(accuracy_percentage), 2), NOW()
       FROM fact_exam_results
       WHERE COALESCE(institution_id, 0) = $1 AND category_name = $2
       GROUP BY COALESCE(institution_id, 0), category_name
       ON CONFLICT (institution_id, category_name) DO UPDATE SET
         total_attempts = EXCLUDED.total_attempts,
         passed_attempts = EXCLUDED.passed_attempts,
         avg_percentage = EXCLUDED.avg_percentage,
         avg_accuracy = EXCLUDED.avg_accuracy,
         updated_at = NOW()`,
      [instKey, row.category_name]
    );

    await client.query(
      `INSERT INTO agg_topic_performance (institution_id, category_name, topic_name, total_responses, correct_responses, accuracy_percentage, updated_at)
       SELECT COALESCE(institution_id, 0), category_name, topic_name,
              COUNT(*), SUM(CASE WHEN is_correct THEN 1 ELSE 0 END),
              ROUND((SUM(CASE WHEN is_correct THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(*), 0)) * 100, 2),
              NOW()
       FROM fact_topic_responses
       WHERE COALESCE(institution_id, 0) = $1
       GROUP BY COALESCE(institution_id, 0), category_name, topic_name
       ON CONFLICT (institution_id, category_name, topic_name) DO UPDATE SET
         total_responses = EXCLUDED.total_responses,
         correct_responses = EXCLUDED.correct_responses,
         accuracy_percentage = EXCLUDED.accuracy_percentage,
         updated_at = NOW()`,
      [instKey]
    );

    await client.query(
      `INSERT INTO sync_watermarks (source_name, last_attempt_id, last_synced_at)
       VALUES ('mysql_exam_attempts', $1, NOW())
       ON CONFLICT (source_name) DO UPDATE SET
         last_attempt_id = GREATEST(sync_watermarks.last_attempt_id, EXCLUDED.last_attempt_id),
         last_synced_at = NOW()`,
      [attemptId]
    );

    await client.query('COMMIT');

    await mysqlPool.query(
      `UPDATE analytics_sync_outbox SET status = 'synced', synced_at = NOW(), last_error = NULL WHERE attempt_id = ?`,
      [attemptId]
    );
    return true;
  } catch (err) {
    await client.query('ROLLBACK');
    await mysqlPool.query(
      `UPDATE analytics_sync_outbox SET status = 'failed', attempts = attempts + 1, last_error = ? WHERE attempt_id = ?`,
      [err.message, attemptId]
    );
    throw err;
  } finally {
    client.release();
  }
}

async function reconcilePendingAnalytics() {
  const [pending] = await mysqlPool.query(
    `SELECT attempt_id FROM analytics_sync_outbox WHERE status IN ('pending', 'failed') ORDER BY id ASC LIMIT 100`
  );
  let synced = 0;
  for (const item of pending) {
    await syncAttemptToPostgres(item.attempt_id);
    synced += 1;
  }
  return { totalPending: pending.length, synced };
}

module.exports = {
  syncAttemptToPostgres,
  reconcilePendingAnalytics,
};
