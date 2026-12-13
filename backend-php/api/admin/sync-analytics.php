<?php
require_once __DIR__ . '/../../config/database.php';

verifyInternalBridgeAuth();

$mysql = Database::mysql();
$pg = Database::pgsql();

$rows = $mysql->query(
    "SELECT id, attempt_id FROM analytics_sync_outbox WHERE status IN ('pending', 'failed') ORDER BY id ASC LIMIT 100"
)->fetchAll();

$synced = 0;
foreach ($rows as $item) {
    $attemptId = (int)$item['attempt_id'];
    $stmt = $mysql->prepare(
        "SELECT ea.id AS attempt_id, ea.examination_id, ex.title AS examination_title,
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
         WHERE ea.id = ? AND ea.status IN ('submitted', 'auto_submitted') LIMIT 1"
    );
    $stmt->execute([$attemptId]);
    $row = $stmt->fetch();
    if (!$row) continue;

    $accuracy = $row['attempted_count'] > 0
        ? round(($row['correct_count'] / $row['attempted_count']) * 100, 2)
        : 0;

    $pgStmt = $pg->prepare(
        "INSERT INTO fact_exam_results (
            attempt_id, examination_id, examination_title, student_id, student_name,
            institution_id, institution_name, department_id, department_name,
            batch_id, batch_name, category_id, category_name,
            total_questions, attempted_count, correct_count, incorrect_count,
            obtained_marks, total_marks, percentage, accuracy_percentage,
            passed, time_consumed_seconds, submitted_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (attempt_id) DO UPDATE SET percentage = EXCLUDED.percentage, passed = EXCLUDED.passed"
    );
    $pgStmt->execute([
        $row['attempt_id'], $row['examination_id'], $row['examination_title'],
        $row['student_id'], $row['student_name'], $row['institution_id'], $row['institution_name'],
        $row['department_id'], $row['department_name'], $row['batch_id'], $row['batch_name'],
        $row['category_id'], $row['category_name'], $row['total_questions'], $row['attempted_count'],
        $row['correct_count'], $row['incorrect_count'], $row['obtained_marks'], $row['total_marks'],
        $row['percentage'], $accuracy, $row['passed'] ? 'true' : 'false',
        $row['time_consumed_seconds'], $row['submitted_at'],
    ]);

    $mysql->prepare("UPDATE analytics_sync_outbox SET status = 'synced', synced_at = NOW() WHERE attempt_id = ?")
          ->execute([$attemptId]);
    $synced++;
}

jsonResponse(['message' => 'PHP analytics reconciliation complete', 'synced' => $synced]);
