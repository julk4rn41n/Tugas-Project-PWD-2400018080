<?php
declare(strict_types=1);

/**
 * Konfigurasi Server-Side Tournament Arena
 * Secret key JWT dan kredensial database TIDAK pernah dikirim ke frontend.
 */

define('DB_HOST', getenv('TA_DB_HOST') ?: '127.0.0.1');
define('DB_PORT', getenv('TA_DB_PORT') ?: '3306');
define('DB_NAME', getenv('TA_DB_NAME') ?: 'tournament_arena');
define('DB_USER', getenv('TA_DB_USER') ?: 'root');
define('DB_PASS', getenv('TA_DB_PASS') !== false ? (string) getenv('TA_DB_PASS') : '');
define('TA_ENV', strtolower((string) (getenv('TA_ENV') ?: 'development')));
define('TA_IS_PRODUCTION', TA_ENV === 'production');
define(
    'TA_AUTO_MIGRATE',
    filter_var(getenv('TA_AUTO_MIGRATE') !== false ? getenv('TA_AUTO_MIGRATE') : !TA_IS_PRODUCTION, FILTER_VALIDATE_BOOLEAN)
);

// Masa berlaku JWT dalam detik (default: 2 jam)
define('JWT_TTL_SECONDS', 7200);

// Lokasi penyimpanan file upload logo klub & foto pemain
define('UPLOAD_DIR_LOGOS', dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'logos');
define('UPLOAD_DIR_PLAYERS', dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'players');

function get_jwt_secret(): string
{
    $envSecret = getenv('TA_JWT_SECRET');
    if (is_string($envSecret) && strlen($envSecret) >= 64) {
        return $envSecret;
    }

    if (TA_IS_PRODUCTION) {
        throw new RuntimeException('TA_JWT_SECRET harus diatur minimal 64 karakter di production.');
    }

    $secretFile = __DIR__ . DIRECTORY_SEPARATOR . '.jwt_secret';
    if (is_file($secretFile)) {
        $saved = trim((string) file_get_contents($secretFile));
        if ($saved !== '') {
            return $saved;
        }
    }

    $generated = bin2hex(random_bytes(32));
    if (file_put_contents($secretFile, $generated, LOCK_EX) === false) {
        throw new RuntimeException('Tidak dapat menyimpan secret JWT lokal.');
    }
    return $generated;
}

if (TA_IS_PRODUCTION) {
    ini_set('display_errors', '0');
    ini_set('log_errors', '1');

    if (
        DB_USER === ''
        || DB_PASS === ''
        || DB_USER === 'root'
        || !getenv('TA_DB_USER')
        || !getenv('TA_DB_PASS')
    ) {
        throw new RuntimeException('Akun database production khusus dengan password wajib dikonfigurasi.');
    }

    if (filter_var(getenv('TA_AUTO_MIGRATE') ?: 'false', FILTER_VALIDATE_BOOLEAN)) {
        throw new RuntimeException('TA_AUTO_MIGRATE harus nonaktif di production.');
    }

    $jwtSecret = getenv('TA_JWT_SECRET');
    if (!is_string($jwtSecret) || strlen($jwtSecret) < 64) {
        throw new RuntimeException('TA_JWT_SECRET wajib diatur minimal 64 karakter di production.');
    }

    $resetEmailFrom = getenv('TA_RESET_EMAIL_FROM');
    if (!is_string($resetEmailFrom) || !filter_var($resetEmailFrom, FILTER_VALIDATE_EMAIL)) {
        throw new RuntimeException('TA_RESET_EMAIL_FROM wajib berupa alamat email valid di production.');
    }

    $mailerDsn = getenv('TA_MAILER_DSN');
    if (!is_string($mailerDsn) || trim($mailerDsn) === '') {
        throw new RuntimeException('TA_MAILER_DSN wajib dikonfigurasi untuk email reset password di production.');
    }

    $storageDriver = strtolower((string) (getenv('TA_STORAGE_DRIVER') ?: 'local'));
    if ($storageDriver === 's3') {
        foreach (['TA_S3_ENDPOINT', 'TA_S3_BUCKET', 'TA_S3_ACCESS_KEY_ID', 'TA_S3_SECRET_ACCESS_KEY', 'TA_S3_PUBLIC_URL'] as $name) {
            $value = getenv($name);
            if (!is_string($value) || trim($value) === '') {
                throw new RuntimeException($name . ' wajib dikonfigurasi untuk object storage.');
            }
        }
        foreach (['TA_S3_ENDPOINT', 'TA_S3_PUBLIC_URL'] as $name) {
            $url = parse_url((string) getenv($name));
            if (!is_array($url) || ($url['scheme'] ?? '') !== 'https' || empty($url['host'])) {
                throw new RuntimeException($name . ' harus berupa URL HTTPS yang valid.');
            }
        }
    } elseif ($storageDriver !== 'local') {
        throw new RuntimeException('TA_STORAGE_DRIVER hanya mendukung local atau s3.');
    }

    $dbCaPem = getenv('TA_DB_SSL_CA_PEM');
    $dbCaPath = getenv('TA_DB_SSL_CA');
    if (
        (!is_string($dbCaPem) || trim($dbCaPem) === '')
        && (!is_string($dbCaPath) || $dbCaPath === '' || !is_readable($dbCaPath))
    ) {
        throw new RuntimeException('Sertifikat CA TLS database wajib dikonfigurasi di production.');
    }

    $mailerScheme = strtolower((string) parse_url($mailerDsn, PHP_URL_SCHEME));
    if (!in_array($mailerScheme, ['smtp', 'smtps'], true)) {
        throw new RuntimeException('TA_MAILER_DSN harus menggunakan transport SMTP.');
    }
}
