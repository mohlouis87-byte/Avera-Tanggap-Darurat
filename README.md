# AVERA — mulai di sini

Paket serah terima untuk membangun **AVERA (Modul Data Inventaris Peralatan dan Kendaraan Tanggap Darurat)** dengan Claude Code.

## Isi folder

```
CLAUDE.md                    ← pegangan utama Claude Code (dibaca otomatis)
docs/
  01-spesifikasi-fitur.md    ← semua halaman & fitur dari prototipe
  02-database.md             ← rancangan Supabase, aturan stok, akses per peran
  03-laporan-pdf.md          ← laporan berbentuk seperti PDF sumber
  04-peta-dan-lokasi.md      ← Leaflet + OSM, alternatif, batas wilayah, cara dapat koordinat
  05-data-awal.md            ← penjelasan data hasil ekstraksi PDF
  06-rencana-tahapan.md      ← urutan pengerjaan + hal yang masih dibahas
supabase/migrations/0001_skema_awal.sql   ← draf skema database
data/seed/                   ← data awal dari PDF (JSON) + 177 foto posko
data/sumber/                 ← PDF sumber
referensi/prototipe/         ← prototipe Konsep 3.5 (buka di Chrome)
referensi/dokumen/           ← KAK, contoh format KAK Arlas
Peta/                        ← SVG batas wilayah dari kolega (SVG.rar, belum diekstrak)
```

## Langkah memulai

1. Buka folder `Modul Avera` di VS Code, jalankan **Claude Code** di folder ini.
2. Siapkan proyek Supabase (gratis) dan akun Vercel. Simpan URL & kunci Supabase di `.env.local` (jangan di-commit).
3. Prompt pertama yang disarankan:

> Baca CLAUDE.md dan semua file di docs/. Setelah itu buat rencana kerja Tahap 1 (Fondasi) dari docs/06-rencana-tahapan.md, tanyakan hal yang belum jelas, lalu mulai kerjakan. Inisialisasi proyek Next.js di subfolder `app/` agar folder dokumen dan data tetap rapi.

4. Lanjutkan tahap demi tahap; setiap tahap selesai, cek di browser dan bandingkan dengan prototipe.
