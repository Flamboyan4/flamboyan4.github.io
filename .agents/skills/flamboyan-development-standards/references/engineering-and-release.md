# Coding, data, pengujian, publikasi

## Batasan keras (sumber AGENTS.md dan koreksi pengguna)
- Perubahan di source asli repository, path yang memang dipakai. Tidak membuat halaman/URL demo, spa-preview, aplikasi ganda atau simulasi sebagai hasil. Branch pengaman pada source path sama boleh; harness pengujian sementara untuk source aktual boleh, bukan aplikasi pengganti.
- Audit akar masalah sebelum mengedit. Perbaiki existing CSS/JS dan shared components. Dilarang CSS bertumpuk, patch saling override, !important baru, menggandakan event listener, state, nav, render loop. Jangan menghapus aturan lama tanpa memahami fungsi; refactor satu pemilik aturan, uji reset dan efek lintas portal.
- SPA existing: shell tetap, isi portal berganti. No iframe untuk SPA. Jangan reset auth/nav untuk setiap tab. Preserve route, deep link, history, back/forward, scroll dan lifecycle. Loading hanya pada data/konten yang perlu, bukan semua halaman; hindari flash, duplicate fetch, race, late response dan kedip. Animasi tidak menutupi masalah performa.
- Jangan mengganti business logic, transaksi, harga, saldo, aturan iuran, denda, bagi hasil, database, ID, hak akses, API contract, atau mengubah fitur lain tanpa diminta. Tidak ada transaction test pada data warga produksi. Public hanya data diizinkan. Read-only fixture untuk test. Jangan menyimpan informasi pribadi atau token/secret di docs/commit/frontend.
- Koneksi data harus nyata ke sumber modul asli. Tidak memasukkan angka/status dummy ke card yang seharusnya dinamis. Jangan mengakali hasil dengan manual copy data atau dropdown mati.
- Link berbagi domain utama flamboyan4.web.id/s/... dengan pratinjau isi yang benar, jangan menambah subdomain URL sharing atau memakai api sebagai URL berbagi. Backend endpoint berbeda dari link publik; tidak mengubah domain API tanpa rencana.
- Jangan memasang layanan berbayar/menambah biaya tanpa persetujuan. Pin dependency/lisensi, gunakan existing stack bila memungkinkan.
- Pengembangan Website Builder mengikuti skill khusus. Jangan memperluas registry dengan selector generik yang tidak nyata; jangan mock jalur editor asli dalam tes integrasi.

## Prosedur debugging
1. Identifikasi route/portal/role, versi source dan asset yang benar-benar dipakai. Periksa screenshot laporan, console/network/DOM jika akses tersedia. Bandingkan role, breakpoint, data yang sama.
2. Trace event, rendering dan lifecycle, periksa duplicate listeners, conditional state, request cache, pending writes, style cascade/computed styles, specificity/media. Temukan owner file dan scope perubahan. Jangan tebakan patch berturut-turut. Perubahan kode berdasarkan evidence; kalau belum pasti, label hipotesis.
3. Ubah root cause di owner source. Reuse existing SVG, token, dropdown, dialog, renderer, API. Jangan membuat shared controls paralel tanpa migration plan; hapus jalur terganti setelah tes. Jangan menambahkan margin-left/position fixed untuk menambal grid. Jangan mengubah menu label/icon/route demi memperbaiki satu bagian.
4. Uji syntax, API, browser source asli, role, semua state yang terpengaruh. Tes data kosong/error/loading, rapid click, keyboard/dropdown, tab, scroll, HP/PC, Firefox/Chrome, responsive, action, export. Pengujian fixture bukan bukti live. Uji actual code path, bukan mengganti fungsi yang sedang dinilai dengan mock. Mock data/network untuk melindungi database dan determinisme diperbolehkan.
5. Periksa diff terhadap HEAD aktual; pastikan hanya perubahan yang relevan. Jika perlu branch/PR, test dan merge dengan expected head. Gagal/canceled/in progress bukan success. Periksa workflow ulang jika diperlukan, jangan merge blind. Untuk permintaan implementasi, deploy melalui jalur produksi yang ada jika aman dan diizinkan. Riset/skill hanya docs. Jangan publish desain via database kecuali permintaan, dan jangan ubah finance Worker untuk hal yang tidak terkait.
6. Verifikasi actual main SHA, release marker, asset versi, workflow status, apex response dan bila mungkin actual browser dengan role sah. Jangan menyalahkan cache tanpa bukti. Jangan klaim semua UI selesai jika hanya code/test lulus. Jelaskan blocker (misalnya tidak ada sesi browser sah) dan keputusan asumsi. Jika regresi, stop dan guarded rollback presentation/source saja, bukan transaksi. Jangan menjanjikan pengerjaan asynchronous tanpa alat yang mendukung.

## Acceptance checklist (PEDOMAN operasional)
| ID | Pemeriksaan | Bukti lulus |
|---|---|---|
| UI01 | Hierarki | Informasi utama dan tindakan jelas, label terbaca, tidak berulang. |
| UI02 | Layout | Alignment, grid, padding, gutter konsisten; ruang kosong proporsional; tidak ada panel membengkak atau terpotong. |
| UI03 | Visual | Putih + identitas portal, kontras, warna aksen/status tepat, tidak berlebihan card/garis. |
| UI04 | Icon | SVG benar makna, ukuran/stroke konsisten, aksesibel, tidak karakter. |
| UI05 | Form | Field dan dropdown sesuai standar, keyboard/focus, validasi dan error berfungsi. |
| UI06 | PC/HP | Lebar konten sebanding lintas portal; viewport aktual dan browser relevan; tidak page overflow. |
| UI07 | Nav | Label/tujuan/role tetap, aktif benar, no flicker/re-render navbar/dock. |
| UI08 | Modal | Layer, close, drag/scroll/focus, safe area dan keyboard tidak merusak. |
| UI09 | Tabel | No/penanda, density/ukuran, alignment, akses data dan filter, aksi mudah. |
| UI10 | PDF/Excel | Actual file output, data sesuai filter, kop/margin/garis/ttd/teks, bukan gambar pecah. |
| ENG01 | CSS | Satu owner, no new !important, obsolete rules dihapus, computed style benar dan reset tidak meninggalkan override. |
| ENG02 | Lifecycle | DOM/action asli tetap; tidak duplicate handler, request atau remount global. |
| ENG03 | Data | Data dinamis benar, tidak nilai manual/fixture di live; tidak ubah transaksi/hak akses. |
| ENG04 | Regresi | Syntax + API + browser actual source, test yang relevan berhasil. |
| REL01 | Release | SHA, hasil CI, merge, deployment, marker dan verifikasi domain aktif; status jujur. |

Bila scope kecil, jalankan kasus relevan, bukan mengklaim seluruh checklist. Simpan bukti visual sebelum/sesudah dengan role/viewport sama jika tersedia. Untuk klaim kecepatan ukur request count/time-to-paint/input latency; jangan hanya mengandalkan animasi. Tidak ada screenshot/test dummy sebagai pengganti verifikasi user-facing.

## Pemeliharaan skill
Setiap koreksi yang jelas dan disepakati dicatat dalam project-decisions.md dengan tanggal dan scope, dan reference aturan yang terpengaruh diperbarui. Usulan belum disetujui diberi label PEDOMAN/PERLU VERIFIKASI; aturan yang diganti jangan dipakai lagi. Jangan memasukkan rincian pribadi, data warga, atau nilai transaksi aktual yang tidak diperlukan. Review sumber AGENTS dan current HEAD sebelum mengerjakan.
