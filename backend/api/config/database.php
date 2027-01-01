<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

/**
 * Koneksi PDO MySQL dan inisialisasi skema hanya di lingkungan non-production.
 */
function get_db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];
    $sslCaPath = get_db_ssl_ca_path();
    if ($sslCaPath !== null) {
        $options[PDO::MYSQL_ATTR_SSL_CA] = $sslCaPath;
        $options[PDO::MYSQL_ATTR_SSL_VERIFY_SERVER_CERT] = true;
    }

    $dbNameSafe = preg_replace('/[^a-zA-Z0-9_]/', '', DB_NAME);
    $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', DB_HOST, DB_PORT, $dbNameSafe);
    $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);

    if (TA_AUTO_MIGRATE) {
        ensure_schema($pdo);
    }

    $adminCount = (int) $pdo->query('SELECT COUNT(*) FROM admin')->fetchColumn();
    if ($adminCount === 0 && TA_IS_PRODUCTION) {
        create_bootstrap_admin($pdo);
    }

    return $pdo;
}

function get_db_ssl_ca_path(): ?string
{
    $caPem = getenv('TA_DB_SSL_CA_PEM');
    if (is_string($caPem) && trim($caPem) !== '') {
        if (strpos($caPem, '-----BEGIN CERTIFICATE-----') === false) {
            throw new RuntimeException('TA_DB_SSL_CA_PEM bukan sertifikat CA PEM yang valid.');
        }

        $caPath = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'ta-mysql-ca-' . hash('sha256', $caPem) . '.pem';
        if (!is_file($caPath) && file_put_contents($caPath, $caPem, LOCK_EX) === false) {
            throw new RuntimeException('Sertifikat CA database tidak dapat ditulis ke direktori sementara.');
        }
        if (!is_readable($caPath)) {
            throw new RuntimeException('Sertifikat CA database tidak dapat dibaca.');
        }
        return $caPath;
    }

    $caPath = getenv('TA_DB_SSL_CA');
    if (is_string($caPath) && $caPath !== '' && is_readable($caPath)) {
        return $caPath;
    }

    if (TA_IS_PRODUCTION) {
        throw new RuntimeException('Konfigurasikan sertifikat CA TLS database melalui TA_DB_SSL_CA_PEM atau TA_DB_SSL_CA.');
    }
    return null;
}

function create_bootstrap_admin(PDO $pdo): void
{
    $username = trim((string) (getenv('TA_ADMIN_USERNAME') ?: ''));
    $password = (string) (getenv('TA_ADMIN_PASSWORD') ?: '');
    $email = trim((string) (getenv('TA_ADMIN_EMAIL') ?: ''));

    if (
        $username === ''
        || strlen($username) > 50
        || strlen($password) < 12
        || !filter_var($email, FILTER_VALIDATE_EMAIL)
    ) {
        throw new RuntimeException('Admin belum dibuat. Atur username, password minimal 12 karakter, dan email admin yang valid.');
    }

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare('INSERT INTO admin (username, password, email) VALUES (?, ?, ?)');
    $stmt->execute([$username, $hash, $email]);
}

function ensure_schema(PDO $pdo): void
{
    $tables = [
        "CREATE TABLE IF NOT EXISTS admin (
            id_admin INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) NOT NULL UNIQUE,
            password VARCHAR(255) NOT NULL
        ) ENGINE=InnoDB",

        "CREATE TABLE IF NOT EXISTS auth_rate_limits (
            rate_key CHAR(64) PRIMARY KEY,
            attempts INT NOT NULL,
            window_started DATETIME NOT NULL,
            INDEX idx_auth_rate_window (window_started)
        ) ENGINE=InnoDB",

        "CREATE TABLE IF NOT EXISTS klub (
            id_klub INT AUTO_INCREMENT PRIMARY KEY,
            nama_klub VARCHAR(100) NOT NULL,
            negara VARCHAR(50) NOT NULL,
            logo VARCHAR(255) NOT NULL DEFAULT ''
        ) ENGINE=InnoDB",

        "CREATE TABLE IF NOT EXISTS pemain (
            id_pemain INT AUTO_INCREMENT PRIMARY KEY,
            id_klub INT NOT NULL,
            nama_pemain VARCHAR(100) NOT NULL,
            posisi VARCHAR(30) NOT NULL,
            nomor_punggung INT NOT NULL,
            foto VARCHAR(255) NOT NULL DEFAULT '',
            CONSTRAINT fk_pemain_klub
                FOREIGN KEY (id_klub) REFERENCES klub(id_klub)
                ON DELETE CASCADE ON UPDATE CASCADE
        ) ENGINE=InnoDB",

        "CREATE TABLE IF NOT EXISTS pertandingan (
            id_pertandingan INT AUTO_INCREMENT PRIMARY KEY,
            id_klub_home INT NOT NULL,
            id_klub_away INT NOT NULL,
            skor_home INT NULL DEFAULT NULL,
            skor_away INT NULL DEFAULT NULL,
            tanggal DATETIME NOT NULL,
            babak VARCHAR(50) NOT NULL,
            status_pertandingan VARCHAR(20) NOT NULL DEFAULT 'scheduled',
            skor_penalti_home INT NULL DEFAULT NULL,
            skor_penalti_away INT NULL DEFAULT NULL,
            CONSTRAINT fk_pertandingan_home
                FOREIGN KEY (id_klub_home) REFERENCES klub(id_klub)
                ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT fk_pertandingan_away
                FOREIGN KEY (id_klub_away) REFERENCES klub(id_klub)
                ON DELETE CASCADE ON UPDATE CASCADE
        ) ENGINE=InnoDB",

        "CREATE TABLE IF NOT EXISTS klasemen (
            id_klasemen INT AUTO_INCREMENT PRIMARY KEY,
            id_klub INT NOT NULL UNIQUE,
            main INT NOT NULL DEFAULT 0,
            menang INT NOT NULL DEFAULT 0,
            seri INT NOT NULL DEFAULT 0,
            kalah INT NOT NULL DEFAULT 0,
            poin INT NOT NULL DEFAULT 0,
            CONSTRAINT fk_klasemen_klub
                FOREIGN KEY (id_klub) REFERENCES klub(id_klub)
                ON DELETE CASCADE ON UPDATE CASCADE
        ) ENGINE=InnoDB",

        "CREATE TABLE IF NOT EXISTS statistik_pemain (
            id_statistik INT AUTO_INCREMENT PRIMARY KEY,
            id_pemain INT NOT NULL UNIQUE,
            jumlah_gol INT NOT NULL DEFAULT 0,
            jumlah_assist INT NOT NULL DEFAULT 0,
            CONSTRAINT fk_statistik_pemain
                FOREIGN KEY (id_pemain) REFERENCES pemain(id_pemain)
                ON DELETE CASCADE ON UPDATE CASCADE
        ) ENGINE=InnoDB",

        "CREATE TABLE IF NOT EXISTS pertandingan_tim (
            id_pertandingan INT NOT NULL,
            id_klub INT NOT NULL,
            formasi VARCHAR(20) NOT NULL DEFAULT '4-4-2',
            PRIMARY KEY (id_pertandingan, id_klub),
            CONSTRAINT fk_pertandingan_tim_match
                FOREIGN KEY (id_pertandingan) REFERENCES pertandingan(id_pertandingan)
                ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT fk_pertandingan_tim_club
                FOREIGN KEY (id_klub) REFERENCES klub(id_klub)
                ON DELETE CASCADE ON UPDATE CASCADE
        ) ENGINE=InnoDB",

        "CREATE TABLE IF NOT EXISTS pertandingan_susunan (
            id_susunan INT AUTO_INCREMENT PRIMARY KEY,
            id_pertandingan INT NOT NULL,
            id_klub INT NOT NULL,
            id_pemain INT NOT NULL,
            posisi_lapangan VARCHAR(30) NOT NULL,
            peran VARCHAR(20) NOT NULL,
            urutan SMALLINT UNSIGNED NOT NULL DEFAULT 0,
            UNIQUE KEY uq_pertandingan_susunan_player (id_pertandingan, id_klub, id_pemain),
            CONSTRAINT fk_pertandingan_susunan_team
                FOREIGN KEY (id_pertandingan, id_klub) REFERENCES pertandingan_tim(id_pertandingan, id_klub)
                ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT fk_pertandingan_susunan_player
                FOREIGN KEY (id_pemain) REFERENCES pemain(id_pemain)
                ON DELETE RESTRICT ON UPDATE CASCADE
        ) ENGINE=InnoDB",

        "CREATE TABLE IF NOT EXISTS pertandingan_event (
            id_event INT AUTO_INCREMENT PRIMARY KEY,
            id_pertandingan INT NOT NULL,
            id_klub INT NOT NULL,
            jenis_event VARCHAR(24) NOT NULL,
            menit SMALLINT UNSIGNED NOT NULL,
            id_pemain INT NOT NULL,
            id_pemain_kedua INT NULL,
            catatan VARCHAR(255) NOT NULL DEFAULT '',
            dibuat_pada DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_pertandingan_event_order (id_pertandingan, menit, id_event),
            CONSTRAINT fk_pertandingan_event_match
                FOREIGN KEY (id_pertandingan) REFERENCES pertandingan(id_pertandingan)
                ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT fk_pertandingan_event_club
                FOREIGN KEY (id_klub) REFERENCES klub(id_klub)
                ON DELETE CASCADE ON UPDATE CASCADE,
            CONSTRAINT fk_pertandingan_event_player
                FOREIGN KEY (id_pemain) REFERENCES pemain(id_pemain)
                ON DELETE RESTRICT ON UPDATE CASCADE,
            CONSTRAINT fk_pertandingan_event_second_player
                FOREIGN KEY (id_pemain_kedua) REFERENCES pemain(id_pemain)
                ON DELETE RESTRICT ON UPDATE CASCADE
        ) ENGINE=InnoDB",
    ];

    foreach ($tables as $sql) {
        $pdo->exec($sql);
    }

    $columns = [
        ['admin', 'email', "ALTER TABLE admin ADD COLUMN email VARCHAR(255) NULL"],
        ['admin', 'reset_token', "ALTER TABLE admin ADD COLUMN reset_token VARCHAR(64) NULL"],
        ['admin', 'reset_expires', "ALTER TABLE admin ADD COLUMN reset_expires DATETIME NULL"],
        ['pertandingan', 'status_pertandingan', "ALTER TABLE pertandingan ADD COLUMN status_pertandingan VARCHAR(20) NOT NULL DEFAULT 'scheduled'"],
        ['pertandingan', 'kickoff_at', "ALTER TABLE pertandingan ADD COLUMN kickoff_at DATETIME NULL"],
        ['pertandingan', 'skor_penalti_home', 'ALTER TABLE pertandingan ADD COLUMN skor_penalti_home INT NULL DEFAULT NULL'],
        ['pertandingan', 'skor_penalti_away', 'ALTER TABLE pertandingan ADD COLUMN skor_penalti_away INT NULL DEFAULT NULL'],
        ['statistik_pemain', 'jumlah_assist', 'ALTER TABLE statistik_pemain ADD COLUMN jumlah_assist INT NOT NULL DEFAULT 0'],
    ];
    $statusColumnAdded = false;
    foreach ($columns as [$table, $column, $alterSql]) {
        $exists = $pdo->prepare(
            'SELECT COUNT(*) FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
        );
        $exists->execute([$table, $column]);
        if ((int) $exists->fetchColumn() === 0) {
            $pdo->exec($alterSql);
            if ($table === 'pertandingan' && $column === 'status_pertandingan') {
                $statusColumnAdded = true;
            }
        }
    }

    if ($statusColumnAdded) {
        $pdo->exec(
            "UPDATE pertandingan
             SET status_pertandingan = 'finished'
             WHERE status_pertandingan = 'scheduled'
               AND skor_home IS NOT NULL
               AND skor_away IS NOT NULL"
        );
    }

    // Akun awal hanya dibuat dari environment, tanpa kredensial bawaan.
    $count = (int) $pdo->query('SELECT COUNT(*) FROM admin')->fetchColumn();
    if ($count === 0) {
        $bootstrapUsername = trim((string) (getenv('TA_ADMIN_USERNAME') ?: ''));
        $bootstrapPassword = (string) (getenv('TA_ADMIN_PASSWORD') ?: '');
        $bootstrapEmail = trim((string) (getenv('TA_ADMIN_EMAIL') ?: ''));

        if (
            $bootstrapUsername !== ''
            && strlen($bootstrapUsername) <= 50
            && strlen($bootstrapPassword) >= 12
            && filter_var($bootstrapEmail, FILTER_VALIDATE_EMAIL)
        ) {
            $hash = password_hash($bootstrapPassword, PASSWORD_BCRYPT);
            $stmt = $pdo->prepare('INSERT INTO admin (username, password, email) VALUES (?, ?, ?)');
            $stmt->execute([$bootstrapUsername, $hash, $bootstrapEmail]);
        } elseif (TA_IS_PRODUCTION) {
            throw new RuntimeException('Konfigurasi admin awal production tidak lengkap atau tidak valid.');
        }
    }
}
