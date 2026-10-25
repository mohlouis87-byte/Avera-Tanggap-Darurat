-- AVERA: akses Publik tahap presentasi (keputusan 25 Okt 2026).
-- Publik boleh membuka Depo, Sarpras, Mudik & Nataru secara read-only dengan TOTAL UNIT saja:
-- tanpa kondisi (baik/RR/RB/belum), tanpa pinjam-pakai, tanpa flags, tanpa personil.
-- Sakelar: pengaturan.publik_lihat_rincian (false = hanya agregat Beranda seperti 0002).

insert into pengaturan (kunci, nilai, keterangan) values
  ('publik_lihat_rincian', 'true',
   'true = Publik boleh melihat total unit per depo × jenis dan daftar posko (tahap presentasi). false = hanya angka total di Beranda.')
on conflict (kunci) do nothing;

create or replace function privat.publik_lihat_rincian() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce((select (nilai)::boolean from public.pengaturan where kunci = 'publik_lihat_rincian'), false) $$;
revoke all on function privat.publik_lihat_rincian() from public;
grant execute on function privat.publik_lihat_rincian() to anon, authenticated;

-- Total unit per depo × jenis (stok saja)
create or replace function public.publik_inventaris()
returns table (depo_id text, unit_id text, jenis_id int, jumlah_unit int)
language sql stable security definer set search_path = '' as $$
  select i.depo_id, d.unit_id, i.jenis_id, i.stok
  from public.inventaris i
  join public.depo d on d.id = i.depo_id and d.aktif and d.dihapus_pada is null
  join public.jenis_sarpras j on j.id = i.jenis_id and j.aktif
  where privat.publik_lihat_rincian()
  order by d.unit_id, i.depo_id, i.jenis_id
$$;

-- Daftar posko: lokasi, personil (jumlah), pemanfaat (orang), periode, armada (unit)
create or replace function public.publik_posko(p_kegiatan text default null)
returns table (
  id text, kegiatan_id text, unit_id text, nama text, provinsi text, alamat text,
  lat double precision, lng double precision, jumlah_personil int,
  pria bigint, wanita bigint, periode_mulai date, periode_selesai date, periode_teks text, armada jsonb
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.kegiatan_id, p.unit_id, p.nama, p.provinsi, p.alamat, p.lat, p.lng, p.jumlah_personil,
         p.pria_awal + coalesce((select sum(l.pria) from public.log_pemanfaat l where l.posko_id = p.id), 0),
         p.wanita_awal + coalesce((select sum(l.wanita) from public.log_pemanfaat l where l.posko_id = p.id), 0),
         p.periode_mulai, p.periode_selesai, p.periode_teks,
         coalesce((select jsonb_object_agg(a.jenis_id, a.jumlah) from public.posko_armada a where a.posko_id = p.id), '{}')
  from public.posko p
  where privat.publik_lihat_rincian()
    and (p_kegiatan is null or p.kegiatan_id = p_kegiatan)
  order by p.halaman_pdf nulls last, p.nama
$$;

-- Depo untuk Publik: tanpa PIC
create or replace function public.publik_depo()
returns table (id text, unit_id text, nama text, alamat text, lat double precision, lng double precision)
language sql stable security definer set search_path = '' as $$
  select d.id, d.unit_id, d.nama, d.alamat, d.lat, d.lng
  from public.depo d
  where d.aktif and d.dihapus_pada is null and privat.publik_lihat_rincian()
  order by d.unit_id, d.id
$$;

revoke all on function public.publik_inventaris(), public.publik_posko(text), public.publik_depo() from public;
grant execute on function public.publik_inventaris(), public.publik_posko(text), public.publik_depo() to anon, authenticated;
-- Kegiatan (nama, tanggal, status) & ringkasan PDF tidak sensitif: boleh dibaca Publik.
grant select on public.kegiatan, public.pemanfaat_harian_nasional, public.tren_mudik, public.tren_titik to anon;
create policy kegiatan_publik on public.kegiatan for select to anon using (true);
create policy pemanfaat_harian_publik on public.pemanfaat_harian_nasional for select to anon using (true);
create policy tren_mudik_publik on public.tren_mudik for select to anon using (true);
create policy tren_titik_publik on public.tren_titik for select to anon using (true);
