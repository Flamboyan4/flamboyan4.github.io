# Flamboyan 4 — Standar UI responsif

## Prinsip
- Desain menggunakan identitas Flamboyan Blue (#2451B8) dan warna semantik; latar putih, teks terbaca, tanpa dekorasi berlebihan. Bank Sampah memakai palet hijaunya.
- Desktop dan HP memiliki komposisi masing-masing. Jangan memindahkan tabel PC utuh ke HP atau menarik konten desktop memenuhi layar hanya karena ruang tersedia.
- Gunakan komponen bersama, SVG, token warna/spacing, dan aturan CSS yang tidak saling menumpuk. Hindari !important.
- Navigasi SPA tidak boleh hilang atau berkedip saat data modul diganti. Loading hanya di area yang berubah.

## Daftar pengelolaan HP
- Default: satu record = satu baris. Nama atau judul nyata di kiri; semua aksi langsung yang tersedia di kanan, pada baris yang sama. Bukan kartu berisi 3–4 baris.
- Jangan tampilkan judul kolom "Aksi", "Nama", atau label field lain dalam header baris. Label field hanya pada rincian yang dibuka.
- Jangan menyembunyikan Edit, Hapus/Arsip, atau aksi lain hanya karena rincian tertutup. Jangan menggantinya dengan menu overflow tanpa arahan pengguna.
- Gunakan teks 14–15px, judul panjang satu baris dengan elipsis. Judul penuh tersedia ketika rincian dibuka. Gambar mini opsional hanya bila membantu identifikasi.
- Pemisah garis tipis; tidak ada border kartu bertumpuk. Target baris 52px; target tombol aksi 40px pada daftar HP, SVG 18px. Warna aksi normal biru dan destruktif merah. Jangan mengecilkan font demi menampung kolom.
- Rincian dapat dibuka dengan mengetuk judul; detail dan kontrol edit tidak boleh mengganggu aksi langsung.
- Pertahankan konfirmasi aksi destruktif, aria-label tombol, fokus keyboard, dan callback yang ada.
- Toolbar: pencarian dan aksi utama memiliki peran yang jelas; jangan menambah label dan tombol dekoratif.

## Desktop
- Pertahankan navigasi kelompok yang konsisten dan area kerja proporsional. Tabel memiliki kolom terstruktur sesuai jenis data. Form edit dibuka dari aksi, bukan formulir massal yang selalu tampil.
- Perbaikan HP tidak mengubah layout PC, QRIS/Saran, data, atau aturan transaksi tanpa permintaan eksplisit.

## Pemeriksaan sebelum menyatakan selesai
- Uji browser dengan lebar 320, 390, 430 dan 1366px: nama benar, label Aksi tidak muncul di HP, judul tidak membungkus saat tertutup, aksi tetap terlihat dan satu baris, tidak terpotong, fungsi edit/rincian dapat ditekan.
- Uji pergantian modul, reload, dan cache asset. Jangan menyamakan pemeriksaan sintaks dengan verifikasi visual.
- Bila pengujian gagal atau lingkungan live tidak dapat diperiksa, laporkan status secara jujur.

## Referensi terpilih
- Apple Human Interface Guidelines — Lists and tables: https://developer.apple.com/design/human-interface-guidelines/lists-and-tables
- Material Design 3 — Lists: https://m3.material.io/components/lists/overview
- Shopify Polaris — Resource index layout: https://polaris-react.shopify.com/patterns/resource-index-layout
- Shopify — Index table: https://shopify.dev/docs/api/app-home/latest/patterns/compositions/index-table
- IBM Carbon — Data table: https://v10.carbondesignsystem.com/components/data-table/usage/

Rujukan diadaptasi ke kebutuhan pengelolaan Flamboyan, bukan disalin mentah. Ketentuan eksplisit pengguna tentang aksi yang selalu terlihat mengungguli contoh overflow/swipe dari sistem desain lain.
