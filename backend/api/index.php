<?php
declare(strict_types=1);
date_default_timezone_set('Asia/Jakarta');

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/helpers/response.php';
require_once __DIR__ . '/helpers/jwt.php';

header('Cache-Control: no-store');

$isHttps = (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off')
    || (getenv('TA_HTTPS_TERMINATED') === 'true');
if (TA_IS_PRODUCTION && !$isHttps) {
    json_error(400, 'HTTPS wajib digunakan.');
}
if ($isHttps) {
    header('Strict-Transport-Security: max-age=31536000');
}

$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
$allowedOrigins = array_values(array_filter(array_map(
    'trim',
    explode(',', (string) (getenv('TA_CORS_ORIGINS') ?: ''))
)));
if ($origin !== '') {
    $requestScheme = $isHttps ? 'https' : 'http';
    $requestHost = (string) ($_SERVER['HTTP_HOST'] ?? '');
    $isSameOrigin = $requestHost !== ''
        && hash_equals($requestScheme . '://' . $requestHost, $origin);
    if (!$isSameOrigin && !in_array($origin, $allowedOrigins, true)) {
        json_error(403, 'Origin tidak diizinkan.');
    }
    if (!$isSameOrigin) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    }
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

// Resolve route from PATH_INFO, ?route=, or REQUEST_URI
$route = '';
if (!empty($_GET['route'])) {
    $route = (string) $_GET['route'];
} elseif (!empty($_SERVER['PATH_INFO'])) {
    $route = (string) $_SERVER['PATH_INFO'];
} else {
    $uriPath = (string) parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $scriptName = (string) ($_SERVER['SCRIPT_NAME'] ?? '');
    if ($scriptName !== '' && strpos($uriPath, $scriptName) === 0) {
        $route = substr($uriPath, strlen($scriptName));
    } else {
        $baseDir = rtrim(dirname($scriptName), '/\\');
        if ($baseDir !== '' && strpos($uriPath, $baseDir) === 0) {
            $route = substr($uriPath, strlen($baseDir));
        } else {
            $route = $uriPath;
        }
    }
}

$segments = array_values(array_filter(explode('/', trim($route, '/'))));
$resource = $segments[0] ?? 'overview';
$id = isset($segments[1]) && is_numeric($segments[1]) ? (int) $segments[1] : null;
$subAction = $segments[1] ?? null;

try {
    $pdo = get_db();

    // =====================================================
    // 1. AUTENTIKASI ADMIN (JWT)
    // =====================================================
    if ($resource === 'auth') {
        if ($subAction === 'login' && $method === 'POST') {
            enforce_rate_limit($pdo, 'login', 10, 900);
            $body = read_json_input();
            $username = trim((string) ($body['username'] ?? ''));
            $password = (string) ($body['password'] ?? '');

            if ($username === '' || $password === '') {
                json_error(422, 'Username dan password wajib diisi.');
            }

            $accountKey = hash_hmac('sha256', strtolower($username), get_jwt_secret());
            enforce_rate_limit($pdo, 'login-account', 10, 900, $accountKey);

            $stmt = $pdo->prepare('SELECT id_admin, username, password FROM admin WHERE username = ? LIMIT 1');
            $stmt->execute([$username]);
            $admin = $stmt->fetch();

            if (!$admin || !password_verify($password, $admin['password'])) {
                json_error(401, 'Username atau password salah.');
            }

            $token = jwt_create([
                'id_admin' => (int) $admin['id_admin'],
                'username' => $admin['username'],
                'role' => 'admin',
                'security_stamp' => hash('sha256', (string) $admin['password']),
            ]);

            json_response(200, [
                'token' => $token,
                'expires_in' => JWT_TTL_SECONDS,
                'admin' => [
                    'id_admin' => (int) $admin['id_admin'],
                    'username' => $admin['username'],
                    'role' => 'admin',
                ],
            ]);
        }

        if ($subAction === 'me' && $method === 'GET') {
            $claims = require_jwt_auth();
            json_response(200, [
                'authenticated' => true,
                'admin' => [
                    'id_admin' => (int) $claims['id_admin'],
                    'username' => (string) ($claims['username'] ?? ''),
                    'role' => (string) ($claims['role'] ?? ''),
                    'exp' => (int) ($claims['exp'] ?? 0),
                ],
            ]);
        }

        // --- MINTA RESET PASSWORD (POST /api/auth/forgot-password) ---
        if ($subAction === 'forgot-password' && $method === 'POST') {
            enforce_rate_limit($pdo, 'forgot-password', 3, 3600);
            $body = read_json_input();
            $email = trim((string) ($body['email'] ?? ''));

            if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                json_error(422, 'Alamat email wajib diisi dengan format yang valid.');
            }

            $stmt = $pdo->prepare('SELECT id_admin, username FROM admin WHERE email = ? LIMIT 1');
            $stmt->execute([$email]);
            $admin = $stmt->fetch();

            if ($admin) {
                $token = bin2hex(random_bytes(32));
                $tokenHash = hash('sha256', $token);
                $expires = date('Y-m-d H:i:s', strtotime('+1 hour'));

                $upd = $pdo->prepare('UPDATE admin SET reset_token = ?, reset_expires = ? WHERE id_admin = ?');
                $upd->execute([$tokenHash, $expires, $admin['id_admin']]);

                $from = trim((string) (getenv('TA_RESET_EMAIL_FROM') ?: ''));
                if ($from !== '' && filter_var($from, FILTER_VALIDATE_EMAIL) && filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    try {
                        send_reset_email($email, $from, $token);
                    } catch (Throwable $e) {
                        $clear = $pdo->prepare('UPDATE admin SET reset_token = NULL, reset_expires = NULL WHERE id_admin = ?');
                        $clear->execute([$admin['id_admin']]);
                        error_log('Tournament Arena: reset password email delivery failed.');
                    }
                } else {
                    error_log('Tournament Arena: reset email sender is not configured with a valid address.');
                }
            }

            json_response(200, [
                'ok' => true,
                'message' => 'Jika email terdaftar, instruksi reset akan dikirim.',
            ]);
        }

        // --- SIMPAN PASSWORD BARU (POST /api/auth/reset-password) ---
        if ($subAction === 'reset-password' && $method === 'POST') {
            enforce_rate_limit($pdo, 'reset-password', 5, 900);
            $body = read_json_input();
            $token = trim((string) ($body['token'] ?? ''));
            $newPassword = (string) ($body['password'] ?? '');

            if ($token === '' || strlen($newPassword) < 12) {
                json_error(422, 'Token wajib diisi dan password baru minimal 12 karakter.');
            }

            $now = date('Y-m-d H:i:s');
            $tokenHash = hash('sha256', $token);
            $stmt = $pdo->prepare('SELECT id_admin FROM admin WHERE reset_token = ? AND reset_expires > ? LIMIT 1');
            $stmt->execute([$tokenHash, $now]);
            $admin = $stmt->fetch();

            if (!$admin) {
                json_error(400, 'Token tidak valid atau sudah kedaluwarsa.');
            }

            $hashed = password_hash($newPassword, PASSWORD_DEFAULT);
            $upd = $pdo->prepare('UPDATE admin SET password = ?, reset_token = NULL, reset_expires = NULL WHERE id_admin = ?');
            $upd->execute([$hashed, $admin['id_admin']]);

            json_response(200, [
                'ok' => true,
                'message' => 'Password berhasil diperbarui. Silakan login kembali.',
            ]);
        }

        json_error(404, 'Endpoint autentikasi tidak ditemukan.');
    }

    // =====================================================
    // 2. ENDPOINT PUBLIK (GET) — HALAMAN PENGUNJUNG
    // =====================================================
    if ($method === 'GET') {
        require_role(['visitor', 'admin'], true);

        if ($resource === 'overview') {
            json_response(200, fetch_full_overview($pdo));
        }

        if ($resource === 'klub') {
            if ($id !== null) {
                $stmt = $pdo->prepare('SELECT * FROM klub WHERE id_klub = ?');
                $stmt->execute([$id]);
                $row = $stmt->fetch();
                if (!$row) {
                    json_error(404, 'Klub tidak ditemukan.');
                }
                json_response(200, ['data' => $row]);
            }
            $rows = $pdo->query('SELECT * FROM klub ORDER BY nama_klub ASC')->fetchAll();
            json_response(200, ['data' => $rows]);
        }

        if ($resource === 'pemain') {
            $sql = '
                SELECT p.*, k.nama_klub, k.negara AS negara_klub, k.logo AS logo_klub,
                       COALESCE(sp.id_statistik, 0) AS id_statistik,
                       COALESCE(sp.jumlah_gol, 0) AS jumlah_gol
                FROM pemain p
                INNER JOIN klub k ON k.id_klub = p.id_klub
                LEFT JOIN statistik_pemain sp ON sp.id_pemain = p.id_pemain
                ORDER BY p.nama_pemain ASC
            ';
            $rows = $pdo->query($sql)->fetchAll();
            json_response(200, ['data' => $rows]);
        }

        if ($resource === 'pertandingan') {
            $sql = '
                SELECT pt.*,
                       kh.nama_klub AS nama_home, kh.logo AS logo_home,
                       ka.nama_klub AS nama_away, ka.logo AS logo_away
                FROM pertandingan pt
                INNER JOIN klub kh ON kh.id_klub = pt.id_klub_home
                INNER JOIN klub ka ON ka.id_klub = pt.id_klub_away
                ORDER BY pt.tanggal ASC, pt.id_pertandingan ASC
            ';
            $rows = $pdo->query($sql)->fetchAll();
            json_response(200, ['data' => $rows]);
        }

        if ($resource === 'klasemen') {
            $sql = '
                SELECT kl.*, k.nama_klub, k.negara, k.logo
                FROM klasemen kl
                INNER JOIN klub k ON k.id_klub = kl.id_klub
                ORDER BY kl.poin DESC, kl.menang DESC, kl.main ASC, k.nama_klub ASC
            ';
            $rows = $pdo->query($sql)->fetchAll();
            json_response(200, ['data' => $rows]);
        }

        if ($resource === 'top-skor' || $resource === 'statistik-pemain') {
            $sql = '
                SELECT sp.id_statistik, sp.id_pemain, sp.jumlah_gol,
                       p.nama_pemain, p.posisi, p.nomor_punggung, p.foto, p.id_klub,
                       k.nama_klub, k.logo AS logo_klub
                FROM statistik_pemain sp
                INNER JOIN pemain p ON p.id_pemain = sp.id_pemain
                INNER JOIN klub k ON k.id_klub = p.id_klub
                ORDER BY sp.jumlah_gol DESC, p.nama_pemain ASC
            ';
            $rows = $pdo->query($sql)->fetchAll();
            json_response(200, ['data' => $rows]);
        }

        json_error(404, 'Endpoint tidak ditemukan.');
    }

    // =====================================================
    // 3. ENDPOINT ADMIN (WAJIB VALIDASI JWT: POST / PUT / DELETE)
    // =====================================================
    require_role(['admin']);

    // Upload gambar logo klub atau foto pemain
    if ($resource === 'upload' && $method === 'POST') {
        $type = ($_POST['type'] ?? 'logo') === 'player' ? 'player' : 'logo';
        if (empty($_FILES['file'])) {
            json_error(422, 'File gambar tidak ditemukan pada field "file".');
        }
        $relativePath = handle_image_upload($_FILES['file'], $type);
        json_response(201, ['ok' => true, 'path' => $relativePath]);
    }

    $body = read_json_input();

    // --- CRUD KLUB ---
    if ($resource === 'klub') {
        if ($method === 'POST') {
            $nama = input_string($body, 'nama_klub', 100);
            $negara = input_string($body, 'negara', 50);
            $logo = input_string($body, 'logo', 255, false);
            ensure_unique_club_name($pdo, $nama, $negara);
            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare('INSERT INTO klub (nama_klub, negara, logo) VALUES (?, ?, ?)');
                $stmt->execute([$nama, $negara, $logo]);
                $newId = (int) $pdo->lastInsertId();

                $stKlas = $pdo->prepare('INSERT INTO klasemen (id_klub, main, menang, seri, kalah, poin) VALUES (?, 0, 0, 0, 0, 0)');
                $stKlas->execute([$newId]);
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }

            json_response(201, ['ok' => true, 'id_klub' => $newId, 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'PUT' && $id !== null) {
            require_resource_exists($pdo, 'klub', $id);
            $nama = input_string($body, 'nama_klub', 100);
            $negara = input_string($body, 'negara', 50);
            $logo = input_string($body, 'logo', 255, false);
            ensure_unique_club_name($pdo, $nama, $negara, $id);
            $stmt = $pdo->prepare('UPDATE klub SET nama_klub = ?, negara = ?, logo = ? WHERE id_klub = ?');
            $stmt->execute([$nama, $negara, $logo, $id]);
            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'DELETE' && $id !== null) {
            require_resource_exists($pdo, 'klub', $id);
            $stmt = $pdo->prepare('DELETE FROM klub WHERE id_klub = ?');
            $stmt->execute([$id]);
            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }
    }

    // --- CRUD PEMAIN ---
    if ($resource === 'pemain') {
        if ($method === 'POST') {
            $idKlub = input_integer($body, 'id_klub', 1);
            $nama = input_string($body, 'nama_pemain', 100);
            $posisi = strtoupper(input_string($body, 'posisi', 30));
            $nomor = input_integer($body, 'nomor_punggung', 1, 99);
            $foto = input_string($body, 'foto', 255, false);
            $golAwal = input_integer($body, 'jumlah_gol', 0, 100000, 0);
            if (!in_array($posisi, ['GK', 'DF', 'MF', 'FW'], true)) {
                json_error(422, 'Posisi pemain harus GK, DF, MF, atau FW.');
            }
            require_resource_exists($pdo, 'klub', $idKlub);

            $pdo->beginTransaction();
            try {
                $stmt = $pdo->prepare('INSERT INTO pemain (id_klub, nama_pemain, posisi, nomor_punggung, foto) VALUES (?, ?, ?, ?, ?)');
                $stmt->execute([$idKlub, $nama, $posisi, $nomor, $foto]);
                $newId = (int) $pdo->lastInsertId();

                $stStat = $pdo->prepare('INSERT INTO statistik_pemain (id_pemain, jumlah_gol) VALUES (?, ?)');
                $stStat->execute([$newId, $golAwal]);
                $pdo->commit();
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                throw $e;
            }

            json_response(201, ['ok' => true, 'id_pemain' => $newId, 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'PUT' && $id !== null) {
            require_resource_exists($pdo, 'pemain', $id);
            $idKlub = input_integer($body, 'id_klub', 1);
            $nama = input_string($body, 'nama_pemain', 100);
            $posisi = strtoupper(input_string($body, 'posisi', 30));
            $nomor = input_integer($body, 'nomor_punggung', 1, 99);
            $foto = input_string($body, 'foto', 255, false);
            if (!in_array($posisi, ['GK', 'DF', 'MF', 'FW'], true)) {
                json_error(422, 'Posisi pemain harus GK, DF, MF, atau FW.');
            }
            require_resource_exists($pdo, 'klub', $idKlub);

            $stmt = $pdo->prepare('UPDATE pemain SET id_klub = ?, nama_pemain = ?, posisi = ?, nomor_punggung = ?, foto = ? WHERE id_pemain = ?');
            $stmt->execute([$idKlub, $nama, $posisi, $nomor, $foto, $id]);

            if (array_key_exists('jumlah_gol', $body)) {
                $gol = input_integer($body, 'jumlah_gol', 0, 100000);
                $stStat = $pdo->prepare('UPDATE statistik_pemain SET jumlah_gol = ? WHERE id_pemain = ?');
                $stStat->execute([$gol, $id]);
            }

            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'DELETE' && $id !== null) {
            require_resource_exists($pdo, 'pemain', $id);
            $stmt = $pdo->prepare('DELETE FROM pemain WHERE id_pemain = ?');
            $stmt->execute([$id]);
            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }
    }

    // --- CRUD PERTANDINGAN (JADWAL & HASIL + BAGAN GUGUR) ---
    if ($resource === 'pertandingan') {
        if ($method === 'POST') {
            $homeId = input_integer($body, 'id_klub_home', 1);
            $awayId = input_integer($body, 'id_klub_away', 1);
            $skorHome = input_score($body, 'skor_home');
            $skorAway = input_score($body, 'skor_away');
            $status = array_key_exists('status_pertandingan', $body)
                ? strtolower(input_string($body, 'status_pertandingan', 20))
                : (($skorHome !== null && $skorAway !== null) ? 'finished' : 'scheduled');
            $skorPenaltiHome = input_score($body, 'skor_penalti_home');
            $skorPenaltiAway = input_score($body, 'skor_penalti_away');
            $tanggal = input_datetime($body, 'tanggal');
            $babak = input_string($body, 'babak', 50);

            if ($homeId === $awayId) {
                json_error(422, 'Klub kandang dan tandang harus berbeda.');
            }
            validate_match_state($status, $skorHome, $skorAway, $skorPenaltiHome, $skorPenaltiAway);
            require_resource_exists($pdo, 'klub', $homeId);
            require_resource_exists($pdo, 'klub', $awayId);

            $stmt = $pdo->prepare('INSERT INTO pertandingan (id_klub_home, id_klub_away, skor_home, skor_away, tanggal, babak, status_pertandingan, skor_penalti_home, skor_penalti_away) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
            $stmt->execute([$homeId, $awayId, $skorHome, $skorAway, $tanggal, $babak, $status, $skorPenaltiHome, $skorPenaltiAway]);
            json_response(201, ['ok' => true, 'id_pertandingan' => (int) $pdo->lastInsertId(), 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'PUT' && $id !== null) {
            require_resource_exists($pdo, 'pertandingan', $id);
            $homeId = input_integer($body, 'id_klub_home', 1);
            $awayId = input_integer($body, 'id_klub_away', 1);
            $skorHome = input_score($body, 'skor_home');
            $skorAway = input_score($body, 'skor_away');
            $status = array_key_exists('status_pertandingan', $body)
                ? strtolower(input_string($body, 'status_pertandingan', 20))
                : (($skorHome !== null && $skorAway !== null) ? 'finished' : 'scheduled');
            $skorPenaltiHome = input_score($body, 'skor_penalti_home');
            $skorPenaltiAway = input_score($body, 'skor_penalti_away');
            $tanggal = input_datetime($body, 'tanggal');
            $babak = input_string($body, 'babak', 50);

            if ($homeId === $awayId) {
                json_error(422, 'Klub kandang dan tandang harus berbeda.');
            }
            validate_match_state($status, $skorHome, $skorAway, $skorPenaltiHome, $skorPenaltiAway);
            require_resource_exists($pdo, 'klub', $homeId);
            require_resource_exists($pdo, 'klub', $awayId);

            $stmt = $pdo->prepare('UPDATE pertandingan SET id_klub_home = ?, id_klub_away = ?, skor_home = ?, skor_away = ?, tanggal = ?, babak = ?, status_pertandingan = ?, skor_penalti_home = ?, skor_penalti_away = ? WHERE id_pertandingan = ?');
            $stmt->execute([$homeId, $awayId, $skorHome, $skorAway, $tanggal, $babak, $status, $skorPenaltiHome, $skorPenaltiAway, $id]);
            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'DELETE' && $id !== null) {
            require_resource_exists($pdo, 'pertandingan', $id);
            $stmt = $pdo->prepare('DELETE FROM pertandingan WHERE id_pertandingan = ?');
            $stmt->execute([$id]);
            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }
    }

    // --- CRUD KLASEMEN ---
    if ($resource === 'klasemen') {
        if ($subAction === 'recalculate' && $method === 'POST') {
            recalculate_standings_from_matches($pdo);
            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'POST') {
            $idKlub = input_integer($body, 'id_klub', 1);
            $main = input_integer($body, 'main', 0, PHP_INT_MAX, 0);
            $menang = input_integer($body, 'menang', 0, PHP_INT_MAX, 0);
            $seri = input_integer($body, 'seri', 0, PHP_INT_MAX, 0);
            $kalah = input_integer($body, 'kalah', 0, PHP_INT_MAX, 0);
            $poin = array_key_exists('poin', $body)
                ? input_integer($body, 'poin', 0)
                : ($menang * 3 + $seri);
            require_resource_exists($pdo, 'klub', $idKlub);

            $stmt = $pdo->prepare('
                INSERT INTO klasemen (id_klub, main, menang, seri, kalah, poin)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE main = VALUES(main), menang = VALUES(menang), seri = VALUES(seri), kalah = VALUES(kalah), poin = VALUES(poin)
            ');
            $stmt->execute([$idKlub, $main, $menang, $seri, $kalah, $poin]);
            json_response(201, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'PUT' && $id !== null) {
            require_resource_exists($pdo, 'klasemen', $id);
            $idKlub = input_integer($body, 'id_klub', 1);
            $main = input_integer($body, 'main', 0);
            $menang = input_integer($body, 'menang', 0);
            $seri = input_integer($body, 'seri', 0);
            $kalah = input_integer($body, 'kalah', 0);
            $poin = input_integer($body, 'poin', 0);
            require_resource_exists($pdo, 'klub', $idKlub);

            $stmt = $pdo->prepare('UPDATE klasemen SET id_klub = ?, main = ?, menang = ?, seri = ?, kalah = ?, poin = ? WHERE id_klasemen = ?');
            $stmt->execute([$idKlub, $main, $menang, $seri, $kalah, $poin, $id]);
            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'DELETE' && $id !== null) {
            require_resource_exists($pdo, 'klasemen', $id);
            $stmt = $pdo->prepare('DELETE FROM klasemen WHERE id_klasemen = ?');
            $stmt->execute([$id]);
            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }
    }

    // --- CRUD STATISTIK GOL PEMAIN ---
    if ($resource === 'statistik-pemain') {
        if ($method === 'POST') {
            $idPemain = input_integer($body, 'id_pemain', 1);
            $gol = input_integer($body, 'jumlah_gol', 0, 100000, 0);
            require_resource_exists($pdo, 'pemain', $idPemain);
            $stmt = $pdo->prepare('
                INSERT INTO statistik_pemain (id_pemain, jumlah_gol)
                VALUES (?, ?)
                ON DUPLICATE KEY UPDATE jumlah_gol = VALUES(jumlah_gol)
            ');
            $stmt->execute([$idPemain, $gol]);
            json_response(201, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'PUT' && $id !== null) {
            require_resource_exists($pdo, 'statistik-pemain', $id);
            $gol = input_integer($body, 'jumlah_gol', 0, 100000);
            $stmt = $pdo->prepare('UPDATE statistik_pemain SET jumlah_gol = ? WHERE id_statistik = ?');
            $stmt->execute([$gol, $id]);
            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }

        if ($method === 'DELETE' && $id !== null) {
            require_resource_exists($pdo, 'statistik-pemain', $id);
            $stmt = $pdo->prepare('DELETE FROM statistik_pemain WHERE id_statistik = ?');
            $stmt->execute([$id]);
            json_response(200, ['ok' => true, 'overview' => fetch_full_overview($pdo)]);
        }
    }

    json_error(404, 'Endpoint atau metode HTTP tidak valid.');
} catch (PDOException $e) {
    error_log('Tournament Arena database error: ' . $e->getMessage());
    if (($e->errorInfo[0] ?? (string) $e->getCode()) === '23000') {
        json_error(409, 'Permintaan bertentangan dengan data yang sudah ada atau relasi database.');
    }
    json_error(500, 'Terjadi kesalahan internal. Silakan coba lagi nanti.');
} catch (Throwable $e) {
    error_log('Tournament Arena request error: ' . $e->getMessage());
    json_error(500, 'Terjadi kesalahan internal. Silakan coba lagi nanti.');
}

function fetch_full_overview(PDO $pdo): array
{
    $klub = $pdo->query('SELECT * FROM klub ORDER BY nama_klub ASC')->fetchAll();

    $pemain = $pdo->query('
        SELECT p.*, k.nama_klub, k.negara AS negara_klub, k.logo AS logo_klub,
               COALESCE(sp.id_statistik, 0) AS id_statistik,
               COALESCE(sp.jumlah_gol, 0) AS jumlah_gol
        FROM pemain p
        INNER JOIN klub k ON k.id_klub = p.id_klub
        LEFT JOIN statistik_pemain sp ON sp.id_pemain = p.id_pemain
        ORDER BY p.nama_pemain ASC
    ')->fetchAll();

    $pertandingan = $pdo->query('
        SELECT pt.*,
               kh.nama_klub AS nama_home, kh.logo AS logo_home,
               ka.nama_klub AS nama_away, ka.logo AS logo_away
        FROM pertandingan pt
        INNER JOIN klub kh ON kh.id_klub = pt.id_klub_home
        INNER JOIN klub ka ON ka.id_klub = pt.id_klub_away
        ORDER BY pt.tanggal ASC, pt.id_pertandingan ASC
    ')->fetchAll();

    $klasemen = $pdo->query('
        SELECT kl.*, k.nama_klub, k.negara, k.logo
        FROM klasemen kl
        INNER JOIN klub k ON k.id_klub = kl.id_klub
        ORDER BY kl.poin DESC, kl.menang DESC, kl.main ASC, k.nama_klub ASC
    ')->fetchAll();

    $topSkor = $pdo->query('
        SELECT sp.id_statistik, sp.id_pemain, sp.jumlah_gol,
               p.nama_pemain, p.posisi, p.nomor_punggung, p.foto, p.id_klub,
               k.nama_klub, k.logo AS logo_klub
        FROM statistik_pemain sp
        INNER JOIN pemain p ON p.id_pemain = sp.id_pemain
        INNER JOIN klub k ON k.id_klub = p.id_klub
        ORDER BY sp.jumlah_gol DESC, p.nama_pemain ASC
    ')->fetchAll();

    $totalGol = 0;
    foreach ($topSkor as $row) {
        $totalGol += (int) $row['jumlah_gol'];
    }

    return [
        'summary' => [
            'total_klub' => count($klub),
            'total_pemain' => count($pemain),
            'total_pertandingan' => count($pertandingan),
            'total_gol' => $totalGol,
        ],
        'klub' => $klub,
        'pemain' => $pemain,
        'pertandingan' => $pertandingan,
        'klasemen' => $klasemen,
        'top_skor' => $topSkor,
    ];
}

function recalculate_standings_from_matches(PDO $pdo): void
{
    $clubs = $pdo->query('SELECT id_klub FROM klub')->fetchAll(PDO::FETCH_COLUMN);
    $stats = [];
    foreach ($clubs as $cid) {
        $stats[(int) $cid] = ['main' => 0, 'menang' => 0, 'seri' => 0, 'kalah' => 0, 'poin' => 0];
    }

    $matches = $pdo->query("SELECT id_klub_home, id_klub_away, skor_home, skor_away FROM pertandingan WHERE status_pertandingan = 'finished' AND skor_home IS NOT NULL AND skor_away IS NOT NULL")->fetchAll();
    foreach ($matches as $m) {
        $h = (int) $m['id_klub_home'];
        $a = (int) $m['id_klub_away'];
        $sh = (int) $m['skor_home'];
        $sa = (int) $m['skor_away'];

        if (!isset($stats[$h]) || !isset($stats[$a])) {
            continue;
        }
        $stats[$h]['main']++;
        $stats[$a]['main']++;
        if ($sh > $sa) {
            $stats[$h]['menang']++;
            $stats[$h]['poin'] += 3;
            $stats[$a]['kalah']++;
        } elseif ($sh < $sa) {
            $stats[$a]['menang']++;
            $stats[$a]['poin'] += 3;
            $stats[$h]['kalah']++;
        } else {
            $stats[$h]['seri']++;
            $stats[$a]['seri']++;
            $stats[$h]['poin'] += 1;
            $stats[$a]['poin'] += 1;
        }
    }

    $stmt = $pdo->prepare('
        INSERT INTO klasemen (id_klub, main, menang, seri, kalah, poin)
        VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE main = VALUES(main), menang = VALUES(menang), seri = VALUES(seri), kalah = VALUES(kalah), poin = VALUES(poin)
    ');
    foreach ($stats as $cid => $s) {
        $stmt->execute([$cid, $s['main'], $s['menang'], $s['seri'], $s['kalah'], $s['poin']]);
    }
}

function validate_match_state(
    string $status,
    ?int $scoreHome,
    ?int $scoreAway,
    ?int $penaltyHome,
    ?int $penaltyAway
): void {
    if (!in_array($status, ['scheduled', 'live', 'finished'], true)) {
        json_error(422, 'Status pertandingan harus scheduled, live, atau finished.');
    }
    if (($scoreHome === null) !== ($scoreAway === null)) {
        json_error(422, 'Kedua skor pertandingan harus diisi bersama atau dikosongkan bersama.');
    }
    if (($penaltyHome === null) !== ($penaltyAway === null)) {
        json_error(422, 'Kedua skor adu penalti harus diisi bersama atau dikosongkan bersama.');
    }
    if ($status === 'scheduled' && ($scoreHome !== null || $penaltyHome !== null)) {
        json_error(422, 'Pertandingan terjadwal tidak boleh memiliki skor.');
    }
    if ($status !== 'scheduled' && $scoreHome === null) {
        json_error(422, 'Pertandingan berlangsung atau selesai harus memiliki kedua skor.');
    }
    if ($penaltyHome !== null && $scoreHome !== $scoreAway) {
        json_error(422, 'Skor adu penalti hanya dapat diisi jika skor pertandingan imbang.');
    }
    if ($status === 'finished' && $penaltyHome !== null && $penaltyHome === $penaltyAway) {
        json_error(422, 'Pertandingan selesai melalui adu penalti harus memiliki pemenang.');
    }
}

function ensure_unique_club_name(PDO $pdo, string $name, string $country, ?int $exceptId = null): void
{
    if ($exceptId !== null) {
        $current = $pdo->prepare('SELECT nama_klub, negara FROM klub WHERE id_klub = ? LIMIT 1');
        $current->execute([$exceptId]);
        $row = $current->fetch();
        if ($row && (string) $row['nama_klub'] === $name && (string) $row['negara'] === $country) {
            return;
        }
    }

    $sql = 'SELECT 1 FROM klub WHERE nama_klub = ? AND negara = ?';
    $params = [$name, $country];
    if ($exceptId !== null) {
        $sql .= ' AND id_klub <> ?';
        $params[] = $exceptId;
    }
    $sql .= ' LIMIT 1';

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    if ($stmt->fetchColumn() !== false) {
        json_error(409, 'Klub dengan nama dan negara tersebut sudah terdaftar.');
    }
}

function rate_limit_key(string $action, ?string $subject = null): string
{
    $identity = $subject ?? (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    return hash('sha256', $action . '|' . $identity);
}

function enforce_rate_limit(PDO $pdo, string $action, int $maxAttempts, int $windowSeconds, ?string $subject = null): void
{
    $key = rate_limit_key($action, $subject);
    $nowSql = date('Y-m-d H:i:s');
    $cutoffSql = date('Y-m-d H:i:s', time() - $windowSeconds);
    $prune = $pdo->prepare('DELETE FROM auth_rate_limits WHERE window_started < ?');
    $prune->execute([date('Y-m-d H:i:s', time() - 86400)]);
    $stmt = $pdo->prepare(
        'INSERT INTO auth_rate_limits (rate_key, attempts, window_started)
         VALUES (?, 1, ?)
         ON DUPLICATE KEY UPDATE
             attempts = IF(window_started <= ?, 1, attempts + 1),
             window_started = IF(window_started <= ?, VALUES(window_started), window_started)'
    );
    $stmt->execute([$key, $nowSql, $cutoffSql, $cutoffSql]);

    $stmt = $pdo->prepare('SELECT attempts FROM auth_rate_limits WHERE rate_key = ?');
    $stmt->execute([$key]);
    if ((int) $stmt->fetchColumn() > $maxAttempts) {
        header('Retry-After: ' . $windowSeconds);
        json_error(429, 'Terlalu banyak percobaan. Silakan coba lagi nanti.');
    }
}

function send_reset_email(string $to, string $from, string $token): void
{
    $message = "Gunakan token berikut untuk reset password (berlaku 1 jam):\n\n{$token}\n";
    if (!TA_IS_PRODUCTION) {
        if (!mail($to, 'Reset password Tournament Arena', $message, 'From: ' . $from)) {
            throw new RuntimeException('Pengiriman email reset gagal.');
        }
        return;
    }

    $autoload = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'vendor' . DIRECTORY_SEPARATOR . 'autoload.php';
    if (!is_file($autoload)) {
        throw new RuntimeException('Dependensi email belum terpasang.');
    }
    require_once $autoload;

    $transport = Symfony\Component\Mailer\Transport::fromDsn((string) getenv('TA_MAILER_DSN'));
    $email = (new Symfony\Component\Mime\Email())
        ->from($from)
        ->to($to)
        ->subject('Reset password Tournament Arena')
        ->text($message);
    (new Symfony\Component\Mailer\Mailer($transport))->send($email);
}
