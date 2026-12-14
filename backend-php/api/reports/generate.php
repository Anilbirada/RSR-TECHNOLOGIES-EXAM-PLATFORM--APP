<?php
require_once __DIR__ . '/../../config/database.php';

verifyInternalBridgeAuth();

$rawBody = file_get_contents('php://input');
$postData = $rawBody ? json_decode($rawBody, true) : null;

function esc($val): string {
    return htmlspecialchars((string)($val ?? ''), ENT_QUOTES, 'UTF-8');
}

function fmtDate($val): string {
    if (!$val) return '—';
    $ts = strtotime((string)$val);
    return $ts ? date('d M Y, H:i', $ts) : (string)$val;
}

function filterRowsByType(array $tracker, array $leaderboard, string $reportType): array {
    switch ($reportType) {
        case 'pass':
            return array_values(array_filter($tracker, fn($r) => ($r['result_status'] ?? '') === 'PASS'));
        case 'fail':
            return array_values(array_filter($tracker, fn($r) => ($r['result_status'] ?? '') === 'FAIL'));
        case 'not_attempted':
            return array_values(array_filter($tracker, fn($r) => ($r['result_status'] ?? '') === 'NOT_ATTEMPTED'));
        case 'leaderboard':
            return $leaderboard;
        default:
            return $tracker;
    }
}

$reportType = $postData['report_type'] ?? ($_GET['type'] ?? 'complete_exam');
$format = ($postData['format'] ?? ($_GET['format'] ?? 'csv')) === 'html' ? 'html' : 'csv';
$generatedBy = $postData['generated_by'] ?? 'DSATM Administrator';
$analytics = $postData['analytics'] ?? null;
$individualReport = $postData['individual_report'] ?? null;

// Backwards-compatible GET fallback if called directly without POST payload
if (!$analytics) {
    $pg = Database::pgsql();
    $stmt = $pg->query("SELECT attempt_id, student_name, COALESCE(institution_name, 'DSATM') AS institution_name,
                               COALESCE(department_name, '-') AS department_name, COALESCE(batch_name, '-') AS batch_name,
                               examination_title, category_name, total_questions, attempted_count, correct_count,
                               obtained_marks, total_marks, percentage, accuracy_percentage, passed, time_consumed_seconds, submitted_at
                        FROM fact_exam_results ORDER BY submitted_at DESC LIMIT 500");
    $rows = $stmt->fetchAll();
    $analytics = [
        'examination' => ['title' => 'DSATM Institutional Assessment', 'total_questions' => 100, 'duration_minutes' => 90, 'total_marks' => 100, 'passing_marks' => 40],
        'summary' => [
            'total_assigned' => count($rows), 'total_attempted' => count($rows),
            'passed' => count(array_filter($rows, fn($r) => !empty($r['passed']))),
            'failed' => count(array_filter($rows, fn($r) => empty($r['passed']))),
            'not_attempted' => 0, 'in_progress' => 0, 'pending_evaluation' => 0,
            'total_evaluated' => count($rows), 'total_submitted' => count($rows),
            'submitted_manual' => count($rows), 'auto_submitted' => 0,
            'pass_percentage' => 0, 'fail_percentage' => 0, 'avg_score' => 0, 'avg_percentage' => 0, 'highest_score' => 0, 'lowest_score' => 0,
        ],
        'leaderboard' => [],
        'tracker' => array_map(fn($r, $i) => [
            'serial_no' => $i + 1,
            'student_name' => $r['student_name'],
            'student_code' => '—',
            'email' => '—',
            'department_name' => $r['department_name'],
            'batch_name' => $r['batch_name'],
            'examination_title' => $r['examination_title'],
            'assignment_status' => 'Assigned',
            'exam_status' => 'SUBMITTED',
            'result_status' => !empty($r['passed']) ? 'PASS' : 'FAIL',
            'obtained_marks' => $r['obtained_marks'],
            'max_marks' => $r['total_marks'],
            'percentage' => $r['percentage'],
            'correct_count' => $r['correct_count'],
            'incorrect_count' => max(0, (int)$r['attempted_count'] - (int)$r['correct_count']),
            'unanswered_count' => max(0, (int)$r['total_questions'] - (int)$r['attempted_count']),
            'accuracy_percentage' => $r['accuracy_percentage'],
            'time_consumed_seconds' => $r['time_consumed_seconds'],
            'submitted_at' => $r['submitted_at'],
        ], $rows, array_keys($rows)),
        'departments' => [],
        'batches' => [],
        'technologies' => [],
    ];
}

$exam = $analytics['examination'] ?? [];
$summary = $analytics['summary'] ?? [];
$leaderboard = $analytics['leaderboard'] ?? [];
$tracker = $analytics['tracker'] ?? [];
$departments = $analytics['departments'] ?? [];
$batches = $analytics['batches'] ?? [];
$technologies = $analytics['technologies'] ?? [];

$filteredTracker = filterRowsByType($tracker, $leaderboard, $reportType);

if ($format === 'csv') {
    header('Content-Type: text/csv; charset=utf-8');
    $out = fopen('php://output', 'w');
    // UTF-8 BOM for clean Excel opening
    fprintf($out, chr(0xEF) . chr(0xBB) . chr(0xBF));

    fputcsv($out, [
        'Serial No', 'Student Name', 'Student ID', 'Email', 'Department', 'Batch',
        'Examination', 'Assignment Status', 'Exam Status', 'Result Status (PASS/FAIL)',
        'Obtained Marks', 'Maximum Marks', 'Percentage %', 'Correct Answers',
        'Incorrect Answers', 'Unanswered', 'Accuracy %', 'Time Taken (sec)', 'Submitted At',
    ]);

    $rowsToExport = $reportType === 'individual' && $individualReport ? [$individualReport['student']] : $filteredTracker;
    foreach ($rowsToExport as $idx => $r) {
        fputcsv($out, [
            $r['serial_no'] ?? ($idx + 1),
            $r['student_name'] ?? '',
            $r['student_code'] ?? '',
            $r['email'] ?? '',
            $r['department_name'] ?? '',
            $r['batch_name'] ?? '',
            $r['examination_title'] ?? ($exam['title'] ?? ''),
            $r['assignment_status'] ?? 'Assigned',
            $r['exam_status'] ?? 'NOT_ATTEMPTED',
            $r['result_status'] ?? 'NOT_ATTEMPTED',
            $r['obtained_marks'] !== null ? $r['obtained_marks'] : '—',
            $r['max_marks'] ?? ($exam['total_marks'] ?? 100),
            $r['percentage'] !== null ? $r['percentage'] . '%' : '—',
            $r['correct_count'] ?? 0,
            $r['incorrect_count'] ?? 0,
            $r['unanswered_count'] ?? 0,
            ($r['accuracy_percentage'] ?? 0) . '%',
            $r['time_consumed_seconds'] ?? 0,
            $r['submitted_at'] ?? '—',
        ]);
    }

    if (count($technologies) > 0) {
        fputcsv($out, []);
        fputcsv($out, ['TECHNOLOGY-WISE PERFORMANCE SUMMARY']);
        fputcsv($out, ['Technology', 'Total Questions', 'Avg Correct', 'Avg Incorrect', 'Avg Accuracy %']);
        foreach ($technologies as $t) {
            fputcsv($out, [
                $t['technology'], $t['total_questions'], $t['avg_correct'], $t['avg_incorrect'], $t['avg_accuracy'] . '%',
            ]);
        }
    }

    fclose($out);
    exit;
}

// HTML / Print-to-PDF Complete Institutional Report
header('Content-Type: text/html; charset=utf-8');
$rsrLogoPath = __DIR__ . '/../../assets/rsr-technologies-logo.png';
$dsatmLogoPath = __DIR__ . '/../../assets/dsatm-crest.png';
$rsrLogoUri = file_exists($rsrLogoPath) ? 'data:image/png;base64,' . base64_encode((string)file_get_contents($rsrLogoPath)) : '';
$dsatmLogoUri = file_exists($dsatmLogoPath) ? 'data:image/png;base64,' . base64_encode((string)file_get_contents($dsatmLogoPath)) : '';

$reportLabels = [
    'complete_exam' => 'Complete Examination Report',
    'institution' => 'Complete Institution Report',
    'pass' => 'Passed Students Report',
    'fail' => 'Failed Students Report',
    'not_attempted' => 'Not Attempted Students Report',
    'department' => 'Department-Wise Performance Report',
    'batch' => 'Batch-Wise Performance Report',
    'technology' => 'Technology-Wise Performance Report',
    'leaderboard' => 'Complete Student Leaderboard Report',
    'individual' => 'Individual Student Performance Report',
];
$reportLabel = $reportLabels[$reportType] ?? 'Complete Institutional Examination Report';
$generatedAt = date('d M Y, h:i A');
$totalAssigned = max(1, (int)($summary['total_assigned'] ?? 0));
$totalEval = max(1, (int)($summary['total_evaluated'] ?? 0));
?>
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>RSR TECH EXAM – <?= esc($reportLabel) ?></title>
<style>
  @page {
    size: A4 landscape;
    margin: 14mm 14mm 18mm 14mm;
  }
  * { box-sizing: border-box; }
  body {
    font-family: 'Inter', 'Segoe UI', system-ui, sans-serif;
    color: #111827;
    background: #ffffff;
    margin: 0;
    padding: 0;
    font-size: 12.5px;
    line-height: 1.45;
  }
  .toolbar {
    position: sticky;
    top: 0;
    z-index: 50;
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
    padding: 12px 24px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .btn-print {
    padding: 10px 20px;
    background: linear-gradient(135deg, #2563eb, #7c3aed);
    color: #fff;
    border: none;
    border-radius: 10px;
    font-weight: 700;
    font-size: 14px;
    cursor: pointer;
  }
  .page {
    padding: 24px 32px 48px;
    page-break-after: always;
    position: relative;
  }
  .page:last-of-type {
    page-break-after: auto;
  }
  .cover-page {
    min-height: 82vh;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    border: 2px solid #e2e8f0;
    border-radius: 16px;
    padding: 36px;
    background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
  }
  .brand-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 3px solid #2563eb;
    padding-bottom: 18px;
  }
  .brand-row img { height: 54px; width: auto; object-fit: contain; }
  .cover-title {
    font-size: 32px;
    font-weight: 900;
    color: #111827;
    margin: 18px 0 8px;
  }
  .cover-subtitle {
    font-size: 18px;
    font-weight: 700;
    color: #2563eb;
    margin: 0 0 24px;
  }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    margin-top: 18px;
  }
  .meta-box {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 14px;
  }
  .meta-box label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; display: block; }
  .meta-box strong { font-size: 15px; color: #111827; }
  .section-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    border-bottom: 2px solid #2563eb;
    padding-bottom: 8px;
    margin-bottom: 16px;
  }
  .section-head h2 { margin: 0; font-size: 20px; font-weight: 800; color: #111827; }
  .section-head span { font-size: 12px; color: #64748b; font-weight: 600; }
  .kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
    margin-bottom: 18px;
  }
  .kpi {
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 12px 14px;
    background: #ffffff;
  }
  .kpi-green { border-left: 4px solid #16a34a; background: #f0fdf4; }
  .kpi-red { border-left: 4px solid #dc2626; background: #fef2f2; }
  .kpi-blue { border-left: 4px solid #2563eb; background: #eff6ff; }
  .kpi-amber { border-left: 4px solid #d97706; background: #fffbeb; }
  .kpi-label { font-size: 11.5px; color: #475569; font-weight: 700; }
  .kpi-val { font-size: 22px; font-weight: 800; color: #111827; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11.5px; }
  th {
    background: #f1f5f9;
    color: #111827;
    font-weight: 700;
    text-align: left;
    padding: 8px 6px;
    border-bottom: 2px solid #cbd5e1;
  }
  td { padding: 7px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
  tr { page-break-inside: avoid; }
  .badge {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 700;
  }
  .b-pass { background: #dcfce7; color: #166534; }
  .b-fail { background: #fee2e2; color: #991b1b; }
  .b-prog { background: #dbeafe; color: #1e40af; }
  .b-none { background: #f1f5f9; color: #475569; }
  .b-pend { background: #fef3c7; color: #92400e; }
  .footer-bar {
    margin-top: 22px;
    padding-top: 10px;
    border-top: 1px solid #cbd5e1;
    display: flex;
    justify-content: space-between;
    font-size: 11px;
    color: #64748b;
  }
  @media print {
    .toolbar { display: none; }
    .page { padding: 0; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>RSR TECH EXAM</strong> • <?= esc($reportLabel) ?> (Print or Save as PDF)
    </div>
    <button class="btn-print" onclick="window.print()">Print / Save Complete PDF</button>
  </div>

  <!-- COVER PAGE -->
  <section class="page">
    <div class="cover-page">
      <div class="brand-row">
        <div>
          <?php if ($rsrLogoUri): ?>
            <img src="<?= $rsrLogoUri ?>" alt="RSR Technologies" />
          <?php endif; ?>
        </div>
        <div style="text-align: center;">
          <div style="font-size: 17px; font-weight: 800; color: #111827;">
            DAYANANDA SAGAR ACADEMY OF TECHNOLOGY AND MANAGEMENT
          </div>
          <div style="font-size: 13px; color: #475569; font-weight: 600;">
            RSR TECH EXAM – Intelligent Programming Assessment Platform
          </div>
        </div>
        <div>
          <?php if ($dsatmLogoUri): ?>
            <img src="<?= $dsatmLogoUri ?>" alt="DSATM Logo" />
          <?php endif; ?>
        </div>
      </div>

      <div>
        <span class="badge b-prog" style="font-size: 12px; padding: 4px 12px;">OFFICIAL INSTITUTIONAL REPORT</span>
        <h1 class="cover-title"><?= esc($exam['title'] ?? 'DSATM Programming Assessment') ?></h1>
        <p class="cover-subtitle"><?= esc($reportLabel) ?></p>

        <div class="meta-grid">
          <div class="meta-box"><label>Report Type</label><strong><?= esc($reportLabel) ?></strong></div>
          <div class="meta-box"><label>Generated On</label><strong><?= esc($generatedAt) ?></strong></div>
          <div class="meta-box"><label>Generated By</label><strong><?= esc($generatedBy) ?></strong></div>
          <div class="meta-box"><label>Duration</label><strong><?= esc($exam['duration_minutes'] ?? 90) ?> Minutes</strong></div>
          <div class="meta-box"><label>Total Questions</label><strong><?= esc($exam['total_questions'] ?? 100) ?> MCQs</strong></div>
          <div class="meta-box"><label>Total Assigned Students</label><strong><?= esc($summary['total_assigned'] ?? 0) ?> Students</strong></div>
        </div>
      </div>

      <div class="footer-bar">
        <span>RSR TECHNOLOGIES • DSATM Institutional Identity</span>
        <span>Confidential Institutional Examination Report</span>
        <span>Page 1</span>
      </div>
    </div>
  </section>

  <?php if ($reportType === 'individual' && $individualReport): ?>
  <?php $stu = $individualReport['student']; ?>
  <section class="page">
    <div class="section-head">
      <h2>Individual Student Performance Report</h2>
      <span><?= esc($stu['student_name']) ?> (<?= esc($stu['student_code']) ?>)</span>
    </div>
    <div class="kpi-grid">
      <div class="kpi kpi-blue"><div class="kpi-label">Obtained Marks</div><div class="kpi-val"><?= esc($stu['obtained_marks'] ?? 0) ?> / <?= esc($stu['max_marks'] ?? 100) ?></div></div>
      <div class="kpi <?= ($stu['result_status'] ?? '') === 'PASS' ? 'kpi-green' : 'kpi-red' ?>">
        <div class="kpi-label">Result Status</div><div class="kpi-val"><?= esc($stu['result_status']) ?></div>
      </div>
      <div class="kpi"><div class="kpi-label">Percentage</div><div class="kpi-val"><?= esc($stu['percentage'] ?? 0) ?>%</div></div>
      <div class="kpi"><div class="kpi-label">Accuracy</div><div class="kpi-val"><?= esc($stu['accuracy_percentage'] ?? 0) ?>%</div></div>
    </div>
    <table>
      <tbody>
        <tr><th>Full Name</th><td><?= esc($stu['student_name']) ?></td><th>Student ID</th><td><?= esc($stu['student_code']) ?></td></tr>
        <tr><th>Email</th><td><?= esc($stu['email']) ?></td><th>Institution</th><td><?= esc($stu['institution_name']) ?></td></tr>
        <tr><th>Department</th><td><?= esc($stu['department_name']) ?></td><th>Batch</th><td><?= esc($stu['batch_name']) ?></td></tr>
        <tr><th>Exam Status</th><td><?= esc($stu['exam_status']) ?></td><th>Submitted At</th><td><?= esc(fmtDate($stu['submitted_at'])) ?></td></tr>
      </tbody>
    </table>
    <h3 style="margin-top: 20px;">Technology-Wise Performance Breakdown</h3>
    <table>
      <thead><tr><th>Technology</th><th>Total Questions</th><th>Correct</th><th>Incorrect</th><th>Accuracy %</th></tr></thead>
      <tbody>
        <?php foreach ($individualReport['technologies'] ?? [] as $t): ?>
        <tr>
          <td><strong><?= esc($t['technology']) ?></strong></td>
          <td><?= esc($t['total_questions']) ?></td>
          <td><?= esc($t['correct_count']) ?></td>
          <td><?= esc($t['incorrect_count']) ?></td>
          <td><strong><?= esc($t['accuracy_percentage']) ?>%</strong></td>
        </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
    <div class="footer-bar"><span>RSR TECHNOLOGIES • DSATM</span><span><?= esc($generatedAt) ?></span><span>Confidential Institutional Examination Report</span></div>
  </section>
  <?php else: ?>

  <!-- PAGE 2: EXAMINATION SUMMARY -->
  <section class="page">
    <div class="section-head">
      <h2>Page 2 – Examination Performance Summary</h2>
      <span>Authoritative MySQL + PostgreSQL Reconciled Metrics</span>
    </div>
    <div class="kpi-grid">
      <div class="kpi kpi-blue"><div class="kpi-label">Total Assigned Students</div><div class="kpi-val"><?= esc($summary['total_assigned'] ?? 0) ?></div></div>
      <div class="kpi"><div class="kpi-label">Total Attempted</div><div class="kpi-val"><?= esc($summary['total_attempted'] ?? 0) ?></div></div>
      <div class="kpi kpi-green"><div class="kpi-label">Passed (<?= esc($summary['pass_percentage'] ?? 0) ?>%)</div><div class="kpi-val"><?= esc($summary['passed'] ?? 0) ?></div></div>
      <div class="kpi kpi-red"><div class="kpi-label">Failed (<?= esc($summary['fail_percentage'] ?? 0) ?>%)</div><div class="kpi-val"><?= esc($summary['failed'] ?? 0) ?></div></div>
      <div class="kpi kpi-amber"><div class="kpi-label">Not Attempted</div><div class="kpi-val"><?= esc($summary['not_attempted'] ?? 0) ?></div></div>
      <div class="kpi kpi-blue"><div class="kpi-label">Currently In Progress</div><div class="kpi-val"><?= esc($summary['in_progress'] ?? 0) ?></div></div>
      <div class="kpi"><div class="kpi-label">Submitted (Manual / Auto)</div><div class="kpi-val"><?= esc($summary['submitted_manual'] ?? 0) ?> / <?= esc($summary['auto_submitted'] ?? 0) ?></div></div>
      <div class="kpi"><div class="kpi-label">Avg / High / Low Score</div><div class="kpi-val" style="font-size:17px;"><?= esc($summary['avg_score'] ?? 0) ?> / <?= esc($summary['highest_score'] ?? 0) ?> / <?= esc($summary['lowest_score'] ?? 0) ?></div></div>
    </div>

    <div class="section-head" style="margin-top: 22px;">
      <h2>Page 3 – Pass / Fail Reconciliation Summary</h2>
      <span>Evaluated Denominator: <?= esc($summary['total_evaluated'] ?? 0) ?> | Assigned Denominator: <?= esc($summary['total_assigned'] ?? 0) ?></span>
    </div>
    <table>
      <thead><tr><th>Status Category</th><th>Student Count</th><th>% of Assigned</th><th>% of Evaluated</th></tr></thead>
      <tbody>
        <tr><td><span class="badge b-pass">Passed</span></td><td><strong><?= esc($summary['passed'] ?? 0) ?></strong></td><td><?= round((($summary['passed'] ?? 0) / $totalAssigned) * 100, 2) ?>%</td><td><?= esc($summary['pass_percentage'] ?? 0) ?>%</td></tr>
        <tr><td><span class="badge b-fail">Failed</span></td><td><strong><?= esc($summary['failed'] ?? 0) ?></strong></td><td><?= round((($summary['failed'] ?? 0) / $totalAssigned) * 100, 2) ?>%</td><td><?= esc($summary['fail_percentage'] ?? 0) ?>%</td></tr>
        <tr><td><span class="badge b-none">Not Attempted</span></td><td><strong><?= esc($summary['not_attempted'] ?? 0) ?></strong></td><td><?= round((($summary['not_attempted'] ?? 0) / $totalAssigned) * 100, 2) ?>%</td><td>—</td></tr>
        <tr><td><span class="badge b-prog">In Progress</span></td><td><strong><?= esc($summary['in_progress'] ?? 0) ?></strong></td><td><?= round((($summary['in_progress'] ?? 0) / $totalAssigned) * 100, 2) ?>%</td><td>—</td></tr>
        <tr><td><span class="badge b-pend">Pending Evaluation</span></td><td><strong><?= esc($summary['pending_evaluation'] ?? 0) ?></strong></td><td><?= round((($summary['pending_evaluation'] ?? 0) / $totalAssigned) * 100, 2) ?>%</td><td>—</td></tr>
      </tbody>
    </table>
    <div class="footer-bar"><span>RSR TECHNOLOGIES • DSATM</span><span><?= esc($generatedAt) ?></span><span>Confidential Institutional Examination Report • Page 2–3</span></div>
  </section>

  <!-- PAGE 4: COMPLETE STUDENT LEADERBOARD -->
  <section class="page">
    <div class="section-head">
      <h2>Page 4 – Complete Evaluated Student Leaderboard</h2>
      <span>All <?= count($leaderboard) ?> Evaluated Students (No Top-10 Cap)</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>Rank</th><th>Student Name</th><th>Student ID</th><th>Department</th><th>Batch</th>
          <th>Marks</th><th>%</th><th>Correct</th><th>Incorrect</th><th>Accuracy</th><th>Status</th>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($leaderboard as $r): ?>
        <tr>
          <td><strong>#<?= esc($r['rank']) ?></strong></td>
          <td><strong><?= esc($r['student_name']) ?></strong></td>
          <td><?= esc($r['student_code']) ?></td>
          <td><?= esc($r['department_name']) ?></td>
          <td><?= esc($r['batch_name']) ?></td>
          <td><?= esc($r['obtained_marks']) ?> / <?= esc($r['max_marks']) ?></td>
          <td><?= esc($r['percentage']) ?>%</td>
          <td><?= esc($r['correct_count']) ?></td>
          <td><?= esc($r['incorrect_count']) ?></td>
          <td><?= esc($r['accuracy_percentage']) ?>%</td>
          <td><span class="badge <?= $r['result_status'] === 'PASS' ? 'b-pass' : 'b-fail' ?>"><?= esc($r['result_status']) ?></span></td>
        </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
    <div class="footer-bar"><span>RSR TECHNOLOGIES • DSATM</span><span><?= esc($generatedAt) ?></span><span>Confidential Institutional Examination Report • Page 4</span></div>
  </section>

  <!-- PAGE 5: COMPLETE STUDENT STATUS TRACKER -->
  <section class="page">
    <div class="section-head">
      <h2>Page 5 – Complete Student Status Report</h2>
      <span>Showing <?= count($filteredTracker) ?> Assigned Students</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th><th>Student Name</th><th>Student ID</th><th>Email</th><th>Department</th>
          <th>Batch</th><th>Exam Status</th><th>Result Status</th><th>Marks</th><th>%</th><th>Submitted</th>
        </tr>
      </thead>
      <tbody>
        <?php foreach ($filteredTracker as $idx => $r): ?>
        <?php
          $rs = $r['result_status'] ?? 'NOT_ATTEMPTED';
          $bClass = $rs === 'PASS' ? 'b-pass' : ($rs === 'FAIL' ? 'b-fail' : ($rs === 'IN_PROGRESS' ? 'b-prog' : ($rs === 'PENDING_EVALUATION' ? 'b-pend' : 'b-none')));
        ?>
        <tr>
          <td><?= esc($r['serial_no'] ?? ($idx + 1)) ?></td>
          <td><strong><?= esc($r['student_name']) ?></strong></td>
          <td><?= esc($r['student_code']) ?></td>
          <td><?= esc($r['email']) ?></td>
          <td><?= esc($r['department_name']) ?></td>
          <td><?= esc($r['batch_name']) ?></td>
          <td><?= esc($r['exam_status']) ?></td>
          <td><span class="badge <?= $bClass ?>"><?= esc($rs) ?></span></td>
          <td><?= $r['obtained_marks'] !== null ? esc($r['obtained_marks']) : '—' ?></td>
          <td><?= $r['percentage'] !== null ? esc($r['percentage']) . '%' : '—' ?></td>
          <td><?= esc(fmtDate($r['submitted_at'])) ?></td>
        </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
    <div class="footer-bar"><span>RSR TECHNOLOGIES • DSATM</span><span><?= esc($generatedAt) ?></span><span>Confidential Institutional Examination Report • Page 5</span></div>
  </section>

  <!-- PAGE 6 & 7: DEPARTMENT & BATCH PERFORMANCE -->
  <section class="page">
    <div class="section-head">
      <h2>Page 6 – Department-Wise Performance</h2>
      <span><?= count($departments) ?> Departments</span>
    </div>
    <table>
      <thead>
        <tr><th>Department</th><th>Assigned</th><th>Attempted</th><th>Passed</th><th>Failed</th><th>Not Attempted</th><th>Pass %</th><th>Avg Marks</th><th>High / Low</th></tr>
      </thead>
      <tbody>
        <?php foreach ($departments as $d): ?>
        <tr>
          <td><strong><?= esc($d['department_name']) ?></strong></td>
          <td><?= esc($d['total_assigned']) ?></td>
          <td><?= esc($d['attempted']) ?></td>
          <td><span class="badge b-pass"><?= esc($d['passed']) ?></span></td>
          <td><span class="badge b-fail"><?= esc($d['failed']) ?></span></td>
          <td><?= esc($d['not_attempted']) ?></td>
          <td><strong><?= esc($d['pass_percentage']) ?>%</strong></td>
          <td><?= esc($d['avg_marks']) ?></td>
          <td><?= esc($d['highest_marks']) ?> / <?= esc($d['lowest_marks']) ?></td>
        </tr>
        <?php endforeach; ?>
      </tbody>
    </table>

    <div class="section-head" style="margin-top: 26px;">
      <h2>Page 7 – Batch-Wise Performance</h2>
      <span><?= count($batches) ?> Batches</span>
    </div>
    <table>
      <thead>
        <tr><th>Batch</th><th>Assigned</th><th>Completed</th><th>Passed</th><th>Failed</th><th>Not Attempted</th><th>Pass %</th><th>Avg Score</th><th>High / Low</th></tr>
      </thead>
      <tbody>
        <?php foreach ($batches as $b): ?>
        <tr>
          <td><strong><?= esc($b['batch_name']) ?></strong></td>
          <td><?= esc($b['assigned_students']) ?></td>
          <td><?= esc($b['completed']) ?></td>
          <td><span class="badge b-pass"><?= esc($b['passed']) ?></span></td>
          <td><span class="badge b-fail"><?= esc($b['failed']) ?></span></td>
          <td><?= esc($b['not_attempted']) ?></td>
          <td><strong><?= esc($b['pass_percentage']) ?>%</strong></td>
          <td><?= esc($b['avg_score']) ?></td>
          <td><?= esc($b['highest_score']) ?> / <?= esc($b['lowest_score']) ?></td>
        </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
    <div class="footer-bar"><span>RSR TECHNOLOGIES • DSATM</span><span><?= esc($generatedAt) ?></span><span>Confidential Institutional Examination Report • Page 6–7</span></div>
  </section>

  <!-- PAGE 8: TECHNOLOGY-WISE PERFORMANCE -->
  <section class="page">
    <div class="section-head">
      <h2>Page 8 – Technology-Wise Performance (10 Mandatory Technologies)</h2>
      <span>100-Question Unified Assessment Breakdown</span>
    </div>
    <table>
      <thead>
        <tr><th>Technology</th><th>Questions</th><th>Avg Correct</th><th>Avg Incorrect</th><th>Avg Accuracy %</th><th>Weakest Topics</th></tr>
      </thead>
      <tbody>
        <?php foreach ($technologies as $t): ?>
        <?php
          $wt = array_map(fn($w) => $w['topic_name'] . ' (' . $w['accuracy'] . '%)', $t['weakest_topics'] ?? []);
        ?>
        <tr>
          <td><strong><?= esc($t['technology']) ?></strong></td>
          <td><?= esc($t['total_questions']) ?></td>
          <td><?= esc($t['avg_correct']) ?></td>
          <td><?= esc($t['avg_incorrect']) ?></td>
          <td><strong><?= esc($t['avg_accuracy']) ?>%</strong></td>
          <td><?= esc(count($wt) ? implode(', ', $wt) : '—') ?></td>
        </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
    <div class="footer-bar"><span>RSR TECHNOLOGIES • DSATM</span><span><?= esc($generatedAt) ?></span><span>Confidential Institutional Examination Report • Page 8</span></div>
  </section>
  <?php endif; ?>
</body>
</html>
