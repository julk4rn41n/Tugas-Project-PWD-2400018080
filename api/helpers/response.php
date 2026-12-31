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
    $targetDir = $isLogo ? UPLOAD_DIR_LOGOS : UPLOAD_DIR_PLAYERS;
    if (!is_dir($targetDir) && !mkdir($targetDir, 0775, true) && !is_dir($targetDir)) {
        throw new RuntimeException('Gagal membuat direktori upload.');
    }

    $fileName = ($isLogo ? 'logo_' : 'player_') . bin2hex(random_bytes(8)) . '.' . $extMap[$mime];
    $destPath = $targetDir . DIRECTORY_SEPARATOR . $fileName;
    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        throw new RuntimeException('Gagal menyimpan file gambar ke server.');
    }

    return ($isLogo ? 'uploads/logos/' : 'uploads/players/') . $fileName;
}
