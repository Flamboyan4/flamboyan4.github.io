---
name: flamboyan-development-standards
description: Standar wajib seluruh pengembangan website Flamboyan 4: UI premium, hierarki, keterbacaan, keseimbangan visual, layout, konsistensi lintas portal dan perangkat, CSS, SVG, SPA, formulir, navigasi, tabel, PDF, keamanan data, pengujian dan release. Gunakan pada setiap tugas Flamboyan 4, termasuk "pakai skill standar Flamboyan 4", "$flamboyan-development-standards", audit UI, perbaikan bug, dan pengembangan fitur.
---

# Standar Pengembangan Flamboyan 4 — v1.0
Tanggal dokumentasi: 4 Desember 2026.

Ini adalah aturan kerja yang dapat dibaca ulang lintas chat, bukan implementasi UI baru. Berlaku untuk Portal Utama, Bank Sampah, Pembukuan, Superadmin, serta laman publik/warga, laporan dan modul lain dalam repository Flamboyan4/flamboyan4.github.io. Baca AGENTS.md terlebih dahulu. Untuk Website Builder, baca juga ../flamboyan-website-builder/SKILL.md; skill builder tidak menggantikan standar umum ini.

## Status dan prioritas keputusan
- **WAJIB**: ketentuan pengguna yang sudah ditetapkan. Jangan mengubahnya tanpa arahan.
- **PREFERENSI**: pilihan desain yang konsisten disukai pengguna; gunakan sebagai default, sesuaikan konteks.
- **PEDOMAN**: cara teknis yang disusun untuk mewujudkan ketentuan tersebut. Bukan ukuran, warna, fitur atau keputusan baru yang telah disetujui.
- **PERLU VERIFIKASI**: konflik versi lama, nilai numerik yang belum disepakati, screenshot acuan yang belum tersedia, atau kondisi source aktual yang belum diperiksa.

Instruksi pengguna paling baru dan spesifik mengalahkan acuan lama. Jangan menghidupkan kembali keputusan yang dibatalkan. Jangan menganggap usulan asisten atau tampilan kode lama sebagai persetujuan pengguna. Screenshot asli yang ditetapkan sebagai acuan mengalahkan rancangan generik; jika pengguna menunjuk screenshot, periksa screenshot tersebut, bukan membayangkan ulang. Jangan memperluas perubahan dari satu portal ke seluruh portal tanpa alasan yang sesuai permintaan, kecuali memperbaiki standar bersama yang memang diminta berlaku global. Baca reference yang relevan:
- [UI premium, hierarki dan layout](references/visual-design.md)
- [Standar komponen dan responsif](references/components-and-responsive.md)
- [Batasan coding, data, pengujian dan release](references/engineering-and-release.md)
- [Keputusan khusus, prioritas dan konteks modul](references/project-decisions.md)

## Prinsip utama (WAJIB)

**Standar global ikon tutup (15 Desember 2026):** ikon silang SVG polos tanpa kotak, border, lingkaran latar atau bayangan pada semua portal, laman, akun dan jenis dialog/panel/viewer. Pertahankan target sentuh dan focus-visible; lihat `references/components-and-responsive.md`.
1. Premium = hierarki informasi yang jelas, proporsi visual yang seimbang, keterbacaan, layout nyaman, whitespace proporsional, konsistensi desain dan interaksi. Bukan banyak dekorasi, card, gradasi, atau mengecilkan teks.
2. Simple = mengurangi beban membaca dan langkah tindakan, bukan memadatkan semua elemen, menyembunyikan data penting atau membuang fungsi.
3. Background utama putih; warna cerah, hidup, segar, bukan kusam/pastel pucat/neon. Portal Utama dan Bank Sampah memakai Flamboyan Blue (#2451B8). Di Bank Sampah teks utama hitam dan hijau menandai status berhasil serta saldo masuk. Pembukuan tidak ditetapkan oranye; pertahankan identitas yang disetujui. Superadmin ikut standar visual bersama.
4. Konsisten lintas portal, PC dan HP: ukuran konten, grid, margin, padding, judul, ikon, tombol, field, tabel, dialog, nav, state, dan pola tindakan. Konsistensi bukan menyamakan fungsi yang memang berbeda. Gunakan komponen dan token bersama yang benar-benar dimiliki source asli.
5. Semua ikon UI menggunakan SVG yang tepat secara semantik; bukan emoji, huruf atau karakter sebagai pengganti ikon. Jangan ganti label dan tujuan menu tanpa diminta.
6. Source asli; refactor akar masalah, jangan membuat website/halaman demo, duplikat portal, legacy tambahan, CSS bertumpuk atau !important. Pertahankan SPA, navbar dan menu bawah permanen, akses, transaksi, API/database serta URL asli.
7. Jangan mengorbankan fungsi dan data untuk kosmetik. Jika perubahan tidak dapat diverifikasi, laporkan apa yang nyata selesai. Tes fixture/mocks bukan bukti tampilan produksi.
8. Implementasi yang diminta harus diterapkan pada repository aktual dan melalui release yang sesuai; riset/standar saja tidak mengizinkan perubahan runtime. Tidak ada klaim "sudah di web" hanya karena commit atau CI lulus.

## Ketentuan pemilik — 8 Desember 2026 (WAJIB)
1. Jangan menarik komponen memenuhi layar hanya karena ruang tersedia. Lebar konten utama tetap mengikuti grid portal; ukuran komponen mengikuti kebutuhan isinya.
2. Lebar field harus proporsional terhadap isi: tanggal, bulan, status, angka pendek dan tombol bukan field panjang; nama/deskripsi memperoleh ruang yang diperlukan. Jangan mengorbankan keterbacaan saat responsif.
3. Hindari ruang yang terkesan bolong: jangan memisahkan kontrol yang berkaitan dengan kolom fleksibel kosong, memaksa panel setinggi panel lain, atau menyisakan area kosong karena data tidak ada. Whitespace yang memisahkan kelompok informasi tetap diperlukan.
4. Keseimbangan adalah komposisi keseluruhan, bukan semua kolom dipaksa sama lebar atau tinggi. Periksa bobot visual, alignment, proporsi, posisi, dan ritme pada setiap state.
5. Konsistensi bentuk, tinggi field/tombol, radius, tipografi, ikon, spacing, warna dan perilaku lintas laman/PC/HP wajib dijaga. Jangan mengubah fungsi untuk menebus layout.
6. Jangan tampilkan tombol duplikat untuk pekerjaan yang sama. Satukan aksi yang sejenis dalam satu kontrol yang jelas; fungsi berbeda tetap dapat diakses sesuai konteks, tanpa tampil bersamaan secara redundan.
7. Penempatan kontrol harus ergonomis: ikuti urutan kerja, letakkan aksi dekat informasi atau field terkait, jangan sebarkan tombol ke sudut kosong, dan pastikan nyaman dijangkau di HP maupun PC.


## Alur kerja wajib
A. Baca aturan, keputusan terakhir, dan cek HEAD aktual; identifikasi portal, role, route, komponen pemilik, API, dan CSS pemilik. Jika permintaan ambigu tetapi bisa dikerjakan secara aman, ambil perubahan terkecil dengan asumsi yang dicatat; jangan menanyakan kembali info yang telah tersedia.
B. Reproduksi masalah dan lihat source/tampilan asli; bandingkan lintas portal/viewport yang relevan. Sebelum menyimpulkan penyebab atau menulis kode, buat inventaris elemen pada rancangan yang disetujui dan hasil aktual: hadir/hilang, posisi/urutan, ukuran/proporsi, ikon/teks, fungsi dan state. Prioritaskan perbedaan objektif (elemen hilang, salah fungsi, salah urutan) sebelum opini estetika. Bedakan kebutuhan menampilkan informasi dari kebutuhan menyediakan kontrol interaktif. Uji kondisi data kosong, satu pilihan, banyak pilihan, dan perubahan kondisi; menghilangkan pilihan yang redundan tidak berarti menghilangkan informasi atau mengubah susunan form. Jangan menganggap screenshot dari data fixture berbeda sebagai bukti bahwa tampilan pengguna benar. Untuk desain yang telah disetujui, gunakan daftar komponen dan komposisinya sebagai acceptance contract; jangan mengganti desain atau ruang lingkup tanpa persetujuan.  Audit hierarki, alignment, ukuran teks, density, CSS cascade, state loading/focus, aksesibilitas dan lifecycle. Jangan mengandalkan perbandingan screenshot dari role berbeda.
C. Refactor komponen/aturan yang ada. Pertahankan data, behavior dan ID yang dipakai JS. Gunakan reuse, bukan menambahkan selector untuk menutupi aturan lama. Hapus aturan obsolete yang sudah digantikan setelah diuji.
D. Uji kasus nyata dengan source asli: klik, input, dropdown, scroll, ganti tab/portal, reload, desktop/HP, role, overflow, data, PDF bila terpengaruh. Test visual dan fungsional, bukan cuma syntax. Jangan menjalankan transaksi contoh di production. Ukur sebelum/sesudah bila mengklaim lebih cepat.
E. Cek diff, tes, merge dan deployment bila diminta. Periksa release frontend dan backend yang relevan, status nyata; jangan gunakan tautan demo sebagai hasil. Catat batasan, keputusan baru yang belum disetujui dan hal yang belum terverifikasi.
F. Jika pengguna menyetujui standar baru atau mengoreksi standar lama, perbarui dokumen skill (status, tanggal, lingkup, menggantikan aturan mana). Jangan menjadikan setiap eksperimen sebagai aturan. Jangan menambah data pribadi warga/secrets ke skill.

## Cara memanggil
Dalam chat: "Gunakan skill standar pengembangan Flamboyan 4 untuk [tugas]." Buka file ini dan referensi dari repository. Codex yang mendukung repo skills: $flamboyan-development-standards. Penyimpanan repo bukan instalasi skill global ChatGPT.

Definition of done: perubahan nyata sesuai permintaan, tidak menimbulkan regresi desain/fungsi, mengikuti acceptance checklist di engineering-and-release.md, dan status penerapan dilaporkan sesuai bukti.

Warna wajib: gunakan Flamboyan 4 Color System v1.0 pada referensi visual-design; keputusan warna 9 Desember 2026 menggantikan indigo Portal Utama.

Koreksi 9 Desember 2026: konsistensi palet mencakup migrasi aksen ungu lama dari pemilik deklarasi dan konfigurasi Tailwind asli, bukan CSS override. Lihat keputusan terbaru pada standar visual.
