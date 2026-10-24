# 02 — Database (Supabase)

Draf migrasi: `supabase/migrations/0001_skema_awal.sql`. Ini titik awal; Claude Code boleh menyempurnakan (indeks, trigger, kebijakan RLS lengkap) asalkan konsep di bawah tetap.

## Tabel utama

| Tabel | Isi | Catatan |
|---|---|---|
| `unit_kerja` | Depo Pusat + 34 BPBPK | id pendek: `pusat`, `jambi`, `sumut`, … (lihat seed) |
| `profil` | peran & unit pengguna | operator wajib punya `unit_id` |
| `kategori`, `jenis_sarpras` | 4 kategori, 15 jenis awal | jenis baru boleh ditambah admin; `ikon` null = "no icon" |
| `depo` | lokasi penyimpanan per unit | koordinat + `sumber_koordinat`; hapus = soft delete |
| `inventaris` | 1 baris per depo × jenis | stok, di_depo, dipinjam, baik, RR, RB, keterangan, **flags** |
| `mutasi` | pindah unit antardepo | |
| `personil` | Tim TD per unit | **data pribadi** (no. HP): RLS ketat |
| `kegiatan`, `rencana_kegiatan` | Mudik/Nataru/Bencana | `rujukan_kejadian` untuk SITABA |
| `posko`, `posko_armada` | posko per kegiatan | `pria_awal/wanita_awal` = rekap PDF |
| `log_pemanfaat` | jumlah pria/wanita per hari per posko | total posko = awal + jumlah log |
| `foto_posko` | dokumentasi | file di Storage bucket `dokumentasi` |
| `peminjaman`, `peminjaman_item`, `peminjaman_personil` | pinjam-pakai | status `perlu_dilengkapi` untuk draf PDF |
| `pemanfaat_harian_nasional`, `tren_mudik`, `tren_titik` | data historis PDF | |
| `log_aktivitas` | jejak perubahan | isi lewat trigger atau server action |

## Aturan konsistensi

- `di_depo + dipinjam = stok` dan `baik + rusak_ringan + rusak_berat ≤ stok` (selisih = belum terdata). Jangan tolak data impor yang melanggar; isi `flags`.
- **Siap pakai** (per baris) = `min(baik, di_depo)`.
- Simpan peminjaman baru → `di_depo -= jumlah`, `dipinjam += jumlah` per item (dalam satu transaksi/RPC).
- Tandai kembali → `dipinjam -= jumlah`, `di_depo += jumlah`, dan bila ada yang rusak: `baik -= (rr+rb)`, `rusak_ringan += rr`, `rusak_berat += rb`.
- "Rinci" draf dari PDF → buat peminjaman tanpa mengubah stok.
- **Belum dirinci** per depo × jenis = `inventaris.dipinjam − Σ item peminjaman aktif`.
- Status "Lewat jatuh tempo" dihitung, tidak disimpan.

## Akses (RLS)

Fungsi bantu: `peran_saya()`, `unit_saya()`, `boleh_ubah(unit)`, `boleh_lihat(unit)`.
- Operator: ubah hanya baris milik unitnya; lihat data unitnya (keputusan apakah operator boleh melihat data nasional read-only **belum final** → buat mudah diubah).
- Admin: semua.
- Pimpinan: lihat semua, tidak bisa ubah.
- Publik (`anon`): **hanya view agregat** (total per jenis, total nasional, jumlah depo aktif, kegiatan berikutnya). Tidak boleh membaca kondisi, pinjam-pakai, flags, personil.

## Storage

- `dokumentasi/` foto posko (perkecil di klien sebelum unggah, simpan juga thumbnail).
- `dokumen/` surat/BAST peminjaman (privat, akses sesuai unit).

## Kode wilayah

Untuk tahap berikutnya (batas wilayah): tambahkan `kode_wilayah` (kode Kemendagri, mis. `15.05`) ke `depo` dan `posko`, diisi otomatis dari koordinat (PostGIS point-in-polygon) setelah data batas wilayah tersedia.
