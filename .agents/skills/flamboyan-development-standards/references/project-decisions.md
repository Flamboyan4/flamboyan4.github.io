# Keputusan proyek, sumber dan prioritas

Tanggal rangkuman 4 Desember 2026. Ini baseline berdasarkan instruksi repository AGENTS.md, percakapan pengguna yang dapat dipulihkan, dan kesepakatan yang tercatat dalam konteks proyek. Tidak mengklaim semua desain sudah benar-benar diterapkan. Untuk bentuk persis screenshot, buka acuan aslinya; deskripsi ini bukan pengganti gambar. Aturan finansial operasional tidak ditetapkan ulang di skill UI; lihat sumber aturan terbaru dan data asli jika tugas menyentuh transaksi.

## Keputusan yang perlu selalu dijaga
| Scope | Keputusan | Sumber waktu / status |
|---|---|---|
| Semua coding | Source asli, no demo/duplikasi/SPA iframe, shared nav, no CSS override/important, SVG, verifikasi | AGENTS.md 27 Nov 2026, WAJIB |
| Premium | Simple bukan teks kecil; hierarki, keterbacaan, keseimbangan, whitespace, kurangi nested cards/border | 1–3 Des, WAJIB |
| Warna | Putih, cerah hidup segar; Portal Utama Flamboyan Blue (#2451B8), Bank Sampah hijau daun/kuning aksi, Pembukuan bukan oranye | koreksi berulang Nov–Des, WAJIB |
| Sidebar PC | Konsisten ukuran/padding/icon/teks, fixed terhadap konten | 28 Nov dan 3 Des, WAJIB |
| Bottom nav | Superadmin Beranda–Bank Sampah–Input–Buku Kas–Superadmin; Buku Kas membuka beranda Pembukuan | 3 Des, WAJIB |
| Role publik | 2 bottom nav, Beranda dan Bank Sampah | 28 Nov, WAJIB |
| Navigasi bank | Anggota/pengelola sesuai role, pencairan icon tarik tunai, setoran kuning | Nov–3 Des, WAJIB |
| Field | Placeholder label hilang saat diisi, ukuran seragam, custom dropdown menempel bukan sheet/native | 26–30 Nov, 3 Des, WAJIB |
| Time picker | Custom pengalaman Android, bukan kembali native Android | 3 Des, WAJIB |
| Gulir atas HP | Hapus tombol scroll-up pada HP; mengganti kebijakan sebelumnya | 3 Des, WAJIB |
| Animasi | Awal muncul halus bertahap, jangan kedip; jangan animasikan ulang saat setiap refresh/card screenshot | 3 Des, PREFERENSI/WAJIB no flicker |
| Navbar | Ikon semantik sama di PC/HP; pemisah Rapat dari portal lain untuk mencegah salah klik | 2 Des, WAJIB |
| Beranda | Agenda di atas Arisan; bagian terpisah whitespace, judul ringkas, kartu saldo mobile banking, info arisan bulan ini/depan | 28 Nov–2 Des, WAJIB/PREFERENSI |
| Rincian keuangan | Nominal dominan, transaksi kiri, chart/donat kanan proporsional, scroll/next page, jangan terlalu memanjang | 26 Nov–2 Des, PREFERENSI |
| Proyek | Card template sesuai jenis penggalangan dana/kegiatan/pemesanan, terhubung otomatis ke sumber modul, bukan data manual; foto/dana/progres/tabel sesuai konfigurasi | 1–2 Des, WAJIB |
| Bank Sampah | Saldo anggota default tersembunyi, ikon mata tanpa latar; total belum dicairkan, saldo bisa dicairkan, saldo menunggu penjualan; publik belum terjual | Nov, WAJIB |
| Bank Sampah publik | Tabel setoran ringkas per jenis kode; No/keterangan kode/garis tepi, bukan laporan penjualan utama | Nov, WAJIB |
| Dokumentasi | Viewer/komentar ala IG/FB, notifikasi dapat membawa ke konten; thumbnail/feed dan multi upload sesuai fitur yang disetujui | Nov–Des, PREFERENSI/WAJIB fungsi |
| Superadmin | Kelola semua data sesuai izin, CRUD, modul terhubung, tabel No/dot; edit ringkas langsung/popup bila memang disetujui | Nov–3 Des, WAJIB |
| Pembukuan | Alur input lebih cepat, metode bayar/resi terjangkau, tidak mengubah kewajiban, dua kolom Pinjaman/Denda jika muat; desktop tab atas sejajar judul | 1–3 Des, WAJIB/PREFERENSI |
| Laporan | Margin normal, kop di luar margin isi, garis tipis, tanda tangan kanan bawah, teks tidak pecah, standar lintas portal | 1–2 Des, WAJIB |
| Share | Satu format domain utama /s/...; preview WA konten, bukan logo generik | 28 Nov, WAJIB |
| Builder | Workspace terpadu, real canvas, source asli dan no CSS growth; tidak mengubah transaksi | 4 Des, skill khusus |

## Konflik yang tidak boleh dihidupkan kembali
- Catatan desain lama yang menyebut Pembukuan oranye bukan persetujuan pengguna; pengguna secara eksplisit mengoreksi bahwa ia tidak pernah meminta warna itu.
- Catatan lama scroll-up di HP yang muncul saat aktivitas digantikan permintaan hapus 3 Des. Jangan otomatis berlaku pada tombol Pembayaran/Masukan; itu scope lain.
- Jangan mengubah Buku Kas menjadi Riwayat atau tujuan Batch Kas hanya untuk menyelesaikan bug navigasi.
- Native Android picker bukan solusi untuk permintaan custom time picker yang mirip Android.
- Tidak semua “premium” berarti warna pastel, font kecil, card dan border tambahan. Whitespace antarkelompok tidak berarti jarak tabel/transaksi besar.
- Dokumentasi awal desktop/HP sidebar tidak mengalahkan keputusan role-based sidebar yang lebih baru.
- Tidak menganggap contoh palet/angka ukuran dari usulan asisten sebagai token final. Ukur source dan lihat acuan. Nilai yang disetujui pengguna dapat ditetapkan di versi skill berikutnya.

## Sumber dan ruang lingkup
Sumber repository: AGENTS.md (instruksi tetap 27 Nov 2026), skill flamboyan-website-builder v1.0, dan riwayat percakapan proyek 16 Okt–4 Des 2026 yang dapat dirangkum. Acuan desain Appbrainy dan mobile banking adalah konsep yang disebut pengguna, bukan hasil audit pixel. Dokumentasi lama yang muncul dalam pencarian konteks tidak dibaca ulang penuh sebagai sumber final; konflik dikalahkan koreksi terbaru pengguna. Standar UI di sini menyimpan keputusan lintas chat; tidak mencatat setiap detail fitur, nilai finansial, atau setiap screenshot. Audit actual source sebelum perbaikan dan update skill jika ada keputusan yang lebih baru. Jika diminta standar ukuran pasti, audit lalu usulkan/konfirmasi, jangan mengklaim sudah disepakati.

## Log versi
v1.0 — 4 Des 2026: membakukan aturan desain dan coding yang sudah tercatat; menambah pedoman audit dan acceptance yang eksplisit sebagai rekomendasi teknis. Tidak ada perubahan runtime, database, UI atau workflow. Skill builder tetap terpisah, menggunakan aturan umum ini.

## Keputusan Keuangan Pribadi — 6 Desember 2026
- Navigasi aktif sudah menandai halaman; tidak ada judul halaman generik berulang di atas konten. Pertahankan judul kelompok informasi dan subtab yang diperlukan.
- Kontrol sembunyikan saldo hanya berada dekat saldo Beranda; halaman detail yang sengaja dibuka menampilkan nominal agar bisa langsung dibaca. Beranda tetap default tersembunyi dan kembali menggunakan pilihan privasi Beranda. Ini bukan pengamanan akses; autentikasi akun tetap berlaku.
- Saldo dompet adalah akumulasi hingga saat ini, bukan saldo yang direset bulanan. Periode bulan hanya melekat pada arus kas, anggaran, proyeksi dan laporan terkait. Label periode tidak boleh memberi kesan bahwa total saldo dibatasi bulan.

## Keputusan UI Transaksi Pribadi — 6 Desember 2026
- Nominal utama adalah angka yang dapat langsung diketik di latar putih, tanpa kotak, outline maupun shadow ketika fokus. Caret dan perubahan warna label menunjukkan fokus; input lain tetap memiliki indikator fokus yang aksesibel.
- Jenis transaksi memakai tab garis aktif tanpa blok warna. Riwayat dan Favorit & rutin adalah akses sekunder; tidak perlu dua baris tab yang bersaing pada form pencatatan. Dompet dan tanggal sejajar bila ruang memadai, kategori/catatan lebar penuh, ikon SVG menunjukkan fungsi field. Detail pembelian dan pintasan tetap tersedia tanpa mendominasi form. Navigasi SPA tidak menggambar ulang shell/data saat pindah menu.

## Penyederhanaan alur Keuangan Pribadi — 6 Desember 2026
- Favorit satu daftar di Transaksi; tambah dari ikon bintang di Riwayat. Tidak ada pengaturan pintasan di Catat. Pengingat rutin hanya dibuat dan dikelola melalui pusat lonceng, termasuk saran pola berulang. Catat tidak membuat pengingat implisit.
- Form Catat berisi nominal tanpa outline, dompet, tanggal, kategori, catatan, satu detail opsional. Mutasi satu sumber laporan transaksi; analisis tidak mengulang tabel bulanan. Pertahankan data lama, akses akun, aturan keuangan, sinkronisasi, SPA.

## Form pencatatan murni — 6 Desember 2026
- Halaman Transaksi hanya untuk input; Riwayat diakses melalui Beranda dan Favorit melalui Riwayat. Tidak ada tombol sekunder di form. Keterangan tunggal menjadi kategori catatan; tidak ada catatan tambahan, prioritas, rincian produk atau pengaturan saat input biasa. Data lama dipertahankan. Nominal tetap tanpa outline.
- Jika hanya satu dompet aktif, otomatis digunakan dan tampil sebagai informasi biasa tanpa dropdown. Transfer antar-dompet hanya tersedia jika minimal dua dompet aktif, dengan tujuan berbeda dari asal. Tujuan tidak boleh sama dengan asal pada UI maupun validasi. Transfer adalah pencatatan perpindahan saldo sendiri, bukan pengiriman uang.

## Koreksi komposisi form — 6 Desember 2026
- Kategori tetap merupakan struktur laporan; keterangan opsional satu field terpisah. Tidak ada detail tambahan, panel favorit, riwayat atau pengaturan pada form. Nominal rupiah memakai pemisah ribuan saat mengetik, tanpa outline, border atau shadow. Prefix Rp dan angka satu ukuran, lebar angka mengikuti isi. Satu dompet tetap ditampilkan pada field Dompet dengan ikon dan nama, sejajar Tanggal, tanpa dropdown (dikoreksi 6 Desember 2026). Transfer memakai pasangan Dari/Ke yang berbeda. Aksi input baru dan pergantian jenis membersihkan isian lama; perpindahan menu biasa tidak menghapus draf. Satu grid utama untuk seluruh ukuran layar, tanpa aturan bertumpuk.

## Alur transaksi yang disetujui — 6 Desember 2026
- Desktop: Pencatatan kiri, Riwayat kanan; HP: dua tab Pencatatan/Riwayat. Satu form, nominal tanpa outline dan tombol Pengeluaran/Pemasukan di bawah angka, bukan tab jenis. Kategori dropdown per jenis; kategori baru dari isian tersimpan melalui riwayat setelah transaksi berhasil, kelola kategori via ikon kecil (arsip tidak mengubah transaksi lama). Dompet/tanggal selalu sejajar; satu dompet otomatis dipilih tetapi tetap terlihat sebagai field statis berikon tanpa chevron/dropdown. Tambah rincian tetap di baris berikutnya pada semua kondisi (koreksi terakhir pengguna 6 Desember 2026; menggantikan susunan tanggal/rincian sejajar). Rincian opsional di dialog. Favorit hanya bintang pada baris riwayat dan filter bintang, bukan halaman sendiri. Pindah saldo di Dompet, bukan jenis pada form pencatatan. Semua perpindahan SPA, tidak membuat ulang shell.

## Koreksi analisis dan penerimaan desain — 6 Desember 2026 (WAJIB)
- Jangan menyamakan menyembunyikan interaksi dengan menyembunyikan informasi. Dompet pada Pencatatan wajib terlihat pada kondisi satu maupun banyak dompet; hanya mekanisme pemilihan yang berubah. Field tetap pada posisi dan ukuran yang sama, sejajar dengan tanggal. Rincian berada di bawah pasangan tersebut.
- Audit berdasarkan checklist perbandingan elemen desain disetujui vs hasil aktual, bukan kesimpulan estetika generik. Validasi setiap state data yang mengubah tampilan; cek komposisi HP dan PC. Ketentuan terakhir mengalahkan keputusan lama yang menyebut satu dompet tanpa field atau tanggal sejajar rincian.

- Riwayat (koreksi 6 Desember 2026): filter Favorit dan periode berada bersama di kanan heading Riwayat (HP: di baris kontrol riwayat, bukan di field pencarian). Pencarian memakai seluruh lebar kolom di baris berikutnya; ikon bintang tiap transaksi tetap untuk menandai/membatalkan favorit. Filter bulan tidak mengubah data. Jangan memindahkan kontrol filter ke samping atau dalam pencarian.

## Perapian Dompet dan input pribadi — 6 Desember 2026
- Aksi Pindah saldo dan Tambah dompet sejajar sebelum judul Daftar dompet, dengan satu aksi utama. Daftar dompet satu baris: ikon, nama/jenis, saldo dan satu menu aksi (edit, utama, urutan, arsip/aktifkan). Jangan menghilangkan operasi lama. Tambah/edit melalui dialog, bukan form inline; saldo awal berformat rupiah dan tidak dapat mengubah saldo awal historis yang telah disimpan. Fokus input biasa hanya border aksen 1 px, tanpa outline ganda/glow; fokus keyboard non-input tetap terlihat. Dialog menyesuaikan visual viewport saat keyboard muncul. Fitur ruang keluarga ditunda.

## Beranda Keuangan Pribadi — 6 Desember 2026
- Beranda bukan duplikat laporan: ringkasan saldo dan arus kas, tombol pencatatan, kebutuhan mendatang/saldo bebas estimasi, donat pengeluaran aktual bulan ini dengan nominal dan persentase kategori, serta dua kelompok progres rencana (anggaran dan target tabungan). Tampilkan maksimal dua item per kelompok rencana, akses rincian ke Laporan. Keadaan kosong dan nominal disembunyikan harus jelas; jangan mengarang data atau menampilkan progress yang membocorkan nominal pada kondisi privasi. HP: analisis/rencana sebelum daftar aktivitas, PC: transaksi/dompet kiri dan analisis/rencana kanan. Seluruh fungsi lama tetap tersedia.

- Navbar Keuangan Pribadi (6 Desember 2026): kiri avatar akun (foto profil atau inisial) dan sapaan Halo, [nama pendek]; kanan lonceng notifikasi lalu ikon keluar menuju Portal Utama tanpa logout. Tidak ada ikon rumah atau tautan portal redundan. Gunakan identitas sesi terverifikasi; jangan tampilkan nama pengguna lain atau menebak sapaan gender. Pak Heri adalah sapaan khusus yang pengguna minta untuk nama profil Heri Juwandi/Heri. Saat sesi terkunci bersihkan identitas; gagal muat profil tidak boleh menghambat pencatatan.

## Beranda premium berbasis acuan mobile — 6 Desember 2026
- Acuan visual yang disetujui: header avatar/sapaan dan saldo menyatu dengan teal, panel konten berlatar abu-biru muda dan kartu putih beradius, empat akses cepat SVG berwarna (pemasukan hijau, pengeluaran jingga, pindah saldo biru, rencana ungu), kartu dompet berwarna 2 kolom, donat dengan total di tengah dan legenda nominal/persentase, progres anggaran/target. Pindah saldo hanya tersedia jika dua dompet aktif. Pertahankan kebutuhan mendatang, estimasi saldo bebas, transaksi terakhir, privasi saldo dan akses laporan. Desktop responsif 2 kolom; HP urutan dompet, pengeluaran, rencana, transaksi terakhir. Header teal hanya di Beranda, route lain putih. Ini menggantikan urutan/prioritas visual Beranda sebelumnya, bukan mengubah model data.

- Beranda: kebutuhan mendatang dan estimasi saldo bebas langsung setelah akses cepat, sebelum Dompet saya. Variasi warna kartu dompet otomatis berdasar jenis/warna yang tersedia (tanpa migrasi nilai saldo atau warna tersimpan); warna nondefault pilihan pengguna diprioritaskan dan dompet baru disarankan warna belum terpakai. SPA HP Keuangan Pribadi mengikuti prinsip shell Flamboyan: viewport tetap, header dan dock persisten di luar main yang bergulir, overscroll dokumen none, konten contain, scroll reset ke main saat pindah route, tanpa pull-to-refresh; desktop tetap rail/sidebar. Jangan melemahkan verifikasi sesi dan proteksi data saat navigasi keluar.

- Beranda (koreksi 6 Desember 2026): Dompet Saya berupa satu jalur carousel horizontal; dua kartu terlihat jika tersedia, dompet tambahan tidak menambah baris. Swipe HP, kontrol panah ketika overflow, tanpa menggeser seluruh halaman. Transaksi Terakhir berada sebelum Rencana Keuangan. Desktop menggunakan grid dua kolom dengan urutan baris Dompet/Pengeluaran lalu Transaksi/Rencana, HP mengikuti urutan DOM. Pertahankan privasi, saldo, data dan posisi scroll saat perbaruan saldo.

## Redesain Laporan pribadi — 6 Desember 2026
- Acuan visual: Monarch Money (donat kategori), Copilot Money (perbandingan periode), Wallet BudgetBakers (anggaran dan proyeksi); tetap identitas teal dan kartu putih Beranda. Empat tab Mutasi, Analisis, Rencana, Kekayaan tetap utuh. Mutasi: filter periode/dompet, saldo akhir dan arus kas, visual pemasukan/pengeluaran dari model statement, tabel lengkap PC dan daftar ringkas HP, ekspor Excel/PDF tanpa perubahan data. Analisis: donat aktual periode terpilih + perbandingan hanya jika cakupan cukup; Rencana: kelompok proyeksi/kalender/anggaran/target; Kekayaan: ringkasan dan komposisi aset/kewajiban. Grafik tidak mengarang nilai dan mengikuti privasi. Tidak mengubah perhitungan maupun akses akun.

## Desain PDF administrasi Bank Sampah — 8 Desember 2026 (disetujui)
- Acuan: Laporan-Bank-Sampah-Revisi.pdf dan Rincian-Keuangan-Revisi.pdf. Khusus laporan administrasi Bank Sampah: A4 portrait, margin isi 14 mm sesuai proporsi acuan, judul kiri, kop Bank Sampah hijau dengan logo resmi, ringkasan nominal rata tengah, bagian bernomor, kelompok kepala tabel hijau tua/putih, subheader dan total hijau muda, badan putih, garis horizontal hitam tipis dan garis vertikal hanya batas kelompok penimbangan. Nama rata kiri, rumah dan semua nominal/angka rata tengah. Kotak abu-abu kecil untuk sel kosong, bukan strip. Rumah kolom tersendiri. Komposisi donat dan kontribusi batang berdampingan jika muat, semua kategori/warga tanpa Lainnya; jika data panjang, halaman lanjutan. Keuangan pada halaman tersendiri hanya bila ada transaksi yang dipilih. Pertahankan filter batal, saldo dan jejak audit; PDF teks dan vektor.

- Perluasan standar PDF Bank Sampah 8 Desember 2026: desain administrasi yang disetujui menjadi acuan untuk PDF setoran per warga dan tabungan anggota; tabel tanggal tanpa kolom rumah yang redundan, angka rata tengah, kotak penanda kosong, analisis setoran per tanggal. Tombol PDF Keuangan khusus pada halaman Laporan menggunakan periode/filter batal yang sama; bagian kosong tidak dicetak. Standar juga berlaku untuk pengembangan PDF publik berikutnya; jangan mengubah cakupan data publik atau hak akses.

- Laporan Resmi Bank Sampah, koreksi 8 Des 2026: filter data wajib bubble terjangkar, tidak mengembang di alur halaman. Hindari panel tetap tinggi/scroll internal tersembunyi serta layout periode yang menghasilkan tombol Data sendirian di baris kosong. Redesain toolbar dan kas mengikuti kebutuhan ruang PC/HP tanpa mengubah filter, hak akses atau ekspor.


## 8 Desember 2026 — koreksi UI lanjutan
WAJIB seluruh portal: tidak ada tombol duplikat untuk aksi yang sama; penempatan kontrol mengikuti urutan kerja dan ergonomi pengguna. Pemilik menolak tampilan laporan Bank Sampah dua panel kontrol/saldo yang melebar dan tidak seimbang. Butir kedelapan adalah penolakan atas tampilan yang diperlihatkan, bukan spesifikasi teknis baru. Pertahankan akses seluruh fungsi laporan.

- Koreksi 8 Desember 2026 (WAJIB): tidak memakai label 'Rentang bulan' lagi. Pemilihan periode (satu/beberapa bulan) terpisah dari filter data dan berada di pemilih bulan. Bubble jenis data memakai checkbox polos rapat, tanpa blok hijau per opsi atau tombol Selesai jika perubahan langsung berlaku. Ukuran field dan ringkasan mengikuti kebutuhan isi; grafik satu titik menggunakan ringkasan, bukan area grafik besar.

- Koreksi lebar 8 Desember 2026 (WAJIB): Beranda pengelola menjadi acuan batas kiri/kanan konten desktop. Semua halaman pengelola Bank Sampah (termasuk Saldo Warga dan Laporan kedua tab) memakai frame yang sama, `--f4-content-max`, dan tidak memakai batas halaman khusus. Lebar komponen di dalam frame tetap proporsional terhadap isi; bukan kewajiban menarik kartu, field atau tombol hingga memenuhi frame.

- Koreksi Laporan Bank Sampah 8 Desember 2026 (WAJIB): dua bulan sejajar dengan teks `s.d`, tanpa label di atas field; tombol filter ikon funnel saja, tanpa tombol muat ulang di kedua tab. Ringkasan periode dibungkus panel ringan. Dropdown bersama tidak boleh membuka ke atas, termasuk saat ruang bawah kurang: pendekkan area pilihan dengan scroll internal atau scroll halaman/geser dialog untuk memberi ruang. Ketentuan ini menggantikan aturan flip ke atas.

- Audit dan penerapan 8 Desember 2026 (khusus Laporan Bank Sampah): skala bersama untuk Laporan Resmi dan Analisis Setoran, judul 24, panel 18, subjudul 16, body/field mengikuti token 14, pendukung 12, KPI 22, saldo utama 32 CSS px. Kontrol primer 44, sekunder 36, jarak kontrol 8, panel 16, radius mengikuti token. Jangan kecilkan font semata untuk HP; panel mengikuti isi, daftar panjang scroll internal. Lebar frame Beranda tetap. Ukuran ini baseline modul yang dapat diperbaiki setelah validasi visual, bukan mengubah portal lain.

- Pembukuan 8 Desember 2026: setelah input Kas, Denda (catat/bayar), Talangan dan Pinjaman (buat/angsuran) berhasil, buka popup resi transaksi menggunakan respons write sukses dan snapshot input; pencatatan denda belum bayar tidak boleh disebut bukti pelunasan. Pesan simpan inline hanya selama request; error dapat dibaca dan dibersihkan saat pindah tab/mode. Jarak field ringkas, tanpa space-y bertumpuk dengan grid gap. Jangan ubah transaksi atau API untuk membuat resi.

- Koreksi grid Analisis Bank Sampah — 8 Desember 2026 (WAJIB): gunakan satu grid induk bersama `.f4-grid` dengan 12 track dan gutter token `--f4-grid-gap`, bukan grid terpisah yang diatur per panel. Ringkasan penuh dengan 4 KPI masing-masing span 3; Tren Setoran dan Jenis Sampah masing-masing span 6 dalam satu baris, Peringkat Warga dan Rincian masing-masing span 6 pada baris berikutnya. Pada viewport sempit KPI span 6 dan panel span penuh. Struktur tidak berubah menurut jumlah data; satu periode tetap satu batang. Kontrol berlebar sesuai isi, reset sejajar filter. Jangan memaksakan tinggi daftar kosong agar sama dengan daftar panjang.

- Agenda publik, 8 Desember 2026: Arisan Warga default 19.00 WIB di kediaman tuan rumah dari jadwal Arisan; Penimbangan Bank Sampah default 09.00 WIB di Bank Sampah A6/08. Jam/lokasi khusus pada data manual mengalahkan default. Agenda pada tanggal yang sama diurutkan berdasarkan menit waktu, yang belum diketahui di akhir. Ekspor gambar memberi label Waktu dan Lokasi; gunakan Menyusul bila benar-benar tidak ada data. Jangan mengarang jam/lokasi kategori lain atau mengubah tanggal/status/deskripsi sumber.

- Koreksi pemilik 9 Desember 2026 (WAJIB): seluruh laman Bank Sampah untuk pengelola, anggota, dan publik menggunakan garis kiri/kanan frame Beranda desktop (`--f4-content-max`, default 1008px). Tidak ada max-width halaman khusus 1160/1200/760px atau margin kiri khusus. Form boleh lebih pendek di dalam frame. Panel riwayat dan pencairan kosong mengikuti isi; daftar panjang memakai batas maksimum dan scroll internal, bukan tinggi minimum tetap. Judul, field, gap, dan panel menggunakan token bersama; pertahankan alur, akses dan data asli.

## 9 Desember 2026 — Flamboyan 4 Color System v1.0 (WAJIB)
Keputusan pemilik: Portal Utama Flamboyan Blue #2451B8 menggantikan indigo. Palet semantik bersama: merah #E00924, Emerald Green #07875E, Sunshine Yellow #FFCF00. Background putih #FFFFFF; ink #192B46; border #E2E8F0. Gunakan token fungsi di direct-shell.css (--f4-color-*), bukan warna baru per komponen. Blue hover #1C4094, active #183575, accent #537ED7, soft #F2F6FF, line #DFE9FC. Red hover #BF071E, active #9E061B, accent #F6324A, soft #FFF3F5, line #FFC7CF, on-dark #FFDAE0. Green hover #066F4E, active #07593F, accent #32B987, soft #EFFAF5. Yellow hover #FFDC35, active #FDC010, accent #FFE76B, soft #FFFDF0; dilarang mustard/kuning kecokelatan dan teks putih di kuning. Gunakan ink gelap pada tombol kuning. Warna terang hanya aksen; netral dominan, tidak otomatis memberi gradasi/badge/kotak berwarna. Blue untuk identitas/aksi utama, green untuk pemasukan/berhasil, red untuk pengeluaran/error/destruktif, yellow perhatian/aksi khusus, sertai label atau SVG. Putih di blue, red, green utama lolos kontras 4.5:1; teks gelap di yellow. Pertahankan tema hijau daun/teal Bank Sampah dan teal Pribadi; aksen UI lama ungu Portal Utama, Pembukuan dan Superadmin mengikuti Flamboyan Blue sesuai koreksi konsistensi pemilik. Website Studio menggunakan default Portal Utama baru, konfigurasi desain tersimpan dan hak akses tidak diubah. Jangan mengganti warna aset foto/logo/dokumen atau kategori data secara serampangan.

- Koreksi Beranda 9 Desember 2026 (WAJIB): nominal Masuk/Keluar lebih besar dan vertikal di tengah; rapatkan frame kas tanpa mengubah saldo/periode/tabel. Agenda desktop memakai ikon SVG kategori sebagaimana laman Agenda dan meta waktu/lokasi hanya bila tersedia. Seluruh CTA kartu projek satu gaya dan ikon chevron; tujuan Instagram tetap. Dana Masuk jersey menggunakan Emerald Green #07875E dan teks putih. Feed Cerita Warga PC/HP menempatkan avatar, nama uploader dan tanggal di atas foto/carousel; judul, interaksi dan komentar setelah media. Tidak mengubah data dan tidak menambah CSS override.


## E-statement anggota Bank Sampah — 9 Desember 2026 (disetujui)
- Acuan screenshot e-statement pilihan pemilik: kop ringkas dengan logo dan nomor dokumen, judul Statement tabungan, identitas dan periode tiga kolom, saldo awal/masuk/dicairkan/koreksi/saldo akhir satu baris, riwayat tabungan dan setoran sampah (kg) terpisah, nomor urut, kode jenis dan jumlah, status serta estimasi terpisah dari saldo sah. Nominal rata kanan, koreksi negatif merah, status belum terjual kuning kecokelatan, tabel putih garis horizontal tipis, footer Humas Flamboyan 4, waktu cetak dan halaman tanpa ruang tanda tangan, PDF teks asli A4 portrait dengan header tabel berulang. Ini mengganti desain administrasi untuk PDF anggota saja; pengelola/publik tetap. Laporan anggota adalah aksi Cetak laporan di Tabungan dan Riwayat, bukan menu tersendiri. Saldo awal/akhir dihitung dari ledger lengkap pada periode pilihan, bukan estimasi setoran.


## Kontrol grafik anggota — 9 Desember 2026, warna direvisi 22 Desember
- Gunakan token biru portal untuk kontrol dan pertahankan warna tiap kategori sampah. Kg/Rp harus ringkas, tanpa bayangan, dengan tinggi optik seimbang dropdown; desktop 32 px dan mobile 36 px sebagai implementasi awal, bukan ukuran universal. Konsolidasikan deklarasi pemilik, pertahankan fungsi filter dan chart.


## Rilis SPA dan ikon Riwayat — 9 Desember 2026 (koreksi)
- Satu marker `data-f4-release` identik untuk seluruh entry point SPA. Perubahan khusus portal tetap harus menyelaraskan marker seluruh entry point agar pemeriksa update dan navigasi SPA tidak memicu reload berulang. Auto-update hanya untuk marker baru yang konsisten pada root dan route aktif; focus/visibility kembali hanya memeriksa latar belakang, bukan gesture reload. Update nyata tetap menunggu idle dan guard formulir/transaksi. Jangan memakai perubahan isi HTML sebagai pemicu reload jika versi sama.
- Ikon Riwayat Bank Sampah: SVG jam dengan panah berputar sesuai aksi cepat; Agenda tetap ikon waktu biasa. Terapkan pada sidebar dan drawer yang menggunakan registry Riwayat.


## Riwayat anggota Bank Sampah — 9 Desember 2026 (disetujui)
- Acuan screenshot Claude: judul Riwayat transaksi dengan satu tombol Unduh statement di kanan, tab Semua/Setoran/Pencairan/Saldo masuk, Aktivitas dan dropdown periode, kelompok tanggal, daftar tanpa kartu dengan garis tipis, ikon kecil, judul/nominal 16 px dan keterangan/saldo/tanggal/tab/tombol 14 px di PC maupun HP, judul 24/22 px, Aktivitas 18 px. Koreksi negatif merah, pemasukan hijau, setoran berat dan estimasi terpisah. Rincian setoran dan resi via dialog PC/bottom sheet HP. Lebar maksimum 720 px di tengah konten PC, HP mengikuti gutter asli; sidebar/navbar dan dashboard lain tetap. Prinsip baru: konsistensi frame utama tidak memaksa lebar isi halaman sama; tampilan satu informasi harus mengikuti keterbacaan.


## Pencairan anggota — 9 Desember 2026 (koreksi)
- Tahap input nominal harus diupayakan terlihat utuh dalam satu viewport desktop, termasuk tombol Lanjutkan; padatkan whitespace, bukan font atau area sentuh keypad. Pilihan nominal cepat (10.000, 25.000, 50.000, Semua) tepat di tengah terhadap nominal/keypad, lebar mengikuti isi. Pada viewport kecil atau zoom besar tetap boleh scroll alami; jangan memotong isi. Pertahankan validasi saldo, status disabled dan alur konfirmasi.


## Warna semantik Portal Utama dan Bank Sampah — 9 Desember 2026
- Pemasukan/hasil positif/lunas memakai token Emerald Green #07875E; pengeluaran/koreksi negatif/sisa kekurangan memakai merah #E00924; label status DP/Produksi memakai turunan kuning dengan teks gelap terbaca. Badge kategori memakai soft background dan turunan teks gelap sesuai warna semantik. Pada kartu berlatar biru, nilai negatif memakai merah terang yang cukup kontras. Legenda kalender: label netral seragam; titik kegiatan biru, kerja bakti kuning, bank sampah hijau. Bank Sampah: sidebar, profil, kartu saldo, quick actions, toggle aktif mengambil primer yang sama, termasuk jika Studio mengatur warna khusus; migrasikan nilai lama #087c6c hanya bila persis nilai default lama. Warna seri grafik dan logo tetap.


## Template kartu projek — 9 Desember 2026 (disetujui)
- Urutan projek tetap mengikuti sort_order yang tersimpan; jangan mengurutkan ulang berdasarkan template. Struktur kartu konsisten: header judul/ikon/status/bagikan, banner dengan rasio sama, capaian dan batang, keterangan singkat, garis pemisah, dua indikator ringkas, tombol Lihat detail. Angka dan judul utama kontras 15–16 px, teks pendukung sekitar 14 px; gunakan Flamboyan Blue untuk batang dan aksi di Portal Utama, nominal netral, tanpa kotak hijau dana masuk Jersey. Instagram mempertahankan preview dan aksi khusus. Renderer dan CSS asli digunakan bersama beranda, dialog rincian dan pratinjau editor.
- Jersey: lunas dari total pesanan dan persentase, jumlah DP/cicil, pemesan, dana masuk sesuai izin. Gapura: dana terkumpul dan persentase terhadap target, sumber dana, target dan kekurangan. Bank Sampah untuk pilihan seluruh modul: ringkasan seluruh program, bukan progres pembangunan atau tabungan anggota; berat tercatat, jumlah jenis, komposisi berat, jenis dominan, jumlah setoran, estimasi belum terjual hanya jika sesi berhak, jika tidak tampilkan berat belum terjual. Data dari API agregat dan laporan yang sudah ada; data gagal dimuat tidak diganti angka palsu. Aksi ringkasan Bank Sampah menuju portal Bank Sampah; pilihan kegiatan spesifik tetap memakai detail kegiatan. Simpan kompatibilitas konfigurasi lama bank-progress. Tidak ada perubahan urutan, data, database, maupun akses server.


## Koreksi alignment kartu projek — 9 Desember 2026 (WAJIB)
- Jangan hanya menyamakan tinggi luar kartu. Header, awal/akhir banner, baris capaian, diagram, keterangan, separator, ringkasan dua kolom, dan tombol Jersey/Gapura/Bank Sampah harus sejajar pada desktop. Header punya slot dua baris seragam; status Penggalangan Dana boleh diringkas menjadi Penggalangan (teks lengkap tetap tersedia). Padatkan spacing dan tinggi banner, jangan mengorbankan font: 15–16 px utama, 14 px pendukung. Keterangan panjang dipadatkan pada desktop dengan teks lengkap pada title; mobile boleh membungkus sesuai ruang. Diagram komposisi Bank Sampah harus memakai palet jenis sampah beragam yang sudah digunakan di portal Bank Sampah, bukan deretan biru; progres target Jersey/Gapura tetap biru. Instagram tetap format khusus, tombol tetap sejajar. Urutan dan sumber data tidak diubah. Uji layout Chromium terisolasi dengan CSS komponen dan data contoh pada konten 1008 px: tinggi sekitar 380 px, seluruh baris yang dibandingkan sejajar, tiga teks capaian tidak terpotong. Bukan bukti produksi.


## Kartu Instagram RUMI — 9 Desember 2026
- Kartu terhubung Instagram tetap memakai profil/postingan resmi dan tombol Kunjungi Instagram, tanpa angka atau diagram buatan. Header mengikuti ikon Flamboyan Blue. Preview memanfaatkan ruang tersedia di antara header dan tombol dengan flex grow, tinggi minimum 220 px, skala desktop 0,8 dan mobile sekitar 0,714, sehingga iframe tidak lagi berhenti pada tinggi tetap 192 px. Preview editor dan beranda memakai CSS pemilik yang sama. Tampilan internal Instagram tetap ditentukan penyedia; tidak mengubah urutan, data atau kartu projek lainnya.


## Kartu Instagram: foto dahulu — 9 Desember 2026 (koreksi pemilik)
- Foto feed di bagian atas, nama akun dan tautan profil di bawah, tombol Kunjungi Instagram tetap di bawah. Jangan tampilkan jumlah pengikut/posting atau biodata di atas foto. Karena embed resmi profil tidak menyediakan pemisahan DOM lintas origin, implementasi sementara menggunakan viewport crop pada embed yang sama (offset berdasarkan screenshot, bukan API media). Identitas akun bawah dirender dari username yang terkonfigurasi, tidak mengarang statistik. Crop perlu verifikasi nyata lintas ukuran/keadaan embed, dan foto manual tetap opsi; solusi feed native memerlukan koneksi API media berizin. Urutan projek dan struktur kartu lain tetap.


## Ringkasan Gapura publik — 9 Desember 2026 (disetujui)
- Kartu Gapura dengan sumber saldo seluruh Kas Lorong menampilkan dana terkumpul, persentase, target dan kekurangan pada pengunjung publik maupun login. Gunakan endpoint agregat publik `/api/v2/public/portal/cash-summary`, tanpa cookie, bukan endpoint jurnal privat. Jika gagal, tampilkan nominal tidak tersedia, bukan angka nol palsu. Pengecualian hanya untuk Gapura dengan sumber saldo total; akses keuangan projek lainnya, riwayat transaksi dan backend tetap.

- Koreksi: izin ringkasan publik Gapura harus mengenali judul Gapura yang dinormalisasi juga ketika linked_key=project; tidak hanya hasil projectModule. Tetap wajib finance_source total dan tipe kas/penggalangan. Tidak memberi izin pada kategori, projek lain, atau sumber none.


## Beranda publik Bank Sampah — 9 Desember 2026 (revisi)
- Satu tombol kembali ke atas dari shell permanen (posisi di samping QRIS); hapus tombol lokal Bank Sampah. Hero Cara menyetor menuju langkah penyetoran; Ringkasan setoran menuju transparansi publik, bukan laporan anggota. Susun Cara menyetor tiga langkah mendatar di desktop, vertikal di HP, lalu jenis sampah diterima pada section sendiri tanpa tinggi dipaksa. Tiga metrik publik: label di atas angka, ukuran konsisten, tanpa perlakuan pertama yang berbeda. Tren publik baru memakai diagram batang hijau solid ketika tersedia minimal tiga periode pada pilihan aktif; kurang dari tiga menampilkan berat per periode dan keterangan. Warna jenis tetap berdasarkan nama ternormalisasi, satu fungsi bersama pada shell yang dipakai komposisi publik, tabungan anggota, analisis pengelola, laporan per warga, dan kartu projek. Kardus teal, Botol Aqua bodong hijau, Gelas plastik bersih kuning, Aluminium kaleng cyan, Gabruk oranye koral; nama baru mendapat warna deterministik. Jangan mengubah data, harga, atau akses. Verifikasi visual produksi masih diperlukan.

- 9 Desember 2026 — Setoran Bank Sampah: lebar dropdown nama anggota harus sama dengan dropdown jenis sampah; tanggal lebih pendek dan proporsional. Hindari slot kosong pada setoran milik Bank. Implementasi saat ini menempatkan tanggal sejajar judul Rincian sampah pada mode Bank, menggunakan track yang sama dengan mode Warga. Tidak menambahkan input pemasukan kas hanya untuk mengisi ruang; pencatatan stok dan kas tetap berbeda.

## 10 Desember 2026 — scrollbar global (WAJIB)
Semua area scroll pada website, horizontal maupun vertikal, desktop maupun HP, tidak menampilkan batang scrollbar. Scroll tetap berfungsi melalui wheel, trackpad, swipe, keyboard dan fokus. Berlaku juga untuk tabel, modal, bottom sheet, sidebar, dropdown dan carousel; jangan mengembalikan scrollbar tipis/berwarna.

- Pembukuan 10 Desember 2026 — Laporan Setoran RT: talangan iuran yang sudah dicatat sebagai pendanaan setoran masuk sesuai siklus tanggal talangan, dengan komponen Iuran Bulanan/Kebersihan yang terverifikasi. Tidak ada label, catatan internal, kolom atau penanda khusus talangan pada laporan maupun cetak. Penggantian yang terkait tidak dihitung kembali sebagai setoran RT; jangan mengubah status kewajiban warga atau jurnal kas hanya untuk memenuhi laporan. Komponen historis yang tidak cocok harus diperiksa, tidak boleh ditebak.


## Keputusan 15 Desember 2026 — Ikon silang global
WAJIB — 15 Desember 2026: setiap ikon silang (X) untuk menutup atau membatalkan tampilan harus berupa SVG polos, tanpa kotak, lingkaran latar, border, atau bayangan pada keadaan normal. Berlaku tanpa pengecualian di semua portal, akun/role, modal, bottom sheet, panel, popup, notifikasi, viewer media, dan preview laporan/PDF, pada PC maupun HP. Area klik/sentuh tetap memadai (target 44×44 CSS px bila ruang memungkinkan), warna mengikuti tema dan kontras latar; focus-visible tetap jelas untuk keyboard. Jangan mengubah tombol Batal/Simpan bertulisan, tombol hapus data, atau panah navigasi. Perbaiki style di sumber komponen, bukan tumpukan CSS override atau !important.

## Koreksi merah antarmuka — 18 Desember 2026
Pemilik meminta merah yang lebih tegas tanpa semburat oranye. Implementasi saat ini memakai #E00924 untuk pengeluaran, kesalahan, notifikasi merah dan aksi hapus. Gunakan token merah bersama di portal dan --negative di Keuangan Pribadi. Pertahankan warna peringatan, kategori grafik, logo dan dokumen cetak.

## 20 Desember 2026 — Tampilan aplikasi HP (PWA)
- Disetujui: satu PWA Flamboyan 4 dengan display `standalone`, ikon resmi dan ruang layar tanpa toolbar browser saat dibuka dari layar utama. URL/route tetap, menu bawah dan navbar SPA tetap permanen, mengikuti viewport dinamis Android dan safe area standalone yang sudah dimiliki shell. Jangan memaksa fullscreen dari browser atau mengubah navigasi menjadi menu yang hilang saat scroll.
- Mode browser tetap tersedia. Pemasangan memakai menu browser, tanpa banner atau kontrol duplikat. Akses online tetap diperlukan; jangan menambahkan service worker/cache offline untuk halaman/data warga, keuangan, atau autentikasi hanya demi pemasangan PWA.


## 20 Desember 2026 — tampilan layar laporan Kas Warga
- HP: rincian transaksi dua baris, uraian satu baris dengan elipsis jika panjang dan nominal rata kanan; tanggal di bawah uraian serta label Debit/Kredit di bawah nominal. Nomor urut dan saldo berjalan tidak tampil di HP; saldo ada pada ringkasan. Jangan mengubah perhitungan, data, ataupun kolom laporan desktop/print/PDF. Rekap bulanan disajikan sebagai tabel ringkas satu baris per bulan, bukan kartu berulang.

## 20 Desember 2026 — aksi laporan, resi, dan edit Pembukuan
- Muat laporan dan unduh PDF dari ikon di header, bersebelahan dengan riwayat pada HP; PDF laporan tetap tersedia.
- Resi iuran dan transaksi Pembukuan: pratinjau layar penuh di HP, hanya aksi Bagikan Resi dan Unduh JPG sebagai teks berikon; tidak ada PDF resi. Isi JPG tetap. Resi Bank Sampah tidak berubah.
- Edit pembayaran iuran: satu tombol Simpan di tengah setelah isian, tanpa Batal terpisah; silang di header tetap menutup, izin dan proses penyimpanan tidak berubah.

## 20 Desember 2026 — QRIS dan Saran hanya di Portal Utama
- Tombol mengambang QRIS/Bayar dan Saran hanya tampil pada Portal Utama (route portal), untuk semua akun termasuk publik. Tidak tampil di Pembukuan, Bank Sampah, Superadmin, Keuangan Pribadi, maupun laman terpisah lainnya. Sembunyikan langsung saat SPA berpindah portal dan kembalikan saat kembali ke Portal Utama; dialog yang sedang terbuka ditutup. Akses dan data pembayaran/saran tidak berubah. Kontrol kembali ke atas desktop tidak dihapus; standar HP tetap.

## 20 Desember 2026 — area sistem HP dan urutan Beranda
- Background manifest dan meta theme-color putih (#FFFFFF) pada seluruh entry aplikasi. Koreksi setelah warna navigation bar Android tetap biru: jangan tetapkan theme_color kustom di manifest PWA; biarkan navigation bar native mengikuti default platform, dengan meta halaman putih untuk status bar. Pertahankan id, lokasi manifest, dan display yang sama. Warna identitas kartu, ikon dan tombol di dalam aplikasi tetap Flamboyan Blue. Hasil fisik navigation bar mengikuti Android/Chrome dan versi metadata instalasi; perlu verifikasi di perangkat. 
- HP (hingga 767 px): ringkasan kas tampil pertama; satu slider banner asli langsung di bawah ringkasan, sebelum Aktivitas Kas Terbaru untuk akun login. Publik: banner mengikuti ringkasan publik. Rasio/aset dan fungsi slider tetap; tablet/desktop mengikuti urutan Website Studio yang sudah berlaku. Jangan membuat banner duplikat atau memindahkan jurnal keluar dari pembatas hak akses.

## 22 Desember 2026 — tampilan Bank Sampah Flamboyan 4
- Pertahankan satu bingkai luar per bagian. Di dalamnya, gunakan baris, spasi dan pemisah tipis seperlunya. Hindari kotak berulang untuk setiap nama, nominal atau langkah.
- Di HP, sisakan jarak dari tepi layar dan ruang di dalam bingkai pada beranda serta halaman rincian untuk publik, anggota dan pengelola. Jaga agar daftar timbang tetap bisa diisi langsung.

## 22 Desember 2026 — Bank Sampah, tampilan dan e-statement anggota
- Biru Flamboyan 4 dan turunannya untuk navigasi, kartu dan tindakan. Teks utama hitam, pendukung abu-abu, hijau untuk status berhasil dan saldo masuk. Warna data per jenis sampah tetap konsisten.
- Satu pegangan per panel HP. Silang rincian harga hanya menutup rincian, daftar harga tetap terbuka.
- E-statement anggota menampilkan estimasi setoran belum terjual di ringkasan, terpisah dari saldo akhir. Tampilkan satu tabel setoran dengan kode barang. Hindari pengulangan total dan halaman tersendiri untuk tanda tangan. Cantumkan Humas Flamboyan 4 di kaki halaman.


## 22 Desember 2026 — Tabungan Bank Sampah
- Berat tabungan adalah berat timbang saat setoran masuk. Tabungan tercatat saat timbang dengan tarif warga; pencairan tetap dibatasi saldo dari penjualan yang telah diterima dan dibukukan, dikurangi pengajuan aktif. Penyesuaian hanya karena perubahan daftar tarif untuk stok belum terjual; jurnal kas tetap terpisah.
- Pada HP, urutan Tabungan: kartu saldo total, akses cepat (E-statement satu baris), perkembangan setoran, setoran terakhir, total setoran per jenis, aktivitas terakhir. Grafik anggota hanya menampilkan satu nilai atau berat tercatat per periode.
- Resi Bank Sampah menggunakan biru Flamboyan 4, tampilan penuh HP, aksi Bagikan Resi dan Unduh JPG seperti Pembukuan. Setiap jenis sampah menggunakan warna tetap dari F4WasteColor, sama untuk semua akun dan diagram.

## 22 Desember 2026 — Tarif tabungan warga (menggantikan bagi hasil)
- Saldo tabungan = berat timbang × tarif warga dalam daftar harga. Tidak lagi memakai persentase hasil jual lapak. Tarif warga yang sudah tercatat tetap berlaku sampai diubah. Perubahan tarif efektif hanya memengaruhi stok belum terjual; tarif untuk bagian yang telah dijual dikunci, termasuk jika pelunasan lapak masih ditunggu.
- Selisih berat/harga lapak menjadi tanggungan Bank Sampah, bukan pengurang saldo warga. Sisa stok tetap mengikuti tarif berjalan. Jika hasil jual kurang, dananya ditutup dari operasional lalu cadangan Bank; jika kas tersebut belum cukup, pencairan penjualan itu menunggu pendanaan tanpa mengurangi saldo warga. Tidak memakai kas warga lain atau kas lorong. Histori penjualan yang sudah selesai tetap utuh.

## Mutasi Bank Sampah dan transisi tab Keuangan — 22 Desember 2026 (WAJIB)
- Mutasi anggota: Setoran adalah dana masuk. Satu filter Dana masuk mencakup seluruh setoran aktif, tanpa filter Setoran terpisah; rincian timbang dan resi tetap dapat dibuka. Pencairan tetap terpisah.
- Keuangan warga: saat perpindahan Lingkungan/Pribadi, judul, tab, navbar, dan dock tetap. Konten yang baru siap masuk bertahap per blok/card dengan animasi lembut, bukan satu kedipan seluruh isi; jangan mengulang animasi hanya karena perubahan filter. Hormati reduced motion.

## Diagram donat dan rincian analisis — 22 Desember 2026 (WAJIB)
- Acuan donat layar: Setoran Terakhir pada Tabungan Warga, cincin tipis dengan diameter lubang sekitar 77% dari diameter luar, nominal/berat dominan di tengah dengan label kecil. Info Bank Sampah di HP mengikuti komposisi admin (donat lebih besar di atas, daftar di bawah; nama barang tidak terpotong). Pertahankan warna setiap jenis dan persentase/berat asli.
- Rincian Analisis Setoran menggunakan pagination ringkas, semua hasil tetap dapat dibuka dan masuk PDF berdasarkan filter. Kartu saldo kas admin Bank Sampah tanpa shadow.

## Koreksi editor barang dan harga Bank Sampah — 22 Desember 2026 (WAJIB)
- Form compact dua kolom: floating label menempel memotong border atas saat fokus atau ada isi, seperti Profil Rumah; saat kosong label menjadi placeholder, bukan judul terpisah. Latar putih, batas tipis, ruang antarkontrol cukup, satu tombol Simpan biru dan silang SVG polos. Tidak memakai isian abu-abu sebagai pengganti peningkatan UI. Pertahankan custom dropdown/tanggal dan semua validasi serta aturan harga.

## 22 Desember 2026 — Pemilih periode, profil warga dan filter (WAJIB)
- Rentang beberapa bulan menggunakan satu field dengan dropdown bertahap: pilih bulan awal, lalu bulan akhir; tampilkan “Nov s.d. Des 2026”. Jangan memuat data sebelum rentang selesai atau menggunakan dua field bulan untuk rentang. Hormati batas periode dan aturan setiap laporan.
- Data Warga & Rumah dan Profil Keluarga menggunakan satu ruang kerja Rumah/Warga. Pertahankan aksi master rumah/iuran dan hak akses. Filter warga satu ikon, pilihan ceklis per kelompok (usia, pekerjaan, profesi); ekspor mengikuti hasil filter. Profesi menggunakan pilihan kustom dan tetap dapat diketik. Segmen jenis kelamin L/P di HP, nama lengkap untuk aksesibilitas.
- Kode barang yang sudah digunakan tetap dikunci sebagai identitas riwayat; jangan mengganti ID transaksi. Filter laporan Bank Sampah dan unduh laporan berbentuk ikon dengan dropdown yang tetap dapat dibaca dan tidak terpotong.

## 23 Desember 2026 — Koreksi kalender langsung, filter dan daftar warga (WAJIB)
- Menggantikan arahan mode periode/tombol dan dua field sebelumnya. Satu field periode langsung membuka kalender dengan kisi bulan, navigasi tahun dan penanda pilihan awal/akhir; tidak ada tombol Satu bulan/Beberapa bulan atau mode tanggal/bulan/tahun yang berjejer di atas kalender. Rentang dipilih dua kali, termasuk satu bulan jika kedua titik sama. Teks lengkap satu baris, termasuk lintas tahun.
- Filter data satu ikon funnel; menu awal hanya daftar kelompok, buka submenu bertingkat dengan opsi atau ceklis jamak, dapat kembali ke kelompok. Periode, ikon filter dan ikon unduh sejajar satu baris. Pertahankan semua filter dan isi ekspor.
- Daftar Rumah tetap kepala keluarga, nomor rumah, status/peruntukan dan penanda rumah kosong/fasilitas; Profil atau Isi profil satu-satunya aksi per baris. Jangan menambah menu master duplikat (kewajiban iuran sudah memiliki tab sendiri). Daftar warga tetap dapat membuka profil dan hasil seleksi. Menu ellipsis lain vertikal jika memang diperlukan.

## 23 Desember 2026 — PDF Bank Sampah dan kepadatan layar HP (WAJIB)
- Laporan Bank Sampah PDF resmi, analisis, dan fallback cetak menggunakan biru Flamboyan 4 (#2451B8), termasuk kop, panel, grafik tren dan tabel. Logo, warna tetap jenis barang, serta warna semantik transaksi/status tidak diubah.
- Pembukuan Laporan & Rekap: pilihan jenis laporan dan periode kalender berada satu baris; filter tambahan cukup ikon.
- Data Rumah/Warga pada HP maksimal dua baris per entri: nama, lalu nomor rumah (dan status singkat untuk rumah). Pekerjaan, jenis kelamin, dan rincian lain tetap tersedia melalui Profil, filter dan ekspor.
- Akses cepat pengelola Bank Sampah menggunakan label pendek satu baris, dengan nama aksi lengkap pada aksesibilitas.
