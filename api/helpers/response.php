<?php
declare(strict_types=1);

function json_response(int $status, array $data): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_error(int $status, string $message): void
{
    json_response($status, ['error' => $message]);
}

function read_json_input(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        json_error(400, 'Body JSON tidak valid.');
    }
    return $decoded;
}

function handle_image_upload(array $file, string $type): string
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        throw new RuntimeException('Upload file gagal.');
    }

    $maxBytes = 3 * 1024 * 1024; // 3 MB
    if (($file['size'] ?? 0) > $maxBytes) {
        throw new RuntimeException('Ukuran file maksimal 3 MB.');
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);
    $extMap = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];
    if (!isset($extMap[$mime])) {
        throw new RuntimeException('Format gambar harus JPG, PNG, WEBP, atau GIF.');
    }

    $isLogo = $type === 'logo';
    $fileName = ($isLogo ? 'logo_' : 'player_') . bin2hex(random_bytes(8)) . '.' . $extMap[$mime];

    if (strtolower((string) (getenv('TA_STORAGE_DRIVER') ?: 'local')) === 's3') {
        return store_image_in_s3($file['tmp_name'], $fileName, $mime, $isLogo);
    }

    $targetDir = $isLogo ? UPLOAD_DIR_LOGOS : UPLOAD_DIR_PLAYERS;
    if (!is_dir($targetDir) && !mkdir($targetDir, 0775, true) && !is_dir($targetDir)) {
        throw new RuntimeException('Gagal membuat direktori upload.');
    }
    $destPath = $targetDir . DIRECTORY_SEPARATOR . $fileName;
    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        throw new RuntimeException('Gagal menyimpan file gambar ke server.');
    }

    return ($isLogo ? 'uploads/logos/' : 'uploads/players/') . $fileName;
}

function store_image_in_s3(string $sourcePath, string $fileName, string $mime, bool $isLogo): string
{
    $autoload = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'vendor' . DIRECTORY_SEPARATOR . 'autoload.php';
    if (!is_file($autoload)) {
        throw new RuntimeException('Dependensi object storage belum terpasang.');
    }
    require_once $autoload;

    $endpoint = trim((string) (getenv('TA_S3_ENDPOINT') ?: ''));
    $bucket = trim((string) (getenv('TA_S3_BUCKET') ?: ''));
    $region = trim((string) (getenv('TA_S3_REGION') ?: 'auto'));
    $publicUrl = rtrim(trim((string) (getenv('TA_S3_PUBLIC_URL') ?: '')), '/');
    $key = ($isLogo ? 'logos/' : 'players/') . $fileName;

    $client = new Aws\S3\S3Client([
        'version' => 'latest',
        'region' => $region,
        'endpoint' => $endpoint,
        'use_path_style_endpoint' => true,
        'credentials' => [
            'key' => (string) getenv('TA_S3_ACCESS_KEY_ID'),
            'secret' => (string) getenv('TA_S3_SECRET_ACCESS_KEY'),
        ],
    ]);
    $client->putObject([
        'Bucket' => $bucket,
        'Key' => $key,
        'SourceFile' => $sourcePath,
        'ContentType' => $mime,
        'CacheControl' => 'public, max-age=31536000, immutable',
    ]);

    return $publicUrl . '/' . $key;
}
