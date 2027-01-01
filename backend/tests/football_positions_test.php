<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/api/helpers/response.php';

$supportedPositions = [
    'GK', 'CB', 'LB', 'RB', 'LWB', 'RWB',
    'CDM', 'CM', 'CAM', 'LM', 'RM',
    'LW', 'RW', 'CF', 'SS', 'ST',
    'DF', 'MF', 'FW',
];

foreach ($supportedPositions as $position) {
    if (!is_valid_football_position($position)) {
        throw new RuntimeException('Expected position to be supported: ' . $position);
    }
}

foreach (['', 'XYZ', 'cb', 'GK '] as $position) {
    if (is_valid_football_position($position)) {
        throw new RuntimeException('Expected position to be rejected: ' . $position);
    }
}

echo 'Football position validation passed.' . PHP_EOL;
