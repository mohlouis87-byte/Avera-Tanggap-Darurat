# AVERA — aplikasi web (Next.js)

Modul Data Inventaris Peralatan dan Kendaraan Tanggap Darurat. Panduan proyek: `../CLAUDE.md` dan `../docs/`.

## Menjalankan lokal

1. Salin `.env.example` menjadi `.env.local`, lalu isi:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY` (Dashboard Supabase › Project Settings › API Keys › Secret keys) — hanya di server
   - `AVERA_DEMO_SECRET` (string acak panjang)
2. `npm install`
3. `npm run dev` lalu buka http://localhost:3000

## Mode demo (tahap presentasi)

Selama `AVERA_MODE_DEMO=true`, tombol pengguna di kanan atas membuka **pemilih peran**: Publik, Operator BPBPK (pilih unit), Admin Pusat, Pimpinan.
Setiap peran masuk ke akun demo `demo-…@avera.test` yang dibuat otomatis, sehingga aturan akses (RLS) di database tetap berlaku.
Setelah disetujui, ganti dengan form login asli dan set `AVERA_MODE_DEMO=false`.

**Jangan aktifkan mode demo di alamat publik yang berisi data asli**: siapa pun bisa memilih peran Admin.

## Struktur

```
src/app/            halaman per menu (Beranda, Depo, Sarpras, …) + actions/
src/components/     shell (header, sidebar, pemilih peran) dan komponen halaman
src/lib/            label (istilah yang bisa diganti), menu & hak akses, sesi, format angka, klien Supabase
src/proxy.ts        penyegar sesi Supabase (Next.js 16: pengganti middleware)
```

Database: `../supabase/migrations/` (0001 skema, 0002 RLS, 0003 log aktivitas & storage).

> Catatan: jangan menjalankan `npm run build` saat `npm run dev` masih berjalan (keduanya memakai folder `.next`); matikan server dev dulu.

## Impor data awal (Tahap 2)

```
npm run impor        # aman dijalankan ulang; data yang sudah ada tidak ditimpa
npm run impor -- --timpa   # kembalikan inventaris/posko/peminjaman ke angka PDF
npm run cek-impor    # bandingkan dengan angka di docs/05-data-awal.md
```
