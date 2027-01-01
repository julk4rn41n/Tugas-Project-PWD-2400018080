# Tournament Arena Backend — M2

PHP REST API menggunakan PDO/MySQL, JWT HS256, prepared statements, dan validasi sisi server.

## Role dan akses

| Role | Autentikasi | Izin |
| --- | --- | --- |
| `visitor` | Tanpa login/JWT | Membaca overview, klub, pemain, pertandingan, klasemen, dan statistik |
| `admin` | Login menghasilkan JWT | Membaca data dan membuat, mengubah, atau menghapus data |

Semua operasi tulis memeriksa JWT admin di server. Role yang ditampilkan di UI bukan pengganti pemeriksaan tersebut.

Login dibatasi maksimal 10 percobaan per 15 menit untuk setiap IP dan identitas username. Identitas username disimpan sebagai HMAC, bukan teks biasa. Jika batas tercapai, API mengembalikan HTTP 429 sampai jendela percobaan berakhir.
Login admin yang berhasil maupun gagal dicatat sebagai JSON pada PHP/server error log, berisi waktu UTC, IP sumber, dan HMAC identitas akun yang dipotong; password dan username mentah tidak dicatat. Pemblokiran pertama oleh rate limit login pada setiap jendela juga dicatat satu kali agar percobaan berulang tidak membanjiri log. Untuk production, teruskan log server ke penyimpanan terpusat dengan retensi dan alert yang sesuai.

## API utama

- `GET /api/index.php?route=overview`
- `GET /api/index.php?route=klub`
- `GET /api/index.php?route=klub/{id}`
- `POST /api/index.php?route=auth/login`
- `GET /api/index.php?route=auth/me`
- CRUD terlindungi JWT untuk `klub`, `pemain`, `pertandingan`, `klasemen`, dan `statistik-pemain`

Pertandingan menerima `status_pertandingan` (`scheduled`, `live`, atau `finished`), `skor_home`/`skor_away`, serta pasangan opsional `skor_penalti_home`/`skor_penalti_away`. Skor reguler wajib untuk status live/finished; skor penalti hanya diterima saat skor reguler imbang. Klasemen menghitung pertandingan berstatus `finished` saja.

Posisi pemain dan posisi lapangan menerima `GK`; bek `CB`, `LB`, `RB`, `LWB`, `RWB`; gelandang `CDM`, `CM`, `CAM`, `LM`, `RM`; serta penyerang `LW`, `RW`, `CF`, `SS`, `ST`. Kode umum lama `DF`, `MF`, dan `FW` tetap diterima untuk kompatibilitas data yang sudah ada.

Detail pertandingan publik tersedia melalui `GET /api/index.php?route=pertandingan/{id}/detail`. Admin dapat menyimpan formasi/susunan lewat `PUT .../susunan`, mencatat gol, penalti, kartu, cedera, dan pergantian lewat `POST .../events`, serta menghapus event lewat `DELETE /api/index.php?route=pertandingan-event/{id}`. Timer live menggunakan waktu kick-off yang dicatat saat status pertandingan beralih ke `live`. Untuk database production yang sudah ada, jalankan migrasi terbaru di `database/migrate_production.sql` sebelum merilis kode frontend/backend.

Respons menggunakan status HTTP sesuai hasil: 200/201 untuk berhasil, 400 untuk JSON rusak, 401 untuk autentikasi wajib/tidak valid, 403 untuk origin atau role yang tidak diizinkan, 404 untuk endpoint/data yang tidak ditemukan, 409 untuk konflik data, 422 untuk input yang tidak valid, serta 500 untuk kesalahan server.

Pesan validasi dan autentikasi tetap menjelaskan tindakan yang perlu dilakukan. Jika body respons tidak memiliki pesan, antarmuka memakai fallback yang tidak menampilkan teks status seperti `HTTP 400`. Status HTTP tetap digunakan untuk alur aplikasi. Detail exception internal dicatat melalui log server; stack trace tidak dikirim ke klien.

## Pengujian Postman

Impor `postman/TournamentArena_M2.postman_collection.json`. Isi `admin_username` dan `admin_password` lewat variabel lokal Postman, lalu jalankan request sesuai urutannya. Collection menguji akses visitor dan security headers, login admin/JWT, CRUD klub, serta respons 200/201/400/401/403/404/409/422. Request create/update/delete membuat dan menghapus klub uji sendiri; gunakan database pengujian, bukan database produksi.

Request opsional paling akhir menguji status 500 saat database tidak tersedia. Jalankan hanya terhadap XAMPP atau lingkungan test terisolasi: hentikan MySQL, ubah `simulate_db_failure` menjadi `true`, jalankan request tersebut, lalu hidupkan MySQL kembali dan kembalikan variabel ke `false`. Jangan jalankan simulasi kegagalan ini pada production.

## Database dan dependency

- Skema baru: `database/schema.sql`
- Migrasi database lama: `database/migrate_production.sql`
- Uji validasi posisi: `php tests/football_positions_test.php` dari folder `backend/`.
- Uji pra-launch lokal: `php tests/prelaunch_audit_test.php` dari folder `backend/`.
- Audit dependency: `php C:\xampp\php\composer.phar audit --locked --format=table` pada lingkungan yang memiliki Composer.
- Jalankan Composer dari folder `backend/`.
- Secret dan kredensial harus diberikan melalui environment, bukan dimasukkan ke source atau collection.
