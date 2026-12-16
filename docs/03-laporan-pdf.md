# 03 — Laporan & output PDF

Masukan rapat: output laporan **berbentuk seperti PDF sumber** (`data/sumber/Penyediaan_Sistem_Informasi_Kegiatan_Tanggap_Darurat.pdf`), tetapi datanya otomatis dari AVERA.

## Dua jenis laporan

**A. Laporan Inventaris Peralatan & Kendaraan** (meniru hal. 1–20 PDF)
1. Sampul
2. Rekapitulasi nasional: tabel unit kerja × jenis (jumlah unit)
3. Satu bagian per unit kerja: tabel jenis × (stok, lokasi: kantor/pinjam-pakai, kondisi: baik/RR/RB, keterangan)

**B. Laporan Akhir Kegiatan** (meniru hal. 22–81 PDF, contoh: Mudik Lebaran 2026)
1. Sampul (nama kegiatan, periode)
2. Brief notes (otomatis dari data: jumlah titik & provinsi, unit & personil, pemanfaat, puncak harian, titik >1.000 orang, 5 titik terendah)
3. Rekapitulasi pengguna per hari (grafik)
4. Tren 2024–2026 (khusus Mudik)
5. Peta titik lokasi
6. Dukungan sarpras per provinsi
7. Rekapitulasi titik dukungan (tabel, boleh lintas halaman)
8. **Dokumentasi posko: satu halaman per posko** — 4 foto, nama provinsi & unit kerja, nama posko, periode, pemanfaat/pria/wanita/personel (orang), grafik batang tegak pria vs wanita, armada, alamat, koordinat

## Cakupan per peran

- Admin & Pimpinan: **nasional** (gabungan semua unit kerja), bisa difilter per unit.
- Operator: **hanya balainya** (judul ditambah nama balai, bagian perbandingan nasional disembunyikan).

## Format

- Landscape **16:9** seperti PDF sumber, logo PU, nomor halaman, tanggal cetak, gaya AVERA (bukan meniru warna hijau PDF).
- Nama file otomatis, mis. `Laporan Akhir Mudik Lebaran 2026 - BPBPK Jambi.pdf`.
- Setiap tabel juga bisa diunduh **Excel**.
- **Export semua** (halaman Laporan): inventaris + semua kegiatan berdata posko dalam satu berkas, langsung terunduh.
  - **PDF**: halaman `/laporan/cetak?j=semua` dicetak di server dengan browser headless (`app/laporan/unduh`).
  - **PPT yang bisa diedit**: `lib/laporan-ppt.ts` (pptxgenjs) menyusun slide gaya AVERA — teks, tabel, dan grafik = objek PowerPoint asli; foto posko, ikon jenis, dan peta = gambar (`app/laporan/unduh-ppt`). Peta difoto dari halaman cetak.
  - Browser server dicoba berurutan (`lib/browser-cetak.ts`): `PDF_BROWSER_PATH`, Chrome, lalu Edge; yang gagal diluncurkan dilewati.

## Cara membuat (bertahap)

1. **Tahap 1:** halaman laporan khusus cetak (`/laporan/[kegiatan]/cetak`) dengan CSS `@page { size: 16in 9in landscape }` dan pemisah halaman; tombol "Unduh PDF" memakai cetak browser.
2. **Tahap 2:** PDF dibuat di server (headless Chromium di Vercel / layanan terpisah) dari halaman yang sama, untuk hasil konsisten, arsip, dan pengiriman otomatis.

## Sebelum membuat PDF

- **Cek kelengkapan**: tampilkan daftar yang kurang (posko tanpa foto, tanpa periode, tanpa koordinat, log pemanfaat kosong, dll.).
- Status laporan **Draf → Final**; laporan final dikunci (snapshot data + waktu + siapa yang memfinalkan).

## Peta di PDF

Tahap awal: gambar statis titik lokasi (render Leaflet/OSM ke gambar, atau peta SVG sederhana). Setelah file batas wilayah tersedia (SVG/BIG), gunakan peta SVG agar tajam dan tidak bergantung layanan online.
