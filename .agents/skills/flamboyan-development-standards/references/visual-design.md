# UI premium, hierarki, keterbacaan, layout dan keseimbangan

## 1. Makna premium yang disepakati
WAJIB: UI sederhana tidak berarti teks kecil atau ruang semuanya dipadatkan. Premium berarti mudah dipahami, teratur, nyaman dipakai, dan terlihat matang. Referensi diskusi Appbrainy before/after (1 Desember 2026) digunakan untuk prinsip pengurangan card/border, pengelompokan konteks, hierarki dan whitespace, bukan menyalin desain atau ukuran. Referensi mobile banking digunakan terutama untuk kartu saldo/anggota dan hierarki nominal, bukan kewajiban meniru merek.

PEDOMAN audit:
- Dalam beberapa detik, pengguna harus tahu halaman apa, informasi utama apa, statusnya, dan tindakan berikutnya.
- Besar/tebal/warna membentuk hierarki, bukan semua elemen ditonjolkan. Nominal utama paling jelas pada ringkasan keuangan; label pendamping lebih kecil tetapi tetap terbaca; informasi sekunder tidak bersaing dengan tindakan utama.
- Judul halaman ringkas. Hindari mengulang judul pada header, card dan isi yang sama. Jika judul di dalam panel sudah cukup, jangan menambah judul luar. Jangan hilangkan label penting demi tampilan minimal.
- Pengelompokan berdasar makna dan alur tindakan: informasi yang berkaitan berdekatan, kelompok yang berbeda terpisah dengan ruang. Ringkasan dan detail saling mendukung, bukan semua card sama besar.
- Satu aksi primer per konteks. Aksi sekunder proporsional, ikon saja bila makna jelas dan ada accessible name/tooltip. Tidak semua fungsi harus tombol besar. Jangan menghilangkan fungsi karena dianggap jarang dipakai tanpa instruksi.
- Hindari card di dalam card, garis pemisah dekoratif, border bertumpuk, shadow berat, badge berlebihan, heading raksasa, efek visual tanpa fungsi. Pada beranda, pemisah Keuangan/Agenda-Arisan/Projek/Cerita Warga menggunakan whitespace, bukan garis. Pengecualian: garis tipis pada tabel dan pemisah navbar Rapat dari portal lain yang memang diminta untuk mencegah salah klik.
- Baca sebagai satu komposisi: keseimbangan berat visual kiri/kanan, tinggi panel, alignment baseline, jarak tepi, ritme antarbagian, white space. Grid boleh asimetris jika informasi membutuhkan ruang; jangan mengejar simetri kosong. Gunakan grid bersama yang sudah tersedia (`.f4-grid`, 12 track, `--f4-grid-gap`) untuk panel satu halaman, dengan span sesuai fungsi dan breakpoint; jangan merakit grid per baris/panel secara independen hingga batas kolom dan gutter menyimpang.

## 2. Keterbacaan
WAJIB: nyaman PC dan HP, tidak perlu geser horizontal untuk membaca layout halaman biasa. Teks tabel jangan diperkecil berlebihan. Tabel lebar yang secara intrinsik memerlukan kolom banyak boleh scroll di dalam kontainer tabel atau gunakan presentasi HP yang benar, bukan seluruh halaman overflow; pertahankan data yang diperlukan.

PEDOMAN: ukur computed font-size dan line-height, kontras teks/ikon, wrapping, panjang baris, label dan angka; gunakan angka tabular jika membantu pembandingan. Ukuran body/form yang sama makna lintas portal. Untuk tabel angka, rata kanan atau tengah sesuai jenis dan kesepakatan tabel; label teks rata kiri. Tidak menetapkan satu ukuran universal tanpa audit. Ukuran rekomendasi awal yang perlu diuji: body 14–16 CSS px, field 14–16 px, secondary 12–14 px jika kontras cukup; jangan menganggap angka ini standar pengguna. Pada mobile perhatikan browser zoom input, target sentuh, accessibility zoom dan keyboard. Kontras WCAG AA dijadikan pedoman teknis, bukan alasan mengubah palet yang disetujui secara diam-diam.

## 3. Layout dan ruang
### Ketentuan pemilik — 8 Desember 2026 (WAJIB)
1. Jangan menarik komponen memenuhi layar hanya karena ruang tersedia. Lebar konten utama tetap mengikuti grid portal; ukuran komponen mengikuti kebutuhan isinya.
2. Lebar field harus proporsional terhadap isi: tanggal, bulan, status, angka pendek dan tombol bukan field panjang; nama/deskripsi memperoleh ruang yang diperlukan. Jangan mengorbankan keterbacaan saat responsif.
3. Hindari ruang yang terkesan bolong: jangan memisahkan kontrol yang berkaitan dengan kolom fleksibel kosong, memaksa panel setinggi panel lain, atau menyisakan area kosong karena data tidak ada. Whitespace yang memisahkan kelompok informasi tetap diperlukan.
4. Keseimbangan adalah komposisi keseluruhan, bukan semua kolom dipaksa sama lebar atau tinggi. Periksa bobot visual, alignment, proporsi, posisi, dan ritme pada setiap state.
5. Konsistensi bentuk, tinggi field/tombol, radius, tipografi, ikon, spacing, warna dan perilaku lintas laman/PC/HP wajib dijaga. Jangan mengubah fungsi untuk menebus layout.
6. Jangan tampilkan tombol duplikat untuk pekerjaan yang sama. Satukan aksi yang sejenis dalam satu kontrol yang jelas; fungsi berbeda tetap dapat diakses sesuai konteks, tanpa tampil bersamaan secara redundan.
7. Penempatan kontrol harus ergonomis: ikuti urutan kerja, letakkan aksi dekat informasi atau field terkait, jangan sebarkan tombol ke sudut kosong, dan pastikan nyaman dijangkau di HP maupun PC.


WAJIB: lebar konten PC dan jarak dari sidebar/tepi konsisten antarportal. Sidebar kiri tidak ikut scroll konten. Hindari panel yang memanjang kosong atau kolom tidak lurus. Gunakan ruang PC, jangan sekadar membesarkan layout HP. Pada HP gunakan layout satu kolom atau grid yang tetap terbaca, bukan mengecilkan tampilan PC.

PEDOMAN: pakai container shared (max width/gutter yang berasal dari aturan asli yang diaudit); sejajarkan heading/toolbar/filter/card/table pada garis grid. Satu sistem spacing yang bisa dipakai ulang, misalnya kelipatan 4/8; nilai ini contoh teknik, bukan keputusan pemilik. Perkecil jarak dalam tabel/transaksi dibanding jarak antarbagian. Atur gap dan padding di parent yang tepat; hindari margin-left hacks/position fixed untuk menebus grid rusak. Floating/sticky untuk nav dan dialog yang memang perlu, bukan setiap tombol. Gunakan max-width/min-width:0/wrapping/overflow containment sesuai kebutuhan. Balance tinggi panel lewat layout, jangan fixed height yang memotong data. Hindari scrollbar dekoratif terlihat terus; scrolling harus tetap berfungsi dan aksesibel. Jangan menghapus indikator fokus aksesibel; ganti fokus biru bawaan yang mengganggu dengan focus-visible sesuai tema, jangan membuat keyboard focus tidak terlihat.

## 4. Warna
WAJIB: background utama putih, palet cerah segar hidup, hindari kusam, pastel pucat dominan, neon. Warna soft sebagai aksen state/header tabel boleh jika tetap jelas; bukan seluruh latar hijau muda. Jangan menjadikan semua portal satu warna. Portal Utama biru keunguan, Bank Sampah hijau daun + tombol utama kuning; Pembukuan tidak pernah diminta oranye. Gunakan warna portal yang telah disetujui atau verifikasi dengan source/acuan. Superadmin netral/aksen yang konsisten dengan sistem, bukan tema baru tanpa permintaan.
PREFERENSI: kartu saldo mobile-banking, gradient terkontrol, ikon putih pada latar gelap, badge/status jelas, warna sekunder tidak mendominasi.
Usulan 14 Nov 2026 untuk Bank Sampah (bukan seluruh token final): #FDC010 aksi kuning, #8BC24A lime, #43A047 hijau, #009788 teal, #09BCD3 cyan. Verifikasi penerapan saat ini sebelum mengganti. Jangan pakai hex usulan untuk menimpa desain yang telah disetujui.

PEDOMAN token: bedakan primary/on-primary, surface, text primary/muted, border, status success/warn/error, focus, action. Pakai warna untuk makna/state, bukan dekorasi. Jangan mengandalkan warna saja untuk status; teks/ikon ikut menjelaskan. Standar bersama mengatur skala, spacing dan state; tiap portal mengatur identitas warna. Tidak menambah token paralel jika existing token dapat diperbaiki.

## 5. Ikon, tipografi dan konsistensi
WAJIB: semua ikon SVG, makna tepat, stroke/ukuran/bentuk konsisten, terpusat dan tidak terpotong. Gunakan aset/registry shared, bukan huruf, emoji, tanda baca atau karakter V/X. Buku Kas = ikon buku kas (bukan riwayat); pencairan = tarik tunai/ATM (bukan ikon tidak terkait); bagikan gunakan acuan panah melengkung yang disetujui (jika perlu bentuk persis, buka screenshot); komentar = bubble modern, konsisten; close = SVG; QRIS harus dikenali (mini-card/representasi QRIS merah yang benar, bukan sekadar QR generik dan bukan kode pembayaran palsu). Ikon yang sama di PC/HP untuk tujuan sama. Judul Profil/Agenda/Keuangan mengikuti gaya judul Dokumentasi/Hasil Rapat yang sudah disetujui; periksa source/acuan aktual. Tidak mengarang kembali desain persis dari deskripsi.
PEDOMAN: satu keluarga stroke/icon size, optical centering, accessible name; gunakan tooltip untuk ikon aksi yang tidak jelas. Tidak mengganti action SVG saat memperbaiki label. Font scale untuk heading, title, body, helper, angka. Konsistensi lintas page tidak berarti tiap page identik.
