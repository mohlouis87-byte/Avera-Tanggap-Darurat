-- AVERA Tahap 8: laporan Draf -> Final (docs/03). Laporan final dikunci: snapshot data + waktu + siapa.
-- unit_id null = laporan nasional (hanya admin yang memfinalkan; admin & pimpinan yang melihat).
-- unit_id terisi = laporan balai (operator unit itu atau admin memfinalkan).

create table laporan_final (
  id uuid primary key default gen_random_uuid(),
  jenis text not null check (jenis in ('kegiatan', 'inventaris')),
  kegiatan_id text references kegiatan on delete restrict,
  unit_id text references unit_kerja,
  judul text not null,
  snapshot jsonb not null,
  difinalkan_oleh uuid references auth.users on delete set null default auth.uid(),
  difinalkan_nama text,
  difinalkan_pada timestamptz not null default now(),
  check ((jenis = 'kegiatan') = (kegiatan_id is not null))
);
create index laporan_final_kegiatan_idx on laporan_final (kegiatan_id);
create index laporan_final_unit_idx on laporan_final (unit_id);
-- Satu laporan final per jenis × kegiatan × cakupan
create unique index laporan_final_unik on laporan_final (jenis, coalesce(kegiatan_id, ''), coalesce(unit_id, ''));

alter table laporan_final enable row level security;
revoke all on laporan_final from anon, authenticated;
grant select, insert on laporan_final to authenticated;

create policy laporan_final_lihat on laporan_final for select to authenticated
  using (case when unit_id is null then (select privat.peran_saya()) in ('admin', 'pimpinan') else privat.boleh_lihat_pribadi(unit_id) end);
create policy laporan_final_tambah on laporan_final for insert to authenticated
  with check (case when unit_id is null then (select privat.admin()) else privat.boleh_ubah(unit_id) end);
-- Tanpa kebijakan update/delete: laporan final tidak bisa diubah atau dihapus siapa pun lewat aplikasi.

create trigger laporan_final_log after insert on public.laporan_final
  for each row execute function privat.catat_aktivitas();
