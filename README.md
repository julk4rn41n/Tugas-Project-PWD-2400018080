# Tugas-Project-PWD-2400018080

Tournament Arena adalah aplikasi web pengelola dan penyedia informasi turnamen sepak bola, seperti daftar klub, pemain, klasemen, top skor, jadwal, hasil, serta bagan sistem gugur. Sistem ini menggunakan Single Admin untuk mengelola seluruh data, sedangkan pengunjung dapat melihat informasi lengkap tanpa login.

Aplikasi menggunakan frontend HTML/CSS/JavaScript, PHP REST API, dan MySQL/MariaDB.

## Struktur source

```text
backend/
  api/          PHP REST API, konfigurasi, helper JWT, dan koneksi database
  database/     schema dan migrasi MySQL
  postman/      collection pengujian M2
  composer.json dan composer.lock
frontend/
  index.html
  css/
  js/
uploads/         file lokal untuk development; production menggunakan object storage
```

Pengunjung adalah role `visitor` tanpa login dan hanya dapat membaca endpoint publik. Admin login dengan JWT role `admin` dan dapat menjalankan operasi tulis. Apache di root proyek mempertahankan URL `/` dan `/api/...` sambil meneruskan file ke folder source; `api/index.php` di root adalah entry point kompatibilitas yang memuat implementasi di `backend/api/`.

## Frontend M3

Frontend tersedia di [frontend/](frontend/) dan didokumentasikan pada [frontend/README.md](frontend/README.md). Fitur yang digunakan untuk M3 mencakup Fetch API asynchronous, indikator loading, empty/error state, filter data, responsivitas mobile, feedback interaksi, dan aksesibilitas dasar.
Skor pertandingan dapat diperbarui admin sebagai Terjadwal/Berlangsung/Selesai; halaman publik menampilkan skor live yang diperbarui setiap 15 detik dan hasil adu penalti. Klik kartu pertandingan untuk melihat timeline gol/penalti, kartu, cedera, susunan, formasi, pergantian, dan profil pemain. Admin dapat mencatat susunan serta event pertandingan; timer dimulai ketika status diubah menjadi Berlangsung.

## Deploy aplikasi lengkap ke Vercel Container Beta

Vercel menjalankan PHP melalui Container Runtime Beta. Repository ini memakai Dockerfile Apache/PHP sehingga frontend dan API berada pada origin yang sama. Database MySQL, object storage upload, serta layanan email tetap harus disediakan di luar container.
Dockerfile mengunci image PHP dan Composer ke digest resmi agar isi image build tetap konsisten; perbarui digest saat memperbarui versi image.

1. Buat database MySQL terkelola yang menerima koneksi TLS dari Vercel. Jika provider membatasi IP masuk, pastikan paket/provider database mendukung koneksi dari Vercel (atau egress IP yang dapat diizinkan). Impor [backend/database/schema.sql](backend/database/schema.sql), unduh sertifikat CA TLS dari penyedia database, dan siapkan user database khusus.
2. Buat bucket object storage yang kompatibel S3, atur domain/URL publik read-only untuk gambar, lalu siapkan access key terbatas pada bucket tersebut.
3. Siapkan akun SMTP yang mendukung TLS. Format `TA_MAILER_DSN` Symfony Mailer, misalnya `smtps://USER:PASS@smtp.example.com:465`; URL-encode karakter khusus pada user/password.
4. Di Vercel, pilih **Create New → Project** dan impor repository `julk4rn41n/Tugas-Project-PWD-2400018080`. Pilih preset **Container** (Beta), root directory `./`, lalu deploy dari Dockerfile di root.
5. Tambahkan environment variables berikut pada Vercel **Project Settings → Environment Variables**. Jangan commit nilainya ke GitHub:

   | Variable | Nilai |
   | --- | --- |
   | `TA_ENV` | `production` |
   | `TA_AUTO_MIGRATE` | `false` |
   | `TA_HTTPS_TERMINATED` | `true` |
   | `TA_DB_HOST`, `TA_DB_PORT`, `TA_DB_NAME` | Detail MySQL terkelola |
   | `TA_DB_USER`, `TA_DB_PASS` | User database khusus dan password kuat |
   | `TA_DB_SSL_CA_PEM` | Isi sertifikat CA TLS dari provider MySQL |
   | `TA_JWT_SECRET` | Secret acak minimal 64 karakter |
   | `TA_ADMIN_USERNAME`, `TA_ADMIN_PASSWORD`, `TA_ADMIN_EMAIL` | Kredensial bootstrap admin; password minimal 12 karakter |
   | `TA_RESET_EMAIL_FROM` | Alamat pengirim yang diverifikasi pada layanan email |
   | `TA_MAILER_DSN` | DSN SMTP TLS (`smtps://...:465` atau SMTP STARTTLS `smtp://...:587`) |
   | `TA_STORAGE_DRIVER` | `s3` |
   | `TA_S3_ENDPOINT`, `TA_S3_REGION`, `TA_S3_BUCKET` | Endpoint, region, dan bucket S3 |
   | `TA_S3_ACCESS_KEY_ID`, `TA_S3_SECRET_ACCESS_KEY` | Access key bucket |
   | `TA_S3_PUBLIC_URL` | HTTPS URL publik untuk gambar bucket |

6. Klik **Deploy**. Pastikan Docker build dan Container runtime berhasil, lalu uji halaman, baca/tulis database, login, upload gambar, dan reset password. Hapus `TA_ADMIN_USERNAME` dan `TA_ADMIN_PASSWORD` dari Vercel setelah bootstrap admin berhasil.

Container tidak menyimpan upload secara permanen; karena itu gambar disimpan ke S3-compatible object storage. Backend menggunakan sertifikat CA TLS database dan DSN SMTP agar koneksi production dienkripsi.

## Deployment production

Jalankan di hosting/VPS yang menyediakan PHP 8+, ekstensi `pdo_mysql` dan `fileinfo`, MySQL/MariaDB, HTTPS, serta Apache `mod_rewrite`, `mod_headers`, dan `AllowOverride All` untuk aturan `.htaccess`. Atur batas PHP agar upload maksimal 3 MB (misalnya `upload_max_filesize=3M`, `post_max_size=4M`).

1. Buat database dan akun MySQL khusus aplikasi. Beri akun tersebut akses hanya ke database Tournament Arena; jangan gunakan `root` dan jangan izinkan akses database dari internet.
2. Untuk database baru, impor [backend/database/schema.sql](backend/database/schema.sql). Untuk database lama, pilih database aplikasi, buat backup, lalu jalankan [backend/database/migrate_production.sql](backend/database/migrate_production.sql); migrasi ini menambahkan status dan timer kick-off, skor penalti, assist, serta tabel susunan dan event pertandingan. Database dan schema tidak dibuat otomatis saat production berjalan.
3. Jalankan `composer install --no-dev --prefer-dist --no-interaction --optimize-autoloader` dari folder `backend/` untuk memasang dependency S3 dan SMTP.
4. Atur environment variables berikut di konfigurasi host/PHP-FPM (jangan simpan rahasia di repository atau file yang dapat diunduh):

   | Variable | Nilai |
   | --- | --- |
   | `TA_ENV` | `production` |
   | `TA_AUTO_MIGRATE` | `false` |
   | `TA_DB_HOST` / `TA_DB_PORT` | Host dan port MySQL |
   | `TA_DB_NAME` | Nama database |
   | `TA_DB_USER` / `TA_DB_PASS` | User database khusus dan password kuat |
   | `TA_DB_SSL_CA_PEM` atau `TA_DB_SSL_CA` | CA TLS MySQL untuk koneksi production |
   | `TA_JWT_SECRET` | Secret acak minimal 64 karakter; buat dengan `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"` |
   | `TA_ADMIN_USERNAME` | Username admin awal (dibuat jika tabel admin kosong) |
   | `TA_ADMIN_PASSWORD` | Password admin awal minimal 12 karakter |
   | `TA_ADMIN_EMAIL` | Email admin awal untuk reset |
   | `TA_RESET_EMAIL_FROM` | Alamat pengirim email yang diterima konfigurasi mail server |
   | `TA_MAILER_DSN` | DSN Symfony Mailer SMTP TLS untuk production |
   | `TA_CORS_ORIGINS` | Opsional, origin frontend penuh yang diizinkan, dipisahkan koma. Biarkan kosong jika frontend/API satu origin |

   Jika TLS diakhiri di reverse proxy, set `TA_HTTPS_TERMINATED=true` hanya pada konfigurasi server yang dikontrol sendiri; selain itu aplikasi membutuhkan koneksi HTTPS langsung. Pastikan proxy tetap meneruskan HTTPS ke browser dan redirect HTTP ke HTTPS.

5. Konfigurasikan akun SMTP melalui `TA_MAILER_DSN` dan uji pemulihan password sebelum membuka akses publik.
6. Publikasikan hanya melalui HTTPS. Jangan publikasikan phpMyAdmin, file konfigurasi, file `.sql`, atau backup database. Gunakan firewall untuk membatasi akses MySQL, lakukan backup terenkripsi, dan aktifkan pembaruan keamanan rutin.
7. Pastikan direktori `uploads/` dapat ditulis oleh PHP dan tetap tidak dapat menjalankan script. Terapkan `.htaccess` (Apache) atau aturan setara pada web server lain.
8. Uji login admin, operasi CRUD dengan dan tanpa JWT, upload file non-gambar, permintaan reset, serta akses dari origin yang tidak diizinkan.
9. Setelah akun admin pertama berhasil dibuat, hapus `TA_ADMIN_PASSWORD` dan `TA_ADMIN_USERNAME` dari environment deployment. Simpan kredensial hanya di secret manager yang diperlukan untuk pemulihan.

### Pengaturan database XAMPP lokal

Secara default, environment `development` mempertahankan inisialisasi schema otomatis untuk penggunaan lokal XAMPP. Ini **bukan** konfigurasi yang aman untuk internet publik. Set `TA_ADMIN_USERNAME`, `TA_ADMIN_PASSWORD` (minimal 12 karakter), dan `TA_ADMIN_EMAIL` sebelum database kosong pertama kali diinisialisasi agar akun admin dibuat. Untuk production, ikuti seluruh langkah deployment di atas.

Untuk pengujian M2, impor [backend/postman/TournamentArena_M2.postman_collection.json](backend/postman/TournamentArena_M2.postman_collection.json) ke Postman. Atur variabel `admin_username` dan `admin_password` menggunakan kredensial admin Anda; jangan simpan atau commit kredensial tersebut di collection.
