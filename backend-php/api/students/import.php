<?php
require_once __DIR__ . '/../../config/database.php';

$rawBody = verifyInternalBridgeAuth();
$payload = json_decode($rawBody, true);
if (!is_array($payload) || empty($payload['csv_content'])) {
    jsonResponse(['error' => 'csv_content is required'], 400);
}

$institutionId = (int)($payload['institution_id'] ?? 1);
$departmentId = !empty($payload['department_id']) ? (int)$payload['department_id'] : null;
$batchId = !empty($payload['batch_id']) ? (int)$payload['batch_id'] : null;

$lines = preg_split("/\r\n|\n|\r/", trim((string)$payload['csv_content']));
if (count($lines) < 2) {
    jsonResponse(['error' => 'CSV must contain a header row and at least one student row'], 400);
}

$header = array_map(fn($h) => strtolower(trim((string)$h)), str_getcsv(array_shift($lines), ',', '"', ''));
$pdo = Database::mysql();

$imported = 0;
$skipped = 0;
$errors = [];

$stmt = $pdo->prepare(
    'INSERT INTO users (role_id, institution_id, department_id, batch_id, full_name, email, password_hash, phone, registration_number)
     VALUES (4, ?, ?, ?, ?, ?, ?, ?, ?)'
);
$checkStmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');

foreach ($lines as $idx => $line) {
    if (trim($line) === '') continue;
    $cols = str_getcsv($line, ',', '"', '');
    $row = [];
    foreach ($header as $i => $key) {
        $row[$key] = trim((string)($cols[$i] ?? ''));
    }

    $email = strtolower($row['email'] ?? '');
    $name = $row['full_name'] ?? ($row['name'] ?? '');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $name === '') {
        $errors[] = 'Row ' . ($idx + 2) . ': Invalid email or full_name';
        continue;
    }

    $checkStmt->execute([$email]);
    if ($checkStmt->fetchColumn()) {
        $skipped++;
        continue;
    }

    $rawPass = $row['password'] ?? 'Student@123';
    $hash = password_hash($rawPass, PASSWORD_BCRYPT, ['cost' => 10]);

    $stmt->execute([
        $institutionId,
        $departmentId,
        $batchId,
        $name,
        $email,
        $hash,
        $row['phone'] ?? null,
        $row['registration_number'] ?? null,
    ]);
    $imported++;
}

jsonResponse([
    'message' => "Imported {$imported} students via PHP module",
    'imported' => $imported,
    'skipped' => $skipped,
    'errors' => $errors,
]);
