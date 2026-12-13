<?php
require_once __DIR__ . '/../config/database.php';

try {
    $mysqlOk = Database::mysql()->query('SELECT 1')->fetchColumn() == 1;
    $pgsqlOk = Database::pgsql()->query('SELECT 1')->fetchColumn() == 1;
    jsonResponse([
        'ok' => $mysqlOk && $pgsqlOk,
        'service' => 'rsr-tech-exam-php',
        'php_version' => PHP_VERSION,
        'mysql' => $mysqlOk,
        'postgresql' => $pgsqlOk,
    ]);
} catch (Throwable $e) {
    jsonResponse(['ok' => false, 'error' => $e->getMessage()], 500);
}
