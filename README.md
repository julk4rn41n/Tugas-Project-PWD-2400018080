# Tugas-Project-PWD-2400018080

Tournament Arena adalah aplikasi web pengelola dan penyedia informasi turnamen sepak bola, seperti daftar klub, pemain, klasemen, top skor, jadwal, hasil, serta bagan sistem gugur. Sistem ini menggunakan Single Admin untuk mengelola seluruh data, sedangkan pengunjung dapat melihat informasi lengkap tanpa login.

Aplikasi menggunakan frontend HTML/CSS/JavaScript, PHP REST API, dan MySQL/MariaDB.

## Deployment production

Jalankan di hosting/VPS yang menyediakan PHP 8+, ekstensi `pdo_mysql` dan `fileinfo`, MySQL/MariaDB, HTTPS, serta Apache `mod_rewrite`, `mod_headers`, dan `AllowOverride All` untuk aturan `.htaccess`. Atur batas PHP agar upload maksimal 3 MB (misalnya `upload_max_filesize=3M`, `post_max_size=4M`).

1. Buat database dan akun MySQL khusus aplikasi. Beri akun tersebut akses hanya ke database Tournament Arena; jangan gunakan `root` dan jangan izinkan akses database dari internet.
2. Untuk database baru, impor [database/schema.sql](database/schema.sql). Untuk database lama, pilih database aplikasi, buat backup, lalu jalankan [database/migrate_production.sql](database/migrate_production.sql). Database dan schema tidak dibuat otomatis saat production berjalan.
3. Atur environment variables berikut di konfigurasi host/PHP-FPM (jangan simpan rahasia di repository atau file yang dapat diunduh):

   | Variable | Nilai |
   | --- | --- |
   | `TA_ENV` | `production` |
   | `TA_AUTO_MIGRATE` | `false` |
   | `TA_DB_HOST` / `TA_DB_PORT` | Host dan port MySQL |
   | `TA_DB_NAME` | Nama database |
   | `TA_DB_USER` / `TA_DB_PASS` | User database khusus dan password kuat |
   | `TA_JWT_SECRET` | Secret acak minimal 64 karakter; buat dengan `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"` |
   | `TA_ADMIN_USERNAME` | Username admin awal (dibuat jika tabel admin kosong) |
   | `TA_ADMIN_PASSWORD` | Password admin awal minimal 12 karakter |
   | `TA_ADMIN_EMAIL` | Email admin awal untuk reset |
   | `TA_RESET_EMAIL_FROM` | Alamat pengirim email yang diterima konfigurasi mail server |
   | `TA_CORS_ORIGINS` | Opsional, origin frontend penuh yang diizinkan, dipisahkan koma. Biarkan kosong jika frontend/API satu origin |

   Jika TLS diakhiri di reverse proxy, set `TA_HTTPS_TERMINATED=true` hanya pada konfigurasi server yang dikontrol sendiri; selain itu aplikasi membutuhkan koneksi HTTPS langsung. Pastikan proxy tetap meneruskan HTTPS ke browser dan redirect HTTP ke HTTPS.

4. Konfigurasikan MTA/relay SMTP yang digunakan fungsi PHP `mail()` dan uji pemulihan password sebelum membuka akses publik.
5. Publikasikan hanya melalui HTTPS. Jangan publikasikan phpMyAdmin, file konfigurasi, file `.sql`, atau backup database. Gunakan firewall untuk membatasi akses MySQL, lakukan backup terenkripsi, dan aktifkan pembaruan keamanan rutin.
6. Pastikan direktori `uploads/` dapat ditulis oleh PHP dan tetap tidak dapat menjalankan script. Terapkan `.htaccess` (Apache) atau aturan setara pada web server lain.
7. Uji login admin, operasi CRUD dengan dan tanpa JWT, upload file non-gambar, permintaan reset, serta akses dari origin yang tidak diizinkan.
8. Setelah akun admin pertama berhasil dibuat, hapus `TA_ADMIN_PASSWORD` dan `TA_ADMIN_USERNAME` dari environment deployment. Simpan kredensial hanya di secret manager yang diperlukan untuk pemulihan.

### Pengaturan database XAMPP lokal

Secara default, environment `development` mempertahankan inisialisasi schema otomatis untuk penggunaan lokal XAMPP. Ini **bukan** konfigurasi yang aman untuk internet publik. Set `TA_ADMIN_USERNAME`, `TA_ADMIN_PASSWORD` (minimal 12 karakter), dan `TA_ADMIN_EMAIL` sebelum database kosong pertama kali diinisialisasi agar akun admin dibuat. Untuk production, ikuti seluruh langkah deployment di atas.
