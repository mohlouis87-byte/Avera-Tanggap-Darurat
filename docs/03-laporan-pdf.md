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

- Landscape **16:9** seperti PDF sumber, logo PU, nomor halaman, tanggal cetak.
- **Keputusan 26 Okt 2026: tampilan mengikuti PDF sumber** (sebelumnya "gaya AVERA"): judul kapital tebal + garis biru `#05578f`, logo KEMENPU (dan logo Mudik untuk laporan Mudik) di kanan atas, kepala tabel hijau `#518a05`, grafik bergaya Excel (`#156082`/`#e97132`/`#4ea72e`), sampul biru tua dengan foto posko, pembatas "Dokumentasi Posko" dengan ornamen, halaman per posko (label hijau, 4 foto, grafik pria/wanita, "Dukungan Sarana Prasarana"), penutup "TERIMA KASIH". Inventaris: sampul abu muda dengan pita bawah, rekap berkepala biru muda `#cfe2f3`, per balai judul navy `#002060` (Depo Pusat satu halaman, balai lain dua per halaman).
- Logo & ornamen di `app/public/laporan/` **diambil dari PDF sumber** (bukan dibuat ulang). Ganti berkasnya bila ada versi resmi beresolusi lebih tinggi.
- Tetap mengikuti aturan tampilan wajib (CLAUDE.md): angka bersatuan (satuan ditulis di kepala kolom/keterangan), kolom angka rata kanan, tanpa persentase.
- Nama file otomatis, mis. `Laporan Akhir Mudik Lebaran 2026 - BPBPK Jambi.pdf`.
- Setiap tabel juga bisa diunduh **Excel**.

## Cara membuat (bertahap)

1. **Tahap 1:** halaman laporan khusus cetak (`/laporan/[kegiatan]/cetak`) dengan CSS `@page { size: 16in 9in landscape }` dan pemisah halaman; tombol "Unduh PDF" memakai cetak browser.
2. **Tahap 2:** PDF dibuat di server (headless Chromium di Vercel / layanan terpisah) dari halaman yang sama, untuk hasil konsisten, arsip, dan pengiriman otomatis.

## Sebelum membuat PDF

- **Cek kelengkapan**: tampilkan daftar yang kurang (posko tanpa foto, tanpa periode, tanpa koordinat, log pemanfaat kosong, dll.).
- Status laporan **Draf → Final**; laporan final dikunci (snapshot data + waktu + siapa yang memfinalkan).

## Peta di PDF

Tahap awal: gambar statis titik lokasi (render Leaflet/OSM ke gambar, atau peta SVG sederhana). Setelah file batas wilayah tersedia (SVG/BIG), gunakan peta SVG agar tajam dan tidak bergantung layanan online.
