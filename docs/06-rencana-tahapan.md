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

## Hal terbuka untuk didiskusikan dengan tim/pimpinan

- Menu Kegiatan per balai untuk operator, dan apakah operator boleh melihat data nasional (read-only).
- Istilah "Sarpras" vs "Peralatan & Kendaraan" di antarmuka.
- Login: akun sendiri atau terintegrasi akun Satu CK.
- Bentuk integrasi dengan Satu CK (menu di dalam 1CK, halaman terpisah dengan header 1CK, atau API data).
- Lisensi pustaka grafik/peta bila ingin menyamakan dengan Satu CK.
