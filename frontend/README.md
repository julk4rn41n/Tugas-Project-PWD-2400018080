# Tournament Arena Frontend - M3

Frontend menggunakan HTML, CSS, dan JavaScript modern dengan Fetch API. Data diproses di browser secara asynchronous tanpa memuat ulang halaman.

## Fitur M3

- Fetch data overview melalui PHP REST API.
- Tampilan pertandingan Berlangsung (LIVE) dan hasil adu penalti; data pertandingan diperbarui otomatis tiap 15 detik saat tab aktif.
- Klik kartu pertandingan untuk melihat skor, timer kick-off, gol/penalti, kartu, cedera, formasi, susunan, pergantian, dan timeline event.
- Admin dapat mengelola formasi/susunan pemain dan mencatat atau menghapus event; klik pemain pada susunan untuk melihat profil, foto, nomor punggung, gol, dan assist.
- Posisi pemain profesional dapat dipilih terperinci: GK, CB, LB, RB, LWB, RWB, CDM, CM, CAM, LM, RM, LW, RW, CF, SS, dan ST. Kode posisi umum lama tetap tersedia untuk kompatibilitas; filter posisi mendukung posisi spesifik maupun seluruh lini.
- Klik kartu tim untuk melihat posisi klasemen aktif beserta poin, jadwal mendatang, dan area riwayat posisi kejuaraan (menunggu data historis dari admin).
- Indikator loading pada ringkasan, klub, pemain, klasemen, jadwal, dan bagan.
- Pesan error API beserta tombol `Coba Lagi`.
- Pesan error API tetap memberi arahan yang berguna; fallback tidak menampilkan teks status HTTP mentah.
- Empty state untuk filter, daftar kosong, jadwal kosong, dan fase gugur kosong.
- Filter pemain berdasarkan klub dan posisi.
- Modal login admin dengan validasi frontend dan feedback error.
- Navigasi mobile responsif.
- Modal menutup dengan tombol close, klik latar, atau Escape.
- Focus trap pada modal login untuk aksesibilitas keyboard.
- Timeout 15 detik untuk request JSON dan 30 detik untuk upload.
- Penanganan gambar yang gagal dimuat.
- Animasi fade-up dan angka ringkasan, efek sorot kartu, serta highlight judul.
- Smooth scrolling dan navbar pill di desktop; tab navigasi cepat di mobile.
- Skeleton shimmer saat data dimuat dan progres upload gambar untuk admin.
- Klik logo klub/foto pemain untuk memperbesar; klik latar atau tekan Escape untuk menutup.
- Mode terang/gelap tersedia dari header dan tab mobile, dengan pilihan terakhir tersimpan di browser.
- Panorama lapangan di latar hero dengan animasi operan, tendangan sudut, penalti, tendangan bebas, dan kick-off.
- Animasi menghormati pengaturan `prefers-reduced-motion`; GSAP, Motion, dan Lenis disimpan lokal agar tidak perlu melonggarkan CSP.

## Struktur

```text
frontend/
  index.html
  css/styles.css
  js/config.js
  js/api.js
  js/motion-effects.js
  js/app.js
```

`api.js` adalah client Fetch API. `app.js` mengelola state, render UI, filter, dashboard admin, serta tampilan loading/error/empty. `config.js` menentukan endpoint API relatif.

Library animasi lokal di `js/vendor/`: GSAP 3.13.0, Motion 12.23.24, dan Lenis 1.1.20. Lisensi Lenis dan Motion disertakan pada folder tersebut; GSAP menggunakan [Standard No-Charge License](https://gsap.com/standard-license/).

## Pengujian manual

1. Buka situs dan periksa indikator loading sebelum data tampil.
2. Gunakan filter klub dan posisi pada bagian profil pemain.
3. Pilih `FW` saat tidak ada pemain penyerang dan pastikan empty state tampil.
4. Buka tombol login admin, tutup dengan Escape, lalu periksa lock keyboard Tab pada modal.
5. Hentikan API atau MySQL secara aman di lingkungan lokal, muat ulang halaman, lalu pastikan banner error dan tombol Coba Lagi tampil.
6. Setelah API aktif kembali, gunakan Coba Lagi dan pastikan data tampil.
7. Di dashboard admin, ubah pertandingan menjadi Berlangsung, masukkan skor (gunakan 0 jika belum ada gol), simpan, lalu pastikan halaman pengunjung menampilkan skor LIVE.
8. Tandai pertandingan selesai dengan skor reguler imbang dan skor penalti berbeda; pastikan skor penalti serta pemenangnya muncul pada hasil dan bagan gugur.
9. Uji lebar 390 px untuk menu mobile.
10. Saat login admin, pilih gambar logo/foto dan pastikan indikator progres upload tampil hingga selesai.
11. Gulir halaman untuk memastikan tab navigasi mobile mengikuti bagian aktif dan kartu mendapat efek sorot.
12. Klik logo klub/foto pemain untuk membuka pratinjau, lalu klik area gelap atau tekan Escape untuk menutupnya.
13. Klik kartu pertandingan untuk membuka detail; saat login sebagai admin, simpan susunan dan catat gol, penalti berhasil/gagal, kartu, cedera, atau pergantian. Pastikan skor dan statistik gol/assist mengikuti event serta timer live bertambah sejak status diubah menjadi Berlangsung.
14. Klik foto/nama pemain pada susunan pertandingan dan pastikan profil, nomor punggung, total gol, dan assist tampil.
15. Klik kartu tim dan pastikan peringkat serta poinnya sama dengan klasemen, jadwal mendatang hanya berisi pertandingan tim tersebut, dan riwayat kejuaraan menampilkan pesan kosong sampai data historis tersedia.
16. Pada admin, buat/edit pemain dan susunan pertandingan dengan posisi spesifik (contoh CDM atau LWB); pastikan pilihan juga tersedia pada filter pemain dan susunan tampil pada lini lapangan yang benar.

## Aksesibilitas UI

- Status koneksi menggunakan `role=status` dan `aria-live=polite`.
- Pesan validasi login menggunakan `aria-live=polite`.
- Toast memakai `role=status`.
- Navigasi mobile memiliki `aria-expanded`.
