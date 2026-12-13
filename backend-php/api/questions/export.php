<?php
require_once __DIR__ . '/../../config/database.php';

verifyInternalBridgeAuth();

$pdo = Database::mysql();
$conds = ['q.is_active = 1'];
$params = [];

if (!empty($_GET['category_id'])) {
    $conds[] = 'q.category_id = ?';
    $params[] = (int)$_GET['category_id'];
}
if (!empty($_GET['difficulty'])) {
    $conds[] = 'q.difficulty = ?';
    $params[] = $_GET['difficulty'];
}

$sql = 'SELECT q.id, pc.name AS category, t.name AS topic, q.difficulty, q.question_format, q.title, q.statement, q.code_snippet, q.marks, q.negative_marks, q.explanation, q.tags
        FROM questions q
        JOIN programming_categories pc ON pc.id = q.category_id
        JOIN topics t ON t.id = q.topic_id
        WHERE ' . implode(' AND ', $conds) . ' ORDER BY q.id ASC';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

header('Content-Type: text/csv; charset=utf-8');
$out = fopen('php://output', 'w');
fputcsv($out, ['ID', 'Category', 'Topic', 'Difficulty', 'Format', 'Title', 'Statement', 'Code Snippet', 'Marks', 'Negative Marks', 'Explanation', 'Tags']);
foreach ($rows as $r) {
    fputcsv($out, [
        $r['id'], $r['category'], $r['topic'], $r['difficulty'], $r['question_format'],
        $r['title'], $r['statement'], $r['code_snippet'], $r['marks'], $r['negative_marks'],
        $r['explanation'], $r['tags'],
    ]);
}
fclose($out);
