# 06 — Rencana tahapan pengembangan

Kerjakan berurutan; tiap tahap diuji dan bisa didemokan sebelum lanjut.

1. **Fondasi**: proyek Next.js + Tailwind, koneksi Supabase, migrasi skema, Auth (email/kata sandi dulu), tabel `profil` & peran, layout Konsep 3.5 (header + sidebar), halaman terkunci untuk publik.
2. **Impor data awal**: skrip impor `data/seed/*` ke Supabase (idempotent) + unggah 177 foto ke Storage. Verifikasi total 4.963 unit, 45 posko, 28.962 pemanfaat.
3. **Depo & inventaris**: daftar unit kerja, hero dengan panel unit/baik/rusak/dipinjam/perlu cek (Kartu | Tabel), Isi Depo, edit inventaris, kelola depo, mutasi, Tim TD, log aktivitas.
4. **Sarpras/Peralatan**: halaman per jenis, peringkat unit kerja, tambah jenis baru (admin).
5. **Peminjaman**: catat, rinci draf PDF, tandai kembali, rekap & filter, unggah dokumen.
6. **Beranda/dasbor**: versi publik (total saja) dan login, peta Leaflet + OSM dengan titik depo/posko.
7. **Kegiatan & posko**: buat kegiatan, rencana per balai, daftarkan posko (koordinat: GPS/EXIF/link Maps/manual), log pemanfaat, unggah foto.
8. **Laporan**: tampilan layar per peran, unduh Excel, halaman cetak 16:9 → PDF (tahap 1), cek kelengkapan, Draf/Final.
9. **Cek Data & penyempurnaan**: menu Cek Data, uji RLS per peran, uji di HP, aksesibilitas.
10. **Lanjutan** (setelah disepakati): batas wilayah SVG/BIG + PostGIS, PDF di server, ruang kerja balai di menu Kegiatan, integrasi data ke SITABA/Satu CK.

## Status

**Tahap 1 (Fondasi) — selesai 25 Okt 2026**
- Next.js 16 + Tailwind 4 di `app/`, Supabase di proyek **Arlas Geotag** (berbagi proyek; tabel AVERA di skema `public`, fungsi bantu RLS di skema `privat`).
- Migrasi 0001–0003 sudah diterapkan: skema, RLS semua tabel AVERA, agregat publik (`publik_ringkasan`, `publik_total_per_jenis`, `publik_titik_depo`), trigger `log_aktivitas`, bucket `dokumentasi` & `dokumen`.
- Pengaturan `pengaturan.operator_lihat_nasional` (default `false`) untuk keputusan "operator boleh lihat nasional".
- **Keputusan:** login asli ditunda sampai presentasi disetujui. Sementara memakai **mode demo** (pemilih peran Publik / Operator BPBPK / Admin / Pimpinan) dengan akun demo per peran, sehingga RLS tetap diuji.
- Layout Konsep 3.5 (header + sidebar, menu terkunci untuk publik), Beranda 4 kartu total, halaman menu lain berupa kerangka.

**Tahap 2 (Impor data awal) — selesai 25 Okt 2026**
- `npm run impor` (di `app/`): referensi selalu diperbarui; inventaris, posko, peminjaman, foto hanya ditambah bila belum ada (`npm run impor -- --timpa` untuk mengembalikan ke angka PDF). `npm run cek-impor` membandingkan dengan angka di docs/05.
- Hasil: 35 unit kerja, 35 depo, 15 jenis, 525 baris inventaris (4.963 unit, 95 ber-flag), 2 kegiatan, 45 posko (28.962 orang, 205 personil, 132 unit armada), 177 foto di bucket `dokumentasi` (`{unit}/{posko}/{file}`), 222 draf peminjaman `perlu_dilengkapi` (1.084 unit; selisih 26 unit dari angka PDF 1.110 karena keterangan tidak cocok, sudah diberi catatan).
- Belum: thumbnail foto (dibuat saat fitur unggah foto di Tahap 7), ikon jenis (Tahap 4).
- Keputusan: mode "Akses terbuka" (ganti akun tanpa kata sandi) boleh dipasang di alamat publik sampai pimpinan menyetujui login.

**Keputusan setelah Tahap 2 (25 Okt 2026, dari prototipe Konsep 3.5)**
- Nama tampil di header: **Tanggap Darurat DJCK**.
- Publik melihat data seperti Beranda prototipe: total per jenis (filter Semua / BPBPK / Depo Pusat), total per BPBPK di peta, titik depo & posko, statistik kegiatan terakhir (posko, unit diturunkan, personil, pemanfaat, grafik harian, tren). Tanpa kondisi dan pinjam-pakai.
- Sidebar Publik: menu bergembok tetap tampil; Depo, Sarpras, Mudik & Nataru **bisa dibuka** read-only (total unit saja, tanpa isian). Peminjaman, Laporan, Log, Cek Data tetap terkunci.
- Migrasi 0005: `publik_inventaris()`, `publik_posko()`, `publik_depo()` + sakelar `pengaturan.publik_lihat_rincian`; kegiatan & data historis boleh dibaca anon.
- "Kegiatan berikutnya" dihitung mundur ke tanggal mulai (sama dengan prototipe).

**Tahap 3 (Depo & inventaris) — selesai 25 Okt 2026**
- Halaman `/depo`: daftar unit kerja (pencarian; operator langsung ke unitnya), hero angka unit/baik/rusak/dipinjam/perlu cek/tim TD yang membuka panel rinci (Kartu | Tabel, pilihan diingat lewat cookie), chip depo, tab Isi Depo (kartu per kategori atau tabel bentuk PDF), Kelola Depo (tambah/ubah dengan tempel link Google Maps, nonaktifkan/hapus diblokir bila masih ada unit, admin bisa memulihkan), Riwayat (admin & pimpinan).
- Edit inventaris: angka yang tidak konsisten tetap disimpan; trigger `inventaris_flags` (migrasi 0006) memberi tanda berawalan `Aturan:`; tanda dari PDF dipertahankan sampai operator menyimpan lewat form Edit.
- Mutasi antar depo lewat RPC `mutasi_unit` (satu transaksi, hanya unit di depo, satu unit kerja, RLS tetap berlaku). Log mutasi berbunyi "memindahkan … dari … ke …" (migrasi 0007).
- Tim TD: tambah & hapus (konfirmasi di tempat), keterangan personil posko kegiatan terakhir dari PDF.
- Halaman Log Aktivitas: filter unit kerja & aksi, detail perubahan dalam bahasa ringkas.
- Publik melihat halaman Depo dengan total unit saja (tanpa kondisi, tanpa tab Kelola/Riwayat, tanpa tombol ubah).
- Panel "dipinjam" menampilkan angka belum dirinci + keterangan PDF; pencatatan & tombol Rinci menyusul di Tahap 5.
- Diuji per peran di browser (Publik, Operator Jambi, Admin, Pimpinan); data uji sudah dikembalikan, `npm run cek-impor` tetap cocok.

**Tahap 4 (Sarpras per jenis) — selesai 25 Okt 2026**
- Halaman `/sarpras?j=<id>`: pemilih jenis berupa chip ikon per kategori; hero nasional (unit, siap pakai, dipinjam, unit kerja, perlu cek, pil kondisi); peta sebaran Leaflet + OSM (titik per depo berukuran sesuai jumlah, judul skala "Jumlah [jenis] (unit)", Depo Pusat oranye); peringkat unit kerja dengan rincian buka-tutup dan tautan ke Depo; keterangan pinjam-pakai per unit kerja; "Dipakai di posko" untuk kegiatan yang belum selesai.
- Admin: "+ Jenis baru" (nama + kategori, ikon sementara kotak putus-putus, langsung muncul di semua depo dengan 0 unit).
- Publik: jumlah unit & jumlah unit kerja saja.
- Komponen `PetaTitik` (Leaflet) siap dipakai ulang untuk Beranda & posko; URL tile dari `NEXT_PUBLIC_MAP_TILE_URL`.

**Tahap 5 (Peminjaman) — selesai 25 Okt 2026**
- RPC `simpan_peminjaman` & `tandai_kembali` (migrasi 0008), SECURITY INVOKER sehingga RLS berlaku. Catat baru mengurangi unit di depo; Rinci / Lengkapi draf PDF tidak mengubah stok (dibatasi angka belum dirinci); kembali memindahkan unit ke depo dan memperbarui kondisi (RR/RB).
- Form catat/rinci: beberapa baris depo × jenis × jumlah dengan ketersediaan langsung, personil Tim TD, kegiatan terdaftar atau "bencana/lainnya" + rujukan SITABA, unggah surat/BAST ke bucket privat `dokumen` (`{unit}/{id}/…`), dibuka lewat tautan bertanda tangan 10 menit.
- Halaman `/peminjaman`: ringkasan (berjalan, lewat jatuh tempo, sudah kembali, draf, unit dipinjam), filter status / unit kerja / kegiatan, Kartu | Tabel, detail per baris. Bawaan filter "Sedang dipinjam" agar 222 draf PDF tidak menenggelamkan daftar (tab "Perlu dilengkapi").
- Panel "dipinjam" di Depo: + Catat peminjaman, Lengkapi draf, Rinci angka PDF.
- Diuji sebagai Operator Jambi & Admin (lengkapi draf, catat baru + unggah BAST, lewat jatuh tempo, kembali dengan 1 RR); data uji & berkas sudah dihapus.
- Catatan pengembangan: menambah fungsi ke file lewat perintah shell kadang tidak terbaca server dev (Turbopack); restart `npm run dev` bila muncul "… is not a function".

**Tahap 6 (Beranda/dasbor) — selesai 25 Okt 2026**
- Publik: 4 kartu (total unit, jenis, kegiatan berikutnya H-xx ke tanggal mulai, depo aktif), peta Leaflet + OSM dengan lapisan Depo (oranye, ukuran sesuai unit) & Posko kegiatan terakhir (merah), panel wilayah saat titik depo diklik (total unit, posko & pemanfaat, jumlah per jenis), panel jumlah per jenis dengan cakupan Semua / BPBPK / Depo Pusat, statistik kegiatan terakhir + deret harian + grafik pemanfaat harian & tren 2024–2026.
- Login: kartu Kondisi unit (baik/RR/RB/belum, dipinjam), Total, Kegiatan berikutnya (+ posko terdaftar), Perlu perbaikan (RR+RB, baris perlu verifikasi) masing-masing dengan "Lihat detail"; panel wilayah menampilkan ubin kondisi & daftar verifikasi; panel jenis menampilkan pil kondisi.
- Grafik memakai Recharts 3.10.1 (gratis). Angka sama dengan prototipe: 4.315 terdata (3.768/137/410/648), 547 perlu perbaikan, 45 posko di 25 provinsi, 132 unit, 205 personil, 28.962 orang, puncak 4.436 orang (H+4).

**Tahap 7 (Kegiatan & posko) — selesai 25 Okt 2026**
- `/kegiatan?k=<id>`: pemilih kegiatan (yang belum punya posko diberi keterangan), admin: buat kegiatan & ubah status (Persiapan/Berjalan/Selesai).
- Persiapan: H-xx, unit dibutuhkan / terpenuhi / kekurangan, kebutuhan vs siap pakai per jenis, papan rencana per unit kerja (operator: ubah rencana unitnya), usulan dukungan Depo Pusat, posko terdaftar. Admin: "Isi awal dari kegiatan sebelumnya" (salin jumlah posko & armada per unit sebagai titik awal; tidak menimpa rencana yang sudah ada). Label status papan: Cukup / Kurang n unit / Belum terdata (tanpa Siap/Waspada/Kritis).
- Berjalan/Selesai: statistik (dibandingkan ringkasan PDF), tren 14 titik 2024–2026 & tabel tren (Mudik), deret & grafik harian, 5 tertinggi/terendah, peringkat pemanfaat per posko (filter unit kerja).
- Daftarkan/ubah posko: koordinat GPS HP (hanya perangkat sentuh), tempel link Maps, manual; periode; personil; armada semua jenis.
- `/kegiatan/posko/[id]`: grafik pria/wanita batang tegak, peta lokasi, armada, log pemanfaat harian (upsert per tanggal, hapus), foto dokumentasi (signed URL 1 jam; unggah diperkecil 1600 px + thumbnail 400 px di peramban; EXIF lokasi & waktu dibaca dengan pembaca sendiri `lib/exif.ts`; tawaran "pakai lokasi dari foto" bila posko belum berkoordinat). Publik tidak membuka detail posko.
- Tanpa migrasi baru (RLS dari 0002/0003 sudah mencukupi). Diuji sebagai Publik, Admin, Operator Jambi; data uji & foto uji sudah dihapus.

**Tahap 8 (Laporan) — selesai 25 Okt 2026**
- `/laporan`: pilih jenis (Laporan akhir kegiatan / Laporan inventaris), kegiatan, cakupan (admin & pimpinan: nasional atau satu unit; operator: hanya balainya, judul + nama balai, bagian perbandingan nasional disembunyikan). Status DRAF/FINAL, cek kelengkapan (posko tanpa foto/periode/koordinat/data pemanfaat, data perlu cek), setiap tabel bisa "Salin tabel" & "Unduh Excel" (.xlsx, `write-excel-file` 4.1.1).
- Bagian laporan kegiatan mengikuti PDF sumber: Brief Notes otomatis (+ catatan selisih vs ringkasan PDF), rekap pengguna per hari, tren (Mudik), peta titik lokasi, dukungan per provinsi, rekap titik dukungan, rekap sarpras per unit kerja, dokumentasi satu halaman per posko (4 foto, angka bersatuan, pria/wanita batang tegak, armada, alamat, koordinat, periode). Laporan inventaris: rekap unit kerja × jenis + satu halaman per unit kerja (format PDF sumber).
- `/laporan/cetak`: halaman cetak 16:9 landscape (`@page 16in 9in`, nomor "Halaman x dari y", footer), sampul, tiap bagian di halaman baru, kepala tabel diulang; judul halaman = nama berkas PDF. Diuji dengan Edge headless: laporan Mudik nasional 58 halaman, inventaris nasional 48 halaman, ukuran 1152×648 pt.
- Final: tabel `laporan_final` (migrasi 0009) menyimpan snapshot + waktu + nama pemfinal; tanpa izin ubah/hapus. Nasional: admin; balai: operator unit itu/admin.
- Logo PU: taruh berkas resmi di `app/public/logo-pu.png`; selama belum ada, sampul memakai teks instansi.
- Tahap 2 (nanti): PDF dibuat di server (headless Chromium) untuk arsip/pengiriman otomatis.

**Tahap 9 (Cek Data & penyempurnaan) — selesai 26 Okt 2026**
- `/cek-data` (admin & pimpinan): ringkasan + filter unit kerja; empat bagian: inventaris perlu dicek (flags impor PDF + `Aturan:`), posko perlu verifikasi (flags PDF + cek otomatis koordinat kosong/ganda/di luar Indonesia/perkiraan desa), depo tanpa koordinat pasti, draf peminjaman per unit (tautan "Buka"). Data tetap apa adanya, hanya ditandai.
- Uji aturan akses: `supabase/tests/uji_rls.sql` (jalankan di SQL Editor; semua di-ROLLBACK). Hasil 62/62 lulus: publik 14, operator 23, admin 12, pimpinan 13.
- Tampilan HP (375 px): semua halaman tanpa geser ke samping; perbaikan: panel grid tidak ikut melebar, segmen status Peminjaman bisa digeser.
- Aksesibilitas: semua input berlabel, tombol/tautan bernama, gambar ber-alt, satu h1 per halaman, `lang="id"`, fokus keyboard terlihat.
- Halaman cetak: sidebar disembunyikan lewat kelas `body.mode-cetak` (bukan `:has()`), agar tidak ikut tersembunyi di halaman lain.

**Penyempurnaan setelah Tahap 9 (26 Okt 2026)**
- Peta Beranda & Sarpras: titik depo berukuran tetap (sama dengan posko); depo tanpa unit tidak ditampilkan. Peta Sarpras memakai ikon jenis yang dipilih (polos, tanpa bingkai).
- Kontrol sidebar ala Supabase (tombol di kiri bawah, layar ≥ 901px): Selalu terbuka | Ikon saja | Buka saat kursor di atas (melebar melayang tanpa menggeser isi). Pilihan diingat di browser (`localStorage avera_sidebar`). Ikon "N" mode lokal dipindah ke kanan bawah (`next.config.ts`).
- **Export semua ke PPT** (16 Des 2026): PowerPoint 16:9 yang bisa diedit, isi sama dengan export PDF (diuji: 95 slide, ±28 MB, ±15 detik di versi jadi; dibuka di PowerPoint tanpa slide meluber).
- **Update keamanan (16 Des 2026)**: Next.js 16.4.3 → **16.4.6** (7 celah moderate, mis. kebocoran cache antar pengguna), `puppeteer-core` 24 → 26, dan `npm audit fix` untuk paket alat bantu. Sisa 2 temuan `image-size` (lewat `pptxgenjs`, DoS saat membaca gambar JXL/HEIF/ICNS) dibiarkan: aplikasi hanya mengirim PNG/JPEG buatan sendiri, dan `pptxgenjs` belum mendukung versi tambalannya.
- **Versi HP belum dikerjakan** (fokus desktop sampai disetujui pimpinan): HP membuka tampilan desktop apa adanya (`viewport` width=1280 di `app/layout.tsx`, diperkecil agar muat, bisa di-zoom). Untuk mulai versi HP: hapus ekspor `viewport` itu; tata letak responsif (strip menu, dsb.) masih ada di kode.

## Hal terbuka untuk didiskusikan dengan tim/pimpinan

- Menu Kegiatan per balai untuk operator, dan apakah operator boleh melihat data nasional (read-only).
- Istilah "Sarpras" vs "Peralatan & Kendaraan" di antarmuka.
- Login: akun sendiri atau terintegrasi akun Satu CK.
- Bentuk integrasi dengan Satu CK (menu di dalam 1CK, halaman terpisah dengan header 1CK, atau API data).
- Lisensi pustaka grafik/peta bila ingin menyamakan dengan Satu CK.
