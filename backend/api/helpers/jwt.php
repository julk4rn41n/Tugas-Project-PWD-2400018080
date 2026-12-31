<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/config/config.php';

/**
 * Implementasi JWT (JSON Web Token) HS256 tanpa library eksternal.
 * Memuat id_admin, username, role, iat (waktu penerbitan), dan exp (waktu kedaluwarsa).
 */
function base64url_encode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64url_decode(string $data): string
{
    $remainder = strlen($data) % 4;
    if ($remainder > 0) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    $decoded = base64_decode(strtr($data, '-_', '+/'), true);
    if ($decoded === false) {
        throw new RuntimeException('Token Base64URL tidak valid.');
    }
    return $decoded;
}

function jwt_create(array $claims, int $ttlSeconds = JWT_TTL_SECONDS): string
{
    $now = time();
    $header = ['alg' => 'HS256', 'typ' => 'JWT'];
    $payload = array_merge($claims, [
        'iat' => $now,
        'exp' => $now + $ttlSeconds,
    ]);

    $headerSeg = base64url_encode((string) json_encode($header, JSON_UNESCAPED_UNICODE));
    $payloadSeg = base64url_encode((string) json_encode($payload, JSON_UNESCAPED_UNICODE));
    $signingInput = $headerSeg . '.' . $payloadSeg;
    $signature = hash_hmac('sha256', $signingInput, get_jwt_secret(), true);

    return $signingInput . '.' . base64url_encode($signature);
}

function jwt_verify(string $token): array
{
    $parts = explode('.', trim($token));
    if (count($parts) !== 3) {
        throw new RuntimeException('Format JWT tidak valid.');
    }

    [$headerSeg, $payloadSeg, $sigSeg] = $parts;
    $header = json_decode(base64url_decode($headerSeg), true);
    $payload = json_decode(base64url_decode($payloadSeg), true);

    if (!is_array($header) || !is_array($payload) || ($header['alg'] ?? '') !== 'HS256') {
        throw new RuntimeException('Header atau payload JWT tidak valid.');
    }

    $signingInput = $headerSeg . '.' . $payloadSeg;
    $expectedSig = hash_hmac('sha256', $signingInput, get_jwt_secret(), true);
    $providedSig = base64url_decode($sigSeg);

    if (!hash_equals($expectedSig, $providedSig)) {
        throw new RuntimeException('Tanda tangan JWT tidak cocok.');
    }

    $exp = $payload['exp'] ?? null;
    if (!is_int($exp) && !is_numeric($exp)) {
        throw new RuntimeException('Token tidak memiliki masa berlaku (exp).');
    }

    if (time() >= (int) $exp) {
        throw new RuntimeException('Token JWT sudah kedaluwarsa. Silakan login kembali.');
    }

    if (empty($payload['id_admin'])) {
        throw new RuntimeException('Identitas admin pada token tidak ditemukan.');
    }

    return $payload;
}

function get_authorization_header(): string
{
    if (!empty($_SERVER['HTTP_AUTHORIZATION'])) {
        return (string) $_SERVER['HTTP_AUTHORIZATION'];
    }
    if (!empty($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        return (string) $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    }
    if (function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        foreach ($headers as $key => $value) {
            if (strtolower((string) $key) === 'authorization') {
                return (string) $value;
            }
        }
    }
    return '';
}

function require_jwt_auth(): array
{
    $authHeader = get_authorization_header();
    if (!preg_match('/^Bearer\s+(.+)$/i', trim($authHeader), $matches)) {
        json_error(401, 'Akses ditolak. Header Authorization: Bearer <token> wajib disertakan.');
    }

    try {
        $claims = jwt_verify($matches[1]);
        $pdo = get_db();
        $stmt = $pdo->prepare('SELECT id_admin, username, password FROM admin WHERE id_admin = ? LIMIT 1');
        $stmt->execute([(int) $claims['id_admin']]);
        $admin = $stmt->fetch();

        $tokenStamp = (string) ($claims['security_stamp'] ?? '');
        if (
            !$admin
            || $tokenStamp === ''
            || !hash_equals(hash('sha256', (string) $admin['password']), $tokenStamp)
        ) {
            json_error(401, 'Token tidak lagi berlaku. Silakan login kembali.');
        }

        if ((string) $admin['username'] !== (string) ($claims['username'] ?? '')) {
            json_error(401, 'Token tidak cocok dengan akun saat ini.');
        }

        if (($claims['role'] ?? null) !== 'admin') {
            json_error(401, 'Token admin tidak valid. Silakan login kembali.');
        }

        return $claims;
    } catch (Throwable $e) {
        if (is_int($e->getCode()) && $e->getCode() >= 400 && $e->getCode() < 600) {
            throw $e;
        }
        json_error(401, $e->getMessage());
    }
}

function require_role(array $allowedRoles, bool $allowVisitor = false): array
{
    $authHeader = trim(get_authorization_header());
    if ($authHeader === '') {
        if ($allowVisitor && in_array('visitor', $allowedRoles, true)) {
            return ['role' => 'visitor'];
        }
        json_error(401, 'Akses ditolak. Silakan login terlebih dahulu.');
    }

    $claims = require_jwt_auth();
    $role = (string) ($claims['role'] ?? '');
    if (!in_array($role, $allowedRoles, true)) {
        json_error(403, 'Akses ditolak. Role tidak memiliki izin untuk tindakan ini.');
    }

    return $claims;
}
