---
name: flamboyan-website-builder
description: Gunakan untuk audit, desain, implementasi, perbaikan, pengujian, dan publikasi Website Builder Flamboyan 4, termasuk live canvas, editor visual, komponen, CSS, responsive layout, data binding, dan GitHub deployment. Juga gunakan ketika pemilik meminta "pakai skill Website Builder", "$flamboyan-website-builder", atau kelanjutan Website Studio.
---

# Flamboyan 4 Website Builder — standar kerja v1.0

Diperbarui 4 Desember 2026. Ini adalah playbook pengembangan yang dapat digunakan ulang, bukan klaim bahwa builder baru sudah terpasang atau semua integrasi sudah diuji.

## Sebelum mengerjakan

1. Baca AGENTS.md di root repository dan patuhi instruksi pemilik yang terbaru. Baca juga ../flamboyan-development-standards/SKILL.md sebagai standar umum wajib seluruh website; aturan dan koreksi terbaru pengguna mengalahkan catatan lama di skill ini. Buka referensi lokal sesuai pekerjaan: [architecture.md](references/architecture.md), [repository-audit.md](references/repository-audit.md), [release-and-tests.md](references/release-and-tests.md), [sources.md](references/sources.md).
2. Periksa HEAD main aktual di Flamboyan4/flamboyan4.github.io, file source yang benar-benar digunakan, versi asset, role, API dan status deployment. Jangan mengandalkan ringkasan chat sebagai bukti implementasi.
3. Tentukan apakah permintaan adalah riset, rancangan, audit, atau implementasi. Riset saja tidak mengizinkan perubahan runtime atau transaksi. Bila pengguna meminta perbaikan, edit source asli pada path yang digunakan, jalankan pengujian, dan selesaikan penerapan yang diizinkan; jangan berhenti di simulasi.
4. Sebelum menambah fitur, telusuri kegagalan terakhir, jalur klik nyata, console/network, dan arsitektur yang sudah ada. Jangan menyatakan penyebab pasti tanpa bukti.
5. Jika akses atau hasil verifikasi tidak tersedia, catat batasan spesifik; jangan menyatakan berhasil, menunggu di latar belakang, atau meminta pengguna mengulang konteks yang telah tersimpan.

## Kontrak pengguna (tidak boleh dilanggar)

- Satu ruang kerja profesional: toolbar portal/laman/viewport, layers/navigator, kanvas utama, inspector kontekstual, undo/redo, draft, preview dan publish. Tidak ada pemilih portal yang ganda atau inspector yang menargetkan portal berbeda.
- Satu model draf, satu registry, satu jalur rendering dan satu mesin penerapan desain; perubahan antar tab tidak menghilangkan draf atau membangun kembali seluruh website.
- Kanvas awal harus identik dengan website asli pada role, data, route, sidebar, viewport, font dan versi yang sama. Preview bukan screenshot, mockup, atau halaman pengganti. Zoom berbeda dari lebar viewport.
- Semua portal asli: Portal Utama (publik/warga), Bank Sampah (publik/anggota/pengelola), Pembukuan, Superadmin. Halaman lain dan modul yang terhubung tetap dipertahankan. Role simulation hanya boleh melalui read-only fixture/sanitized projection, bukan pemalsuan autentikasi.
- Pertahankan SPA existing: navbar/dock permanen, hanya konten berubah. AGENTS.md melarang iframe untuk SPA dan aplikasi duplikat. Jangan menghidupkan spa-preview atau membuat URL demo permanen. Penggunaan iframe khusus kanvas terisolasi adalah keputusan arsitektur yang berbeda, TIDAK disetujui otomatis; perlu pembuktian dan kesepakatan sebelum dipakai. Jangan gunakan iframe sebagai cara memuat ulang portal secara utuh.
- Tidak menumpuk CSS, tidak menambah !important, tidak menambah override untuk menutupi konflik. Ubah pemilik aturan asli; token dan generator deterministik; reset menghapus nilai khusus.
- UI putih, warna cerah hidup segar, tidak kusam/pastel pucat/neon; Portal Utama Flamboyan Blue (#2451B8), Bank Sampah hijau daun dengan aksi utama kuning, jangan menetapkan oranye untuk Pembukuan. SVG icon yang sesuai fungsi (pencairan = tarik tunai; buku kas = buku kas). Responsive PC/HP konsisten, nyaman dibaca, whitespace proporsional, bukan font kecil. Dropdown standar terkontrol, bukan bottom sheet Android; dialog terpusat; navigasi tidak kedip.
- Proteksi data transaksi, perhitungan, API, identitas, role, ID, route, hak akses, link berbagi domain utama, serta aset. Tidak ada transaksi percobaan pada database warga. Tidak ada token/secrets di frontend/commit.
- Laporan PDF memakai mesin asli; kop tidak ikut margin isi, margin normal, garis tabel tipis, teks vector jika memungkinkan, tanda tangan mengetahui di kanan bawah. Jangan mengubah resi atau nominal.
- Gunakan framework open-source jika lolos evaluasi kompatibilitas. Tidak berlangganan layanan tambahan tanpa persetujuan. GrapesJS Core kandidat, bukan keputusan final. Dilarang memigrasi seluruh portal ke React atau mengimpor HTML mentah secara otomatis.

## Prosedur implementasi

A. Inventarisasi: map route, role, component id, owner file, DOM dan lifecycle, data binding, tindakan, style owner, responsif, izin edit, test coverage. Tandai verified / unresolved. Baca referensi audit dan refresh sesuai HEAD.

B. Rancang kontrak sebelum UI: stable component identity dan schema versi; render asli; props bertipe/tervalidasi; adapter data hanya baca dalam editor; aksi operasional tidak dapat dijalankan. Pisahkan state editor dari state aplikasi. Pilih satu arsitektur berdasarkan uji kompatibilitas komponen asli. Jangan membuat registry raksasa selector generik atau menambah tab yang tidak terintegrasi.

C. Implementasi vertikal utuh: dari tombol Superadmin ke kanvas asli, pilih komponen, ubah satu properti, lihat hasil, undo/redo, save draft, reload, preview, publish, verifikasi hasil, rollback. Uji satu kasus nyata (ringkasan kas lengkap + tabel transaksi) dan satu form Bank Sampah/Pembukuan sebelum memperluas fitur. Jangan mengganti fitur lain secara massal sebelum slice ini lulus. Semua perubahan dilakukan di source asli; branch pengaman dan browser harness lokal boleh, tanpa aplikasi/halaman demo.

D. CSS: buat inventaris aturan lama, gunakan satu pemilik setiap properti per scope, hapus aturan obsolete; resolve base/global/portal/page/component/breakpoint secara eksplisit. Gunakan variabel di lokasi deklarasi pemilik. Build output canonical, sorted, unique; file yang sama ditulis ulang secara atomik; hasil input sama menghasilkan output byte-identik. Jangan sekadar menghitung stylesheet.

E. Publish: data draf dan terbit berbeda; revision/CAS, validasi server, snapshot immutable, audit dan rollback. Untuk publish GitHub gunakan desain di references/release-and-tests.md, izin minimal dan kredensial server. Jangan mengubah Worker atau migrasi finance untuk publish desain biasa. Tombol publish tidak boleh mengklaim terbit sebelum deploy dan verifikasi.

F. Gate: jalankan test unit/API, browser source aktual dengan auth fixture terkontrol, visual comparison, lifecycle, CSS computed style dan idempotence, proteksi data, smoke production read-only. Lulus unit/mock BUKAN bukti end-to-end. Jangan mock F4LiveStudio.open, renderer, router atau persist pada tes yang diklaim integrasi jalur nyata. Tidak boleh mengubah expected screenshot agar bug terlihat lulus. Canceled/queued/in-progress bukan success.

G. Release: cek diff, branch head, workflow hasil, merge commit, frontend release marker, worker bila relevan, production route, bukti screenshot atau verifikasi akun yang sah. Catat apa yang tidak bisa diverifikasi. Jangan membuat janji deployment selesai bila baru commit/merge. Hapus jalur editor lama yang digantikan dalam perubahan yang sama setelah kompatibilitas dibuktikan; jangan membuat sistem legacy tambahan.

## Definition of done

Baca matriks acceptance di release-and-tests.md. Suatu fitur dinyatakan selesai hanya bila jalur pengguna yang diminta, tampilan, data, aksi dan publikasinya telah dibuktikan. Bila evidence tidak tersedia, laporkan status parsial. Catat keputusan arsitektur yang diambil tanpa arahan eksplisit agar pemilik dapat memeriksa.

## Cara memanggil

Dalam project ChatGPT: "Pakai skill Website Builder Flamboyan 4 untuk [tugas]". Buka file ini dari repository sebelum bekerja. Di lingkungan Codex yang mendukung repo skills, gunakan $flamboyan-website-builder atau pilih skill ini. Penyimpanan di repo tidak dengan sendirinya memasang plugin/skill pada akun ChatGPT; jangan mengklaim telah terinstal di akun.

Warna wajib: gunakan Flamboyan 4 Color System v1.0 pada referensi visual-design; keputusan warna 9 Desember 2026 menggantikan indigo Portal Utama.
