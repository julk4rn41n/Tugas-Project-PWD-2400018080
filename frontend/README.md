# Tournament Arena Frontend - M3

Frontend menggunakan HTML, CSS, dan JavaScript modern dengan Fetch API. Data diproses di browser secara asynchronous tanpa memuat ulang halaman.

## Fitur M3

- Fetch data overview melalui PHP REST API.
- Indikator loading pada ringkasan, klub, pemain, klasemen, jadwal, dan bagan.
- Pesan error API beserta tombol `Coba Lagi`.
- Empty state untuk filter, daftar kosong, jadwal kosong, dan fase gugur kosong.
- Filter pemain berdasarkan klub dan posisi.
- Modal login admin dengan validasi frontend dan feedback error.
- Navigasi mobile responsif.
- Modal menutup dengan tombol close, klik latar, atau Escape.
- Focus trap pada modal login untuk aksesibilitas keyboard.
- Timeout 15 detik untuk request JSON dan 30 detik untuk upload.
- Penanganan gambar yang gagal dimuat.

## Struktur

```text
frontend/
  index.html
  css/styles.css
  js/config.js
  js/api.js
  js/app.js
```

`api.js` adalah client Fetch API. `app.js` mengelola state, render UI, filter, dashboard admin, serta tampilan loading/error/empty. `config.js` menentukan endpoint API relatif.

## Pengujian manual

1. Buka situs dan periksa indikator loading sebelum data tampil.
2. Gunakan filter klub dan posisi pada bagian profil pemain.
3. Pilih `FW` saat tidak ada pemain penyerang dan pastikan empty state tampil.
4. Buka tombol login admin, tutup dengan Escape, lalu periksa lock keyboard Tab pada modal.
5. Hentikan API atau MySQL secara aman di lingkungan lokal, muat ulang halaman, lalu pastikan banner error dan tombol Coba Lagi tampil.
6. Setelah API aktif kembali, gunakan Coba Lagi dan pastikan data tampil.
7. Uji lebar 390 px untuk menu mobile.

## Aksesibilitas UI

- Status koneksi menggunakan `role=status` dan `aria-live=polite`.
- Pesan validasi login menggunakan `aria-live=polite`.
- Toast memakai `role=status`.
- Navigasi mobile memiliki `aria-expanded`.
