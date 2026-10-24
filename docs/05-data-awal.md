# 05 — Data awal dari PDF

Sumber: `data/sumber/Penyediaan_Sistem_Informasi_Kegiatan_Tanggap_Darurat.pdf` (82 halaman).
- Hal. 1–20: rekap & inventaris sarpras per balai (hal. 3 Depo Bekasi; hal. 4–20 dua balai per halaman).
- Hal. 22–35: Laporan Akhir Dukungan Mudik Lebaran Idul Fitri 2026.
- Hal. 37–81: dokumentasi posko, satu halaman per posko (45 posko).

Semua sudah diekstrak ke `data/seed/` (JSON, UTF-8). Buat skrip impor idempotent (upsert berdasarkan id) dan beri `sumber = 'Import PDF Okt 2026'`.

| File | Isi | Jumlah |
|---|---|---|
| `unit_kerja.json` | Depo Pusat + 34 BPBPK, provinsi yang dicakup | 35 |
| `depo.json` | satu depo default per unit, dengan koordinat | 35 |
| `jenis_sarpras.json` | 15 jenis, kategori, satuan | 15 |
| `inventaris.json` | per depo × jenis: stok, di_depo, dipinjam, baik, RR, RB, keterangan, flags | 525 baris, total **4.963 unit**, 95 baris ber-flag |
| `draf_peminjaman_dari_pdf.json` | angka pinjam-pakai + rincian yang terbaca dari keterangan | 104 baris (1.110 unit); 67 jumlahnya cocok |
| `kegiatan.json` | Mudik Lebaran 2026 (Selesai) dan Nataru 2026/2027 (Persiapan, belum ada posko) | 2 |
| `posko.json` | 45 posko Mudik 2026: unit, provinsi, alamat, koordinat, personil, pria, wanita, periode, armada, halaman PDF | 45 |
| `armada_kode.json` | pemetaan kode armada posko → id jenis | |
| `pemanfaat_harian_nasional.json` | pemanfaat per hari Mudik 2026 (mulai 13 Mar 2026) | 18 hari |
| `tren_mudik_2024_2026.json` | ringkasan per tahun | 3 |
| `tren_14_titik.json` | pemanfaat 14 titik yang sama 2024–2026 | 14 |
| `foto_posko.json` + `foto/` | 177 foto dokumentasi (`p{n}_{urutan}.jpg`), JPEG asli dari PDF | 43 posko × 4, 1 × 3, 1 × 2 |

## Catatan ketidakkonsistenan (jangan "dibetulkan" diam-diam)

- Inventaris: 95 baris punya flag (mis. di_depo + dipinjam ≠ stok, baik+RR+RB ≠ stok, dipinjam > stok seperti Septic Tank Sumut: stok 7, pinjam 23). Tampilkan di Cek Data.
- Mudik 2026: hitungan dari halaman posko = **132 unit, 205 personil, 28.962 pemanfaat**; brief notes PDF menyebut **129 unit, 201 personil** (di halaman lain 130). Simpan angka brief di `kegiatan.ringkasan_pdf`, tampilkan selisihnya sebagai catatan di laporan nasional.
- Tren 14 titik: nilai Bengkulu sudah dikoreksi menjadi 99 / 198 / 865.
- Keterangan pinjam-pakai berupa teks bebas tanpa tanggal, kegiatan, PIC, atau surat → impor sebagai peminjaman berstatus **perlu_dilengkapi**, satu per tujuan yang terbaca; baris yang jumlahnya tidak cocok diberi catatan.
- PDF hanya memuat **jumlah** personil per posko, bukan nama. Nama Tim TD di prototipe (Jambi) adalah **data contoh**, jangan diimpor.
- Peminjaman contoh di prototipe (BPBPK Aceh, Pemda Kab. Bogor, Pemkab Kerinci, Pemkab Batang Hari) juga **data contoh**.
