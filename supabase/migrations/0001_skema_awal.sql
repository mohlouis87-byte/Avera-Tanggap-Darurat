-- AVERA: skema awal (tabel, tipe, indeks).
-- Akses (RLS) di 0002, log aktivitas & storage di 0003. Penjelasan: docs/02-database.md
-- Catatan: dipasang di proyek Supabase yang juga dipakai modul lain (Arlas Geotag),
-- jadi jangan mengubah objek di luar daftar AVERA.

create extension if not exists pgcrypto with schema extensions;

-- ===== Referensi =====
create type peran_pengguna as enum ('operator', 'admin', 'pimpinan');
create type tipe_unit as enum ('pusat', 'bpbpk');
create type jenis_kegiatan as enum ('Mudik Lebaran', 'Nataru', 'Bencana', 'Lainnya');
create type sumber_koordinat as enum ('import_pdf', 'gps_hp', 'exif_foto', 'link_maps', 'manual', 'perkiraan_desa');
create type status_peminjaman as enum ('perlu_dilengkapi', 'aktif', 'kembali');

create table unit_kerja (
  id text primary key,                -- mis. 'jambi', 'pusat'
  nama text not null,
  tipe tipe_unit not null,
  provinsi text[] not null default '{}',
  urutan int not null default 0,
  sumber text
);

create table profil (
  user_id uuid primary key references auth.users on delete cascade,
  nama text,
  peran peran_pengguna not null,
  unit_id text references unit_kerja,  -- wajib untuk operator
  akun_demo boolean not null default false, -- akun simulasi "ganti peran" (tahap presentasi)
  dibuat_pada timestamptz not null default now(),
  check (peran <> 'operator' or unit_id is not null)
);
create index profil_unit_idx on profil (unit_id);

-- Pengaturan yang mudah diubah tanpa migrasi (mis. operator_lihat_nasional)
create table pengaturan (
  kunci text primary key,
  nilai jsonb not null,
  keterangan text,
  diubah_pada timestamptz not null default now()
);

create table kategori (
  id text primary key,                -- kendaraan, sanitasi, air, hunian
  label text not null,
  urutan int not null default 0
);

create table jenis_sarpras (
  id serial primary key,
  nama text not null unique,
  kategori_id text not null references kategori,
  satuan text not null default 'unit',
  ikon text,                          -- null = "no icon"
  urutan int not null default 0,
  aktif boolean not null default true,
  sumber text,
  dibuat_pada timestamptz not null default now()
);
create index jenis_sarpras_kategori_idx on jenis_sarpras (kategori_id);

create table depo (
  id text primary key,                -- mis. 'd-pusat', 'd-jambi'
  unit_id text not null references unit_kerja,
  nama text not null,
  alamat text,
  pic text,
  lat double precision,
  lng double precision,
  sumber_koordinat sumber_koordinat,
  aktif boolean not null default true,
  dihapus_pada timestamptz,           -- soft delete
  sumber text,
  diubah_pada timestamptz not null default now()
);
create index depo_unit_idx on depo (unit_id);

-- Satu baris per depo x jenis
create table inventaris (
  depo_id text not null references depo,
  jenis_id int not null references jenis_sarpras,
  stok int not null default 0 check (stok >= 0),
  di_depo int not null default 0 check (di_depo >= 0),
  dipinjam int not null default 0 check (dipinjam >= 0),
  baik int not null default 0 check (baik >= 0),
  rusak_ringan int not null default 0 check (rusak_ringan >= 0),
  rusak_berat int not null default 0 check (rusak_berat >= 0),
  keterangan text,
  flags text[] not null default '{}', -- ketidakkonsistenan, tampil di Cek Data (tidak ditolak)
  sumber text,                        -- 'Import PDF Okt 2026' atau null
  diubah_pada timestamptz not null default now(),
  diubah_oleh uuid references auth.users,
  primary key (depo_id, jenis_id)
);
create index inventaris_jenis_idx on inventaris (jenis_id);
create index inventaris_flags_idx on inventaris (depo_id) where cardinality(flags) > 0;

create table mutasi (
  id uuid primary key default gen_random_uuid(),
  dari_depo text not null references depo,
  ke_depo text not null references depo,
  jenis_id int not null references jenis_sarpras,
  jumlah int not null check (jumlah > 0),
  catatan text,
  dibuat_pada timestamptz not null default now(),
  dibuat_oleh uuid references auth.users,
  check (dari_depo <> ke_depo)
);
create index mutasi_dari_idx on mutasi (dari_depo);
create index mutasi_ke_idx on mutasi (ke_depo);
create index mutasi_jenis_idx on mutasi (jenis_id);

create table personil (
  id uuid primary key default gen_random_uuid(),
  unit_id text not null references unit_kerja,
  nama text not null,
  peran text,
  keahlian text,
  no_hp text,                         -- data pribadi: hanya unit sendiri, admin, pimpinan
  dibuat_pada timestamptz not null default now(),
  dihapus_pada timestamptz
);
create index personil_unit_idx on personil (unit_id);

-- ===== Kegiatan & posko =====
create table kegiatan (
  id text primary key default gen_random_uuid()::text,
  nama text not null,
  jenis jenis_kegiatan not null,
  tahun int,
  mulai date not null,
  selesai date not null,
  hari_h date,
  harian_mulai date,                  -- tanggal awal rekap pemanfaat harian
  status text not null default 'Persiapan' check (status in ('Persiapan', 'Berjalan', 'Selesai')),
  rujukan_kejadian text,              -- rujukan ke SITABA bila bencana
  ringkasan_pdf jsonb,                -- brief_unit, brief_personil, dll. dari laporan PDF
  sumber text,
  dibuat_pada timestamptz not null default now(),
  check (selesai >= mulai)
);

create table rencana_kegiatan (
  kegiatan_id text references kegiatan on delete cascade,
  unit_id text references unit_kerja,
  jumlah_posko int not null default 0,
  kebutuhan jsonb not null default '{}',     -- {jenis_id: jumlah}
  catatan text,
  diubah_pada timestamptz not null default now(),
  primary key (kegiatan_id, unit_id)
);
create index rencana_kegiatan_unit_idx on rencana_kegiatan (unit_id);

create table posko (
  id text primary key default gen_random_uuid()::text,
  kegiatan_id text not null references kegiatan on delete cascade,
  unit_id text not null references unit_kerja,
  nama text not null,
  provinsi text,
  alamat text,
  lat double precision,
  lng double precision,
  sumber_koordinat sumber_koordinat,
  jumlah_personil int,
  periode_mulai date,
  periode_selesai date,
  periode_teks text,                  -- dari PDF, mis. '20-24 Maret 2026'
  pria_awal int not null default 0,   -- rekap dari PDF
  wanita_awal int not null default 0,
  halaman_pdf int,
  flags text[] not null default '{}',
  sumber text
);
create index posko_kegiatan_idx on posko (kegiatan_id);
create index posko_unit_idx on posko (unit_id);

create table posko_armada (
  posko_id text references posko on delete cascade,
  jenis_id int references jenis_sarpras,
  jumlah int not null check (jumlah > 0),
  primary key (posko_id, jenis_id)
);
create index posko_armada_jenis_idx on posko_armada (jenis_id);

create table log_pemanfaat (
  id uuid primary key default gen_random_uuid(),
  posko_id text not null references posko on delete cascade,
  tanggal date not null,
  pria int not null default 0 check (pria >= 0),
  wanita int not null default 0 check (wanita >= 0),
  dibuat_oleh uuid references auth.users,
  dibuat_pada timestamptz not null default now(),
  unique (posko_id, tanggal)
);

create table foto_posko (
  id uuid primary key default gen_random_uuid(),
  posko_id text not null references posko on delete cascade,
  path text not null unique,          -- Supabase Storage: bucket 'dokumentasi', '{unit_id}/{posko_id}/{file}'
  path_thumb text,
  keterangan text,
  lat double precision,               -- dari EXIF bila ada
  lng double precision,
  diambil_pada timestamptz,
  urutan int,
  halaman_pdf int,
  sumber text,
  dibuat_oleh uuid references auth.users,
  dibuat_pada timestamptz not null default now()
);
create index foto_posko_posko_idx on foto_posko (posko_id);

-- Rekap harian nasional dari PDF (sebelum ada log per posko)
create table pemanfaat_harian_nasional (
  kegiatan_id text references kegiatan on delete cascade,
  tanggal date,
  jumlah int not null,
  sumber text,
  primary key (kegiatan_id, tanggal)
);

create table tren_mudik (
  tahun int primary key,
  lokasi int, provinsi int, durasi text, pemanfaat int, unit int, personil int, puncak text,
  sumber text
);

create table tren_titik (
  nama text, tahun int, pemanfaat int, sumber text,
  primary key (nama, tahun)
);

-- ===== Peminjaman =====
create table peminjaman (
  id uuid primary key default gen_random_uuid(),
  unit_id text not null references unit_kerja,   -- yang meminjamkan
  peminjam text not null,
  pic text, no_hp_pic text,
  kegiatan_id text references kegiatan,
  kegiatan_lain text,                 -- bila bukan kegiatan terdaftar
  rujukan_kejadian text,
  lokasi text,
  tgl_pinjam date,
  rencana_kembali date,
  tgl_kembali date,
  no_surat text,
  dokumen_path text,                  -- Storage bucket 'dokumen', '{unit_id}/{id}/{file}'
  kondisi_pinjam text,
  kondisi_kembali text,
  catatan text,
  keterangan_asli text,               -- teks keterangan dari PDF (draf)
  status status_peminjaman not null default 'aktif',
  sumber text,                        -- 'Import PDF Okt 2026' untuk draf
  dibuat_oleh uuid references auth.users,
  dibuat_pada timestamptz not null default now()
);
-- "Lewat jatuh tempo" = status 'aktif' and rencana_kembali < current_date (hitung di query, tidak disimpan)
create index peminjaman_unit_idx on peminjaman (unit_id);
create index peminjaman_kegiatan_idx on peminjaman (kegiatan_id);

create table peminjaman_item (
  peminjaman_id uuid references peminjaman on delete cascade,
  depo_id text references depo,
  jenis_id int references jenis_sarpras,
  jumlah int not null check (jumlah > 0),
  kembali_rusak_ringan int not null default 0 check (kembali_rusak_ringan >= 0),
  kembali_rusak_berat int not null default 0 check (kembali_rusak_berat >= 0),
  primary key (peminjaman_id, depo_id, jenis_id)
);
create index peminjaman_item_depo_jenis_idx on peminjaman_item (depo_id, jenis_id);
create index peminjaman_item_jenis_idx on peminjaman_item (jenis_id);

create table peminjaman_personil (
  peminjaman_id uuid references peminjaman on delete cascade,
  personil_id uuid references personil,
  primary key (peminjaman_id, personil_id)
);
create index peminjaman_personil_personil_idx on peminjaman_personil (personil_id);

-- ===== Log =====
create table log_aktivitas (
  id bigserial primary key,
  waktu timestamptz not null default now(),
  user_id uuid references auth.users on delete set null,
  aktor text,
  aksi text not null,                 -- menambah / mengubah / menghapus / menonaktifkan
  objek text,                         -- mis. 'inventaris d-jambi × 3'
  tabel text,
  detail text,
  unit_id text references unit_kerja
);
create index log_aktivitas_waktu_idx on log_aktivitas (waktu desc);
create index log_aktivitas_unit_idx on log_aktivitas (unit_id, waktu desc);
create index log_aktivitas_user_idx on log_aktivitas (user_id);
