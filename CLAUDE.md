# AVERA — Modul Data Inventaris Peralatan dan Kendaraan Tanggap Darurat

Panduan utama untuk Claude Code. Baca file ini dulu, lalu `docs/` sesuai kebutuhan.

## Apa ini

AVERA adalah modul web milik Direktorat Jenderal Cipta Karya (DJCK), Kementerian PU, untuk:
1. **Inventaris peralatan dan kendaraan tanggap darurat** di 34 BPBPK (Balai Penataan Bangunan, Prasarana, dan Kawasan) dan Depo Pusat Bekasi: jumlah, kondisi, lokasi (di depo atau dipinjam), per depo.
2. **Peminjaman (pinjam-pakai)**: siapa meminjam, untuk kegiatan apa, unit apa dari depo mana, personil yang ikut, kapan kembali.
3. **Kegiatan dan posko** (Mudik Lebaran, Nataru, tanggap darurat bencana): rencana, registrasi posko, log pemanfaat harian, dokumentasi foto.
4. **Laporan** yang bentuknya mengikuti PDF sumber (`data/sumber/`), untuk nasional dan per balai.

Posisi terhadap SITABA (aplikasi Pusdatin, fokus kejadian bencana): **SITABA mencatat bencananya, AVERA mengelola peralatan untuk menanganinya.** AVERA adalah sumber data unit; jangan menduplikasi data kejadian bencana, cukup simpan `rujukan_kejadian` (teks/ID SITABA) di kegiatan atau peminjaman.

## Penamaan (penting)

- Nama tampil di header: **Tanggap Darurat DJCK** (keputusan 25 Okt 2026). "AVERA" tetap nama kode proyek/repo. Nama resmi di dokumen: **Modul Data Inventaris Peralatan dan Kendaraan Tanggap Darurat**. Label ada di `app/src/lib/label.ts`.
- **Jangan** menamai produk dengan kata "Aplikasi", "Sistem Informasi", "SI", atau "SIM". Gunakan "Modul".
- Bahasa antarmuka: **Bahasa Indonesia**.
- Istilah yang sudah disepakati: "Kegiatan" (bukan "Event"), "Log pemanfaat" (jumlah orang yang memakai unit di posko), "Pinjam-pakai", "Unit kerja", "Depo", "Tim TD" (tim tanggap darurat).
- Istilah "sarpras" vs "peralatan & kendaraan": masih terbuka. Pakai label yang mudah diganti (konstanta/i18n), default "Peralatan & Kendaraan" di judul, "sarpras" boleh di teks bantu.

## Stack

- **Next.js** (App Router, TypeScript) + **Tailwind CSS**
- **Supabase**: Postgres, Auth, Storage (foto & dokumen), Row Level Security
- **Vercel** untuk deploy
- Peta: **Leaflet + tile OpenStreetMap** untuk tahap awal (lihat `docs/04-peta-dan-lokasi.md`)
- Grafik: pakai pustaka **gratis** (Recharts atau Chart.js). Prototipe memakai Highcharts, tapi Highcharts butuh lisensi untuk instansi; jangan dipakai kecuali lisensi DJCK sudah dipastikan.
- Font: Poppins. Palet & gaya: ikuti prototipe Konsep 3.5 (`referensi/prototipe/Konsep-3.5-prototipe.html`).

## Tahap presentasi (sampai pimpinan menyetujui)

- **Akses terbuka:** belum ada form login. Tombol "Ganti akun" membuka akun per peran (Admin Pusat, Pimpinan, Operator per balai) tanpa kata sandi; aturan akses database tetap berlaku. Boleh dipasang di alamat publik. Login asli (akun dibuat Admin Pusat) dibuat setelah disetujui.
- Database: Supabase proyek **Arlas Geotag** (berbagi dengan modul lain; jangan ubah objek di luar tabel AVERA). Jangan pernah menyentuh proyek Zance's Work.

## Peran & akses

| Peran | Lihat | Ubah |
|---|---|---|
| Publik (tanpa login) | Beranda/dasbor: **total saja**. Tahap presentasi: juga Depo, Sarpras, Mudik & Nataru read-only dengan **total unit saja** (lihat bawah) | – |
| Operator BPBPK | Data unit kerjanya sendiri (depo, inventaris, peminjaman, posko, laporan balai) | Hanya unit kerjanya sendiri |
| Admin Pusat | Semua | Semua, termasuk tambah jenis peralatan & buat kegiatan |
| Pimpinan | Semua, termasuk laporan nasional | Tidak ada (read-only) |

Akses ditegakkan di **database (RLS)**, bukan hanya di UI.

## Aturan tampilan yang wajib (dari review pengguna)

1. **Setiap angka harus ada satuannya**: "unit", "orang", "km", "posko", dst. Termasuk judul skala peta ("Jumlah Hidran Umum (unit)").
2. **Tidak ada persentase** dan **tidak ada label status** Siap/Waspada/Kritis.
3. **Publik tidak melihat detail kondisi** (baik/rusak ringan/rusak berat/belum terdata), pinjam-pakai, maupun data yang perlu dicek. Publik hanya total unit (boleh per depo × jenis dan daftar posko lewat fungsi `publik_*`). Pengguna login melihat rinciannya.
4. Angka ringkasan di halaman Depo (unit, baik, rusak, dipinjam, perlu cek, tim TD) **bisa diklik** membuka panel rinci, dan setiap panel punya pilihan tampilan **Kartu (default) | Tabel**.
5. Tabel: garis pemisah baris & kolom, kepala tabel berlatar, teks ±12.5px, kolom angka rata kanan, baris total bila relevan.
6. Grafik pria/wanita: **batang tegak** berdampingan (bukan satu bar terbagi).
7. Data dari impor PDF yang tidak konsisten tetap disimpan apa adanya, **diberi tanda (flags)** dan muncul di menu **Cek Data**; jangan diam-diam "dibetulkan".

## Struktur menu (Konsep 3.5)

Sidebar kiri: Beranda · Depo · Sarpras/Peralatan · Peminjaman · Mudik & Nataru (Kegiatan) · Laporan · Log Aktivitas (admin, pimpinan) · Cek Data (admin, pimpinan). Header bergaya Satu Cipta Karya. Menu yang perlu akun tampil dengan gembok. **Tahap presentasi:** Publik tetap bisa membuka Depo, Sarpras, Mudik & Nataru (read-only, total unit saja, tanpa isian); Peminjaman, Laporan, Log Aktivitas, Cek Data tetap terkunci. Ditutup lagi dengan menghapus `publikSementara` di `app/src/lib/menu.ts` dan mengubah `pengaturan.publik_lihat_rincian` menjadi false.

Rinci per halaman: `docs/01-spesifikasi-fitur.md`.

## Data awal

Semua isi PDF sumber sudah diekstrak ke `data/seed/` (lihat `docs/05-data-awal.md`). Buat skrip impor yang **bisa dijalankan ulang** (idempotent) ke Supabase, termasuk unggah 177 foto ke Storage. Tandai semua baris impor dengan `sumber = 'Import PDF Okt 2026'`.

## Cara kerja yang diharapkan

- Kerjakan bertahap sesuai `docs/06-rencana-tahapan.md`; selesaikan dan uji satu tahap sebelum lanjut.
- Migrasi database di `supabase/migrations/` (draf awal sudah ada, sempurnakan bila perlu).
- Setiap perubahan data penting dicatat ke tabel `log_aktivitas` (siapa, kapan, apa).
- Jangan menyimpan kunci rahasia di repo; gunakan `.env.local` dan variabel lingkungan Vercel.
- Prototipe HTML adalah **acuan perilaku dan tampilan**, bukan kode untuk disalin mentah.
