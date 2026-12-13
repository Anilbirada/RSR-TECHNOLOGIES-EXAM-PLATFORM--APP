<?php
require_once __DIR__ . '/../../config/database.php';

$rawBody = verifyInternalBridgeAuth();
$payload = json_decode($rawBody, true);
if (!is_array($payload) || empty($payload['csv_content'])) {
    jsonResponse(['error' => 'csv_content is required'], 400);
}

$createdBy = (int)($payload['created_by'] ?? 1);
$institutionId = isset($payload['institution_id']) && $payload['institution_id'] !== '' ? (int)$payload['institution_id'] : null;

$lines = preg_split("/\r\n|\n|\r/", trim((string)$payload['csv_content']));
if (count($lines) < 2) {
    jsonResponse(['error' => 'CSV must contain a header row and at least one question row'], 400);
}

$pdo = Database::mysql();
$catRows = $pdo->query('SELECT id, LOWER(name) AS name FROM programming_categories')->fetchAll();
$catMap = [];
foreach ($catRows as $r) {
    $catMap[$r['name']] = (int)$r['id'];
}

$topicRows = $pdo->query('SELECT id, category_id, LOWER(name) AS name FROM topics')->fetchAll();
$topicMap = [];
foreach ($topicRows as $t) {
    $topicMap[$t['category_id'] . ':' . $t['name']] = (int)$t['id'];
}

$header = str_getcsv(array_shift($lines), ',', '"', '');
$header = array_map(fn($h) => strtolower(trim((string)$h)), $header);

$inserted = 0;
$errors = [];

$pdo->beginTransaction();
try {
    $stmtQ = $pdo->prepare(
        'INSERT INTO questions (category_id, topic_id, institution_id, created_by, difficulty, question_format, title, statement, code_snippet, explanation, marks, negative_marks, tags)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmtOpt = $pdo->prepare(
        'INSERT INTO question_options (question_id, option_label, option_text, is_correct, sort_order) VALUES (?, ?, ?, ?, ?)'
    );

    foreach ($lines as $idx => $line) {
        if (trim($line) === '') continue;
        $cols = str_getcsv($line, ',', '"', '');
        $row = [];
        foreach ($header as $i => $key) {
            $row[$key] = trim((string)($cols[$i] ?? ''));
        }

        $catKey = strtolower($row['category'] ?? '');
        $catId = $catMap[$catKey] ?? null;
        if (!$catId) {
            $errors[] = 'Row ' . ($idx + 2) . ': Unknown category "' . ($row['category'] ?? '') . '"';
            continue;
        }

        $topicKey = $catId . ':' . strtolower($row['topic'] ?? '');
        $topicId = $topicMap[$topicKey] ?? null;
        if (!$topicId) {
            // fallback to first topic of category
            foreach ($topicRows as $t) {
                if ((int)$t['category_id'] === $catId) {
                    $topicId = (int)$t['id'];
                    break;
                }
            }
        }

        $title = $row['title'] ?: substr($row['statement'] ?? 'Imported Question', 0, 80);
        $statement = $row['statement'] ?? '';
        if ($statement === '') {
            $errors[] = 'Row ' . ($idx + 2) . ': Missing statement';
            continue;
        }

        $stmtQ->execute([
            $catId,
            $topicId,
            $institutionId,
            $createdBy,
            $row['difficulty'] ?: 'Intermediate',
            $row['question_format'] ?: 'single_choice',
            $title,
            $statement,
            $row['code_snippet'] ?: null,
            $row['explanation'] ?: 'Imported via PHP Question Bank Importer.',
            (float)($row['marks'] ?: 2),
            (float)($row['negative_marks'] ?: 0),
            $row['tags'] ?: null,
        ]);
        $qId = (int)$pdo->lastInsertId();

        $correctLetters = array_map('strtoupper', array_map('trim', explode('|', $row['correct_option'] ?? 'A')));
        $opts = [
            'A' => $row['option_a'] ?? '',
            'B' => $row['option_b'] ?? '',
            'C' => $row['option_c'] ?? '',
            'D' => $row['option_d'] ?? '',
        ];
        $order = 1;
        foreach ($opts as $label => $text) {
            if ($text === '') continue;
            $stmtOpt->execute([$qId, $label, $text, in_array($label, $correctLetters, true) ? 1 : 0, $order++]);
        }
        $inserted++;
    }

    $pdo->commit();
    jsonResponse(['message' => "Imported {$inserted} questions via PHP module", 'inserted' => $inserted, 'errors' => $errors]);
} catch (Throwable $e) {
    $pdo->rollBack();
    jsonResponse(['error' => 'Import failed: ' . $e->getMessage()], 500);
}
