# Aturan pengerjaan Flamboyan 4

Instruksi tetap pemilik proyek — 27 November 2026.

- Lakukan perubahan langsung pada source code asli website yang sedang digunakan. Refactor komponen yang ada; jangan membangun kembali portal, halaman, atau fitur sebagai aplikasi duplikat.
- Jangan membuat file/folder/halaman/URL uji coba, preview, demo, simulasi, atau salinan aplikasi yang nantinya membutuhkan migrasi ulang. Jangan menghidupkan kembali `spa-preview`.
- Pengujian harus dilakukan terhadap source code aktual yang akan digunakan. Jalankan pemeriksaan sintaks dan pengujian browser/API secara terisolasi tanpa membuat website uji coba baru, tanpa transaksi percobaan di database warga, dan tanpa menambah pekerjaan migrasi. `main` adalah baseline dan satu-satunya source aktif. Kerjakan langsung di `main`; branch pengaman hanya jika benar-benar diperlukan dan disetujui, dengan file source asli serta path yang sama. Gabungkan hasil yang telah teruji tanpa rebuild atau migrasi ulang. Konsolidasikan perubahan yang berkaitan sebelum satu publikasi; jangan menjadikan produksi tempat percobaan. Fitur baru yang belum siap harus tetap tidak aktif melalui guard server, bukan melalui portal duplikat.
- Pertahankan URL portal, desain, fitur, API, database, hak akses, dan logika transaksi yang sudah berjalan. Jangan mengubah lingkup di luar permintaan.
- Untuk SPA, jadikan navbar atas dan menu bawah permanen; hanya isi portal yang berganti. Gunakan source asli, bukan aplikasi pengganti, tanpa iframe dan tanpa sistem legacy tambahan.
- Perbarui CSS yang sudah ada; jangan menumpuk CSS override atau memakai `!important`. Ikon menggunakan SVG.
- Sebelum menyatakan selesai, verifikasi perubahan yang benar-benar tersimpan dan jelaskan secara jujur apa yang belum selesai.

## Skill Website Builder

Untuk seluruh pekerjaan Website Builder / Website Studio, termasuk riset, perbaikan preview, desain, integrasi komponen, CSS, dan publikasi: baca [.agents/skills/flamboyan-website-builder/SKILL.md](.agents/skills/flamboyan-website-builder/SKILL.md) serta referensi yang relevan sebelum mengubah source. Panggilan "pakai skill Website Builder Flamboyan 4" merujuk ke playbook ini. Instruksi pemilik di atas tetap berlaku. Riset tidak mengizinkan perubahan runtime.

## Skill standar pengembangan dan UI Flamboyan 4 (wajib untuk semua pekerjaan)

Baca [.agents/skills/flamboyan-development-standards/SKILL.md](.agents/skills/flamboyan-development-standards/SKILL.md) beserta referensi sesuai scope sebelum mengubah website, termasuk UI premium, hierarki, keterbacaan, layout, konsistensi, komponen, responsif, coding, data, pengujian dan deployment. Perintah "gunakan skill standar pengembangan Flamboyan 4" merujuk ke skill ini. Untuk Website Builder baca kedua skill. Ketentuan pengguna terbaru dan spesifik mengalahkan catatan lama. Pedoman teknis bukan persetujuan desain baru; jangan mengubah runtime untuk tugas riset/dokumentasi saja.
