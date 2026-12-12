# THE MCU ARCHIVE — TIO APP
Website flipbook statis untuk 140 halaman dari THE_MCU_ARCHIVE_LENGKAP(1).pdf. Tidak ada PDF asli, buku pemula, tombol download, API key atau dependency CDN untuk reader.

## Coba di komputer
Ekstrak ZIP, buka `index.html` di browser. Bila browser membatasi fitur file lokal (misalnya clipboard), jalankan dari folder hasil ekstrak:

```
python -m http.server 8000
```

Buka http://localhost:8000/ di browser. Di Windows bisa menggunakan `py -m http.server 8000` jika Python tersedia.

## Upload GitHub Pages
1. Pastikan izin publikasi dan penggunaan dukungan sukarela dari sumber yang relevan sudah jelas. Buat repository publik baru di GitHub, misalnya `the-mcu-archive`.
2. Upload isi folder hasil ekstrak ke root repository (index.html, style.css, config.js, reader.js, book-data.js, icon.svg, .nojekyll, folder pages/ dan thumbs/). Jangan upload ZIP sebagai satu-satunya file. GitHub web upload bisa membutuhkan beberapa batch karena jumlah gambar.
3. Settings > Pages > Build and deployment > Deploy from a branch > main > / (root) > Save.
4. Buka URL Pages yang ditampilkan di Settings > Pages. Uji di HP dan desktop sebelum menyebarkan link.

## Fitur reader
- Animasi canvas dengan mesh lengkung halaman, bayangan dinamis, drag mouse atau sentuhan horizontal, cover yang lebih kaku, efek suara sintetis (opsional), tombol navigasi, keyboard panah.
- Desktop dua halaman, mobile satu halaman. Zoom 100–300%, fullscreen jika browser mendukung, share halaman aktif, daftar isi, thumbnail, pencarian teks.
- Tautan internal dan tautan HTTP(S) dari PDF dipetakan sebagai area klik. Halaman 1–140 dirender dari PDF yang diterima. Tidak ada perubahan isi buku.
- WebP 1440 × 1920, thumbnail 180 × 240, cache gambar terbatas dan prefetch halaman sekitar. Tidak ada pemuatan seluruh halaman besar sekaligus.
- Posisi terakhir disimpan secara lokal. Link #p=120 membuka bagian terkait (spread pada desktop). Pengunjung masih dapat menyimpan aset gambar atau mengambil tangkapan layar.

## Saweria
URL: https://saweria.co/TioAndriansyahPP
- Pop-up 1: 30 detik aktif + minimal 3 halaman berbeda. Jika kondisi belum terpenuhi hingga menit 2, tidak menyusul setelah pop-up kedua.
- Pop-up 2: 120 detik aktif. Jeda minimal 45 detik waktu aktif sejak penutupan pop-up sebelumnya.
- Banner: 600 detik aktif, jika belum mencapai halaman 120.
- Pop-up final: 600 detik aktif + sedang membuka halaman 120–140; menggantikan banner bila sedang tampil.
- Tombol support selalu ada. Klik Saweria mematikan pengingat otomatis selama 24 jam (per browser). Tidak membuktikan bahwa pengguna berdonasi.
- Durasi aktif dihitung saat tab terlihat, browser fokus, reader siap, dan tidak sedang membuka dialog/menu atau membalik halaman. Setiap promosi muncul maksimal sekali per sesi tab. Pengaturan disimpan lokal.

## Analytics (opsional)
`reader.js` merekam event lokal (maks. 500 terbaru) dan bisa mengirim ke Google Analytics 4 jika `analyticsId` di `config.js` diisi Measurement ID G-... dan pengunjung mengaktifkan analytics melalui menu Privasi. Tanpa ID, tidak ada dashboard agregat atau pengiriman event ke Google. Untuk melihat event browser sendiri, buka developer console: `MCU_DEBUG.events()` dan `MCU_DEBUG.state`.
Event: book_open, page_view_book, page_flip, reading_time, reading_pause, support_impression, support_click, support_dismiss, share_book, zoom. Placement membedakan popup_first, popup_second, banner_10m, popup_final dan toolbar. Donasi aktual diverifikasi di dashboard Saweria, bukan di reader.

## Pengujian dan keterbatasan
Paket menggunakan engine Canvas baru; kode sumber TBBS V21 persis tidak tersedia untuk disalin. Pengujian komponen dilakukan di Chromium dengan aset nyata yang dimuat dalam memori karena browser lingkungan kerja menolak navigasi localhost/file. Uji drag, next, pencarian, tautan internal, pop-up 30/120/600 detik (waktu disimulasikan), banner, kondisi halaman 120, URL support dan penyimpanan suppression berhasil. Belum diuji di iPhone/perangkat fisik maupun deployment GitHub Pages asli. Analytics eksternal belum diaktifkan. Uji ulang setelah deploy. Isi buku dipertahankan tanpa audit lore tambahan.
