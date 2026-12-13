<?php
declare(strict_types=1);

class Database
{
    public static function mysql(): PDO
    {
        $host = getenv('MYSQL_HOST') ?: '127.0.0.1';
        $port = getenv('MYSQL_PORT') ?: '3306';
        $db   = getenv('MYSQL_DATABASE') ?: 'rsr_tech_exam';
        $user = getenv('MYSQL_USER') ?: 'root';
        $pass = getenv('MYSQL_PASSWORD') ?: '';

        $dsn = "mysql:host={$host};port={$port};dbname={$db};charset=utf8mb4";
        $opts = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ];
        if (getenv('MYSQL_SSL') === 'true' && defined('PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT')) {
            $opts[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = false;
        }
        return new PDO($dsn, $user, $pass, $opts);
    }

    public static function pgsql(): PDO
    {
        $host = getenv('PG_HOST') ?: '127.0.0.1';
        $port = getenv('PG_PORT') ?: '55432';
        $db   = getenv('PG_DATABASE') ?: 'rsr_tech_analytics';
        $user = getenv('PG_USER') ?: 'postgres';
        $pass = getenv('PG_PASSWORD') ?: 'postgres';

        $dsn = "pgsql:host={$host};port={$port};dbname={$db}";
        return new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
    }
}

function verifyInternalBridgeAuth(): string
{
    $expectedToken = getenv('INTERNAL_SERVICE_TOKEN') ?: 'rsr_internal_bridge_token_2026';
    $hmacSecret = getenv('INTERNAL_HMAC_SECRET') ?: 'rsr_internal_hmac_secret_2026';

    $token = $_SERVER['HTTP_X_INTERNAL_SERVICE_TOKEN'] ?? '';
    $sig = $_SERVER['HTTP_X_INTERNAL_SIGNATURE'] ?? '';
    $rawBody = file_get_contents('php://input') ?: '';

    if (!hash_equals($expectedToken, $token)) {
        http_response_code(401);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'Unauthorized internal service token']);
        exit;
    }

    $expectedSig = hash_hmac('sha256', $rawBody, $hmacSecret);
    if (!hash_equals($expectedSig, $sig)) {
        http_response_code(401);
        header('Content-Type: application/json');
        echo json_encode(['error' => 'Invalid internal HMAC signature']);
        exit;
    }

    return $rawBody;
}

function jsonResponse(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
