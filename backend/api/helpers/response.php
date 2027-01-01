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

function input_string(array $input, string $key, int $maxLength, bool $required = true): string
{
    $value = $input[$key] ?? null;
    if ($value === null && !$required) {
        return '';
    }
    if (!is_string($value)) {
        json_error(422, 'Field "' . $key . '" harus berupa teks.');
    }

    $value = trim($value);
    if (($required && $value === '') || strlen($value) > $maxLength) {
        json_error(422, 'Field "' . $key . '" wajib diisi dan maksimal ' . $maxLength . ' karakter.');
    }

    return $value;
}

function is_valid_football_position(string $position): bool
{
    return in_array($position, [
        'GK',
        'CB', 'LB', 'RB', 'LWB', 'RWB',
        'CDM', 'CM', 'CAM', 'LM', 'RM',
        'LW', 'RW', 'CF', 'SS', 'ST',
        'DF', 'MF', 'FW',
    ], true);
}

function input_integer(
    array $input,
    string $key,
    int $minimum,
    int $maximum = PHP_INT_MAX,
    ?int $default = null
): int {
    if (!array_key_exists($key, $input) && $default !== null) {
        return $default;
    }

    $value = filter_var($input[$key] ?? null, FILTER_VALIDATE_INT);
    if ($value === false || $value < $minimum || $value > $maximum) {
        json_error(422, 'Field "' . $key . '" harus berupa bilangan bulat antara ' . $minimum . ' dan ' . $maximum . '.');
    }

    return (int) $value;
}

function input_score(array $input, string $key): ?int
{
    $value = $input[$key] ?? null;
    if ($value === null || $value === '') {
        return null;
    }

    return input_integer([$key => $value], $key, 0);
}

function input_datetime(array $input, string $key): string
{
    $value = str_replace('T', ' ', input_string($input, $key, 19));
    if (strlen($value) === 16) {
        $value .= ':00';
    }

    $date = DateTime::createFromFormat('!Y-m-d H:i:s', $value);
    $errors = DateTime::getLastErrors();
    if (
        !$date
        || ($errors !== false && ($errors['warning_count'] > 0 || $errors['error_count'] > 0))
        || $date->format('Y-m-d H:i:s') !== $value
    ) {
        json_error(422, 'Field "' . $key . '" harus berupa tanggal dan waktu yang valid.');
    }

    return $value;
}

function require_resource_exists(PDO $pdo, string $resource, int $id): void
{
    $resources = [
        'klub' => ['klub', 'id_klub'],
        'pemain' => ['pemain', 'id_pemain'],
        'pertandingan' => ['pertandingan', 'id_pertandingan'],
        'klasemen' => ['klasemen', 'id_klasemen'],
        'statistik-pemain' => ['statistik_pemain', 'id_statistik'],
    ];

    if (!isset($resources[$resource])) {
        throw new LogicException('Resource tidak dikenal.');
    }

    [$table, $column] = $resources[$resource];
    $stmt = $pdo->prepare("SELECT 1 FROM {$table} WHERE {$column} = ? LIMIT 1");
    $stmt->execute([$id]);
    if ($stmt->fetchColumn() === false) {
        json_error(404, 'Data ' . $resource . ' tidak ditemukan.');
    }
}

function handle_image_upload(array $file, string $type): string
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        json_error(422, 'Upload file gagal.');
    }

    $maxBytes = 3 * 1024 * 1024; // 3 MB
    if (($file['size'] ?? 0) > $maxBytes) {
        json_error(422, 'Ukuran file maksimal 3 MB.');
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
        json_error(422, 'Format gambar harus JPG, PNG, WEBP, atau GIF.');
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
