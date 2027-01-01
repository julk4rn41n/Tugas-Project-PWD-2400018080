<?php
declare(strict_types=1);

$root = dirname(__DIR__, 2);
$requiredFiles = [
    $root . DIRECTORY_SEPARATOR . '.htaccess',
    $root . DIRECTORY_SEPARATOR . 'backend' . DIRECTORY_SEPARATOR . 'composer.lock',
    $root . DIRECTORY_SEPARATOR . 'backend' . DIRECTORY_SEPARATOR . 'api' . DIRECTORY_SEPARATOR . 'index.php',
    $root . DIRECTORY_SEPARATOR . 'backend' . DIRECTORY_SEPARATOR . 'api' . DIRECTORY_SEPARATOR . 'helpers' . DIRECTORY_SEPARATOR . 'response.php',
];

foreach ($requiredFiles as $file) {
    if (!is_file($file)) {
        throw new RuntimeException('Required security file missing: ' . $file);
    }
}

$htaccess = file_get_contents($root . DIRECTORY_SEPARATOR . '.htaccess');
foreach ([
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Content-Security-Policy',
    'Strict-Transport-Security',
] as $header) {
    if (!is_string($htaccess) || !str_contains($htaccess, $header)) {
        throw new RuntimeException('Required security header missing: ' . $header);
    }
}

require_once dirname(__DIR__) . '/api/helpers/response.php';
$supportedPositions = [
    'GK', 'CB', 'LB', 'RB', 'LWB', 'RWB',
    'CDM', 'CM', 'CAM', 'LM', 'RM',
    'LW', 'RW', 'CF', 'SS', 'ST',
    'DF', 'MF', 'FW',
];
foreach ($supportedPositions as $position) {
    if (!is_valid_football_position($position)) {
        throw new RuntimeException('Position validation failed: ' . $position);
    }
}

$lock = json_decode((string) file_get_contents($root . DIRECTORY_SEPARATOR . 'backend' . DIRECTORY_SEPARATOR . 'composer.lock'), true);
if (!is_array($lock) || !isset($lock['content-hash'])) {
    throw new RuntimeException('Composer lockfile could not be read.');
}

echo 'Pre-launch local audit passed.' . PHP_EOL;
