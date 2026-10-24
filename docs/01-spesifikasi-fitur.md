# 01 — Spesifikasi fitur

Acuan tampilan dan perilaku: `referensi/prototipe/Konsep-3.5-prototipe.html` (buka di Chrome; data tersimpan di localStorage browser, tombol "Reset data prototype" untuk kembali ke data awal). Peran bisa diganti lewat tombol pengguna di kanan atas.

## 1. Beranda (dasbor)

**Publik** (tanpa login):
- Empat kartu ringkasan terpisah: Total peralatan & kendaraan nasional (unit), Jenis (jenis), Kegiatan berikutnya (H-xx), Depo aktif (depo).
- Peta Indonesia (Leaflet + OSM) dengan titik depo; klik wilayah/depo membuka panel ringkas berisi **total unit saja**.
- Panel kategori (Kendaraan, Sanitasi, Air Bersih, Hunian & Logistik) berisi jumlah per jenis, **tanpa kondisi**.
- Panel kegiatan terakhir (jumlah posko, pemanfaat).

**Login** (operator/admin/pimpinan), tambahan:
- Kartu "Kondisi unit nasional" berisi sel Baik / Rusak ringan / Rusak berat / Belum terdata (unit), pinjam-pakai, jumlah baris yang perlu dicek, dan tombol "Lihat detail".
- Kartu lain punya tombol "Lihat detail" ke halaman terkait ("Perlu perbaikan" ke Cek Data untuk admin/pimpinan, ke Sarpras untuk operator).
- Panel wilayah (drawer) saat klik peta: ubin kondisi berwarna (unit), daftar data yang perlu diverifikasi dengan alasan singkat, posko (orang), pil per jenis.

## 2. Depo (per unit kerja)

- Kiri: daftar unit kerja (Depo Pusat + 34 BPBPK) dengan pencarian. Operator langsung ke unitnya sendiri, tanpa daftar.
- Hero: nama unit, "Terakhir diubah ... oleh ...", dan tombol angka yang bisa diklik:
  `unit ▾ · baik ▾ · rusak ▾ · dipinjam ▾ · perlu cek ▾ · tim TD ▾`
  Masing-masing membuka panel rinci di bawah hero, dengan pilihan **Kartu | Tabel** (pilihan diingat):
  - **Unit**: per jenis, dikelompokkan per kategori; jumlah, di depo, dipinjam. Tabel dengan baris total.
  - **Baik**: jumlah baik dari total, siap pakai (= baik dan sedang di depo), belum terdata.
  - **Rusak**: hanya jenis yang punya unit rusak; RR, RB, keterangan, tombol Edit.
  - **Dipinjam**: daftar peminjaman unit ini (lihat §4) + bagian "Belum dirinci" (angka dari PDF yang belum jadi catatan peminjaman, dengan keterangan asli dan tombol **Rinci**).
  - **Perlu cek**: baris data yang tidak konsisten + alasan (bahasa ringkas) + tombol Edit yang langsung membuka depo yang benar.
  - **Tim TD**: daftar personil tim tanggap darurat (nama, jabatan/peran, keahlian, no. HP); tambah dan hapus (dengan konfirmasi inline). Tampilkan juga jumlah personil di posko kegiatan terakhir sebagai keterangan.
- Pilihan depo (chip) bila unit punya >1 depo.
- Tab **Isi Depo**: kartu per jenis (jumlah, pil baik/RR/RB/belum, di depo/dipinjam, keterangan, tombol Cek ▾ berisi alasan, tombol Edit) atau tampilan tabel.
- Tab **Kelola Depo**: tambah/ubah depo (nama, alamat, PIC, koordinat), nonaktifkan, hapus (diblokir bila masih ada unit; harus mutasi dulu).
- Tab **Riwayat** (admin/pimpinan): log aktivitas unit itu.
- **Mutasi antar depo**: pindah unit dari satu depo ke depo lain (hanya unit yang ada di depo, bukan yang dipinjam).
- **Edit inventaris**: stok, di depo, pinjam-pakai, baik, RR, RB, keterangan. Validasi: di depo + dipinjam = stok; baik + RR + RB ≤ stok (sisanya = belum terdata). Pelanggaran disimpan sebagai flag.

## 3. Sarpras / Peralatan (per jenis)

- Pemilih jenis berupa chip ikon per kategori. Admin punya chip **"+ Jenis baru"**: nama dan kategori; ikon sementara "no icon" (kotak bergaris putus-putus); jenis baru langsung muncul di semua depo dengan stok 0. Tanpa alur verifikasi.
- Hero nasional jenis terpilih: jumlah (unit), siap pakai, dipinjam, jumlah unit kerja yang punya, perlu cek; pil kondisi.
- Peta sebaran: provinsi diwarnai gradasi biru menurut jumlah unit BPBPK-nya; **judul skala "Jumlah [nama jenis] (unit)"**; Depo Pusat tidak terwakili warna provinsi (beri catatan/penanda). Untuk tahap awal dengan Leaflet+OSM boleh berupa titik depo berukuran sesuai jumlah; pewarnaan provinsi menyusul saat file batas wilayah tersedia.
- Peringkat unit kerja (dropdown per baris): pil kondisi, siap pakai/di depo/dipinjam, alasan perlu cek, tautan "Lihat detail di Depo".
- Catatan di bawah peta (bisa dibuka-tutup): keterangan pinjam-pakai dari unit kerja, dan "Dipakai di posko" kegiatan aktif.

## 4. Peminjaman (pinjam-pakai)

Satu peminjaman:
- Dipinjamkan oleh (unit kerja), **peminjam** (instansi), PIC & no. HP, **untuk kegiatan** (pilih kegiatan yang ada atau "Tanggap darurat bencana / lainnya" + nama kegiatan), `rujukan_kejadian` opsional, **lokasi pemakaian**, tanggal pinjam, **rencana kembali**, no. surat/BAST + unggah dokumen, kondisi saat dipinjam, catatan.
- **Daftar unit**: beberapa baris `depo × jenis × jumlah`. Validasi jumlah ≤ unit yang ada di depo (bukan yang sedang dipinjam).
- **Personil yang ikut**: dipilih dari Tim TD unit kerja.
- Simpan → stok di depo berkurang, dipinjam bertambah (otomatis).
- **Tandai sudah kembali**: tanggal kembali, per baris jumlah yang kembali rusak ringan / rusak berat (sisanya baik), catatan → stok di depo kembali, kondisi diperbarui.
- Status turunan: **Sedang dipinjam**, **Lewat jatuh tempo** (rencana kembali < hari ini, belum kembali), **Sudah kembali**, dan **Perlu dilengkapi** (draf dari PDF).
- **Rinci**: mengubah angka "belum dirinci" dari PDF menjadi catatan peminjaman lengkap **tanpa** mengurangi stok lagi.
- Halaman rekap: ringkasan (sedang dipinjam, lewat jatuh tempo, sudah kembali, unit dipinjam), filter status / unit kerja / kegiatan, tampilan Kartu | Tabel, detail bisa dibuka per baris. Operator hanya melihat peminjaman unitnya.
- Draf dari PDF: `data/seed/draf_peminjaman_dari_pdf.json` (104 baris, 67 jumlahnya cocok, sisanya diberi catatan perlu dicek).

## 5. Kegiatan: Mudik & Nataru (dan bencana)

- Pemilih kegiatan berupa dropdown yang jelas ("Pilih kegiatan"); opsi tanpa posko diberi keterangan "(belum ada data posko)". Admin: "+ Buat kegiatan" (nama, jenis: Mudik Lebaran / Nataru / Bencana / Lainnya, mulai, selesai, hari-H).
- **Persiapan** (status bukan selesai): kebutuhan vs siap pakai per jenis, papan rencana per unit kerja (operator: "Ubah rencana" untuk unitnya), usulan dukungan dari Depo Pusat untuk kekurangan, daftar posko terdaftar.
- **Berjalan/Selesai**: statistik (posko, provinsi, unit, personil, pemanfaat orang), **tren** 14 titik 2024–2026 (khusus Mudik) diletakkan tepat setelah statistik, grafik pemanfaat harian, peringkat pemanfaat per titik (orang), tabel posko.
- **Daftarkan posko** (operator): nama, provinsi, alamat, koordinat (lihat `04-peta-dan-lokasi.md`), personil, periode, armada (semua jenis, bukan hanya 3).
- **Detail posko**: alamat, koordinat, personil, armada (ikon), rekap pria/wanita, tabel **log pemanfaat** (tanggal, pria, wanita, total) + form isi harian, **dokumentasi foto** (unggah, foto diperkecil otomatis; baca EXIF lokasi & waktu bila ada).
- **Untuk didiskusikan** (belum diputuskan): tampilan kegiatan "ruang kerja balai" untuk operator (hanya posko & rencana balainya) dan apakah operator boleh melihat data nasional read-only.

## 6. Laporan

Lihat `03-laporan-pdf.md`. Ringkas di layar:
- Pilih kegiatan. **Admin/Pimpinan**: laporan gabungan nasional. **Operator**: hanya balainya (judul + nama balai; bagian perbandingan nasional disembunyikan).
- Bagian: Laporan Akhir, Brief Notes (otomatis), Rekapitulasi Titik Dukungan, Rekapitulasi Sarpras per Unit Kerja, **Dokumentasi Posko** (per posko: 4 foto, angka pemanfaat/pria/wanita/personel (orang), grafik batang tegak pria vs wanita, armada sebagai pil ikon, alamat & koordinat, pil periode).
- Tombol salin tabel / unduh Excel, unduh PDF.

## 7. Log Aktivitas & Cek Data (admin, pimpinan)

- Log: waktu, aktor, aksi (menambah/mengubah/menghapus/menonaktifkan), objek, detail, unit kerja; filter.
- Cek Data: semua baris inventaris ber-flag, posko dengan koordinat meragukan, koordinat bersumber "perkiraan", draf peminjaman yang belum dilengkapi.

## 8. Lain-lain dari prototipe

- Simulasi bencana (cari depo terdekat dari lokasi bencana) pernah dicoba lalu dibatalkan; bukan bagian lingkup awal.
- Konsep 1.2 (header & menu ala Satu CK) ada sebagai alternatif tampilan; dasar yang dipilih tim adalah **Konsep 3.5**.
