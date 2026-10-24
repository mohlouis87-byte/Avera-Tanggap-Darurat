-- AVERA: akses per peran, ditegakkan di database (RLS).
-- Peran: publik (anon) · operator (unit sendiri) · admin (semua) · pimpinan (lihat semua, tidak mengubah).
-- Fungsi bantu ada di skema `privat` (tidak diekspos lewat Data API).

create schema if not exists privat;
grant usage on schema privat to anon, authenticated;

-- ===== Pengaturan awal =====
insert into pengaturan (kunci, nilai, keterangan) values
  ('operator_lihat_nasional', 'false',
   'true = operator BPBPK boleh melihat data unit kerja lain (read-only). Personil & peminjaman tetap hanya unit sendiri.')
on conflict (kunci) do nothing;

-- ===== Fungsi bantu =====
create or replace function privat.peran_saya() returns public.peran_pengguna
language sql stable security definer set search_path = '' as
$$ select peran from public.profil where user_id = (select auth.uid()) $$;

create or replace function privat.unit_saya() returns text
language sql stable security definer set search_path = '' as
$$ select unit_id from public.profil where user_id = (select auth.uid()) $$;

create or replace function privat.operator_lihat_nasional() returns boolean
language sql stable security definer set search_path = '' as
$$ select coalesce((select (nilai)::boolean from public.pengaturan where kunci = 'operator_lihat_nasional'), false) $$;

create or replace function privat.admin() returns boolean
language sql stable set search_path = '' as
$$ select coalesce(privat.peran_saya() = 'admin', false) $$;

-- Boleh mengubah data unit u: admin, atau operator unit itu.
create or replace function privat.boleh_ubah(u text) returns boolean
language sql stable set search_path = '' as
$$ select coalesce(privat.peran_saya() = 'admin'
       or (privat.peran_saya() = 'operator' and privat.unit_saya() = u), false) $$;

-- Boleh melihat data unit u: admin, pimpinan, operator unit itu
-- (atau semua unit bila pengaturan operator_lihat_nasional = true).
create or replace function privat.boleh_lihat(u text) returns boolean
language sql stable set search_path = '' as
$$ select coalesce(privat.peran_saya() in ('admin', 'pimpinan')
       or (privat.peran_saya() = 'operator'
           and (privat.unit_saya() = u or privat.operator_lihat_nasional())), false) $$;

-- Data pribadi (personil, peminjaman): tidak ikut pengaturan nasional.
create or replace function privat.boleh_lihat_pribadi(u text) returns boolean
language sql stable set search_path = '' as
$$ select coalesce(privat.peran_saya() in ('admin', 'pimpinan')
       or (privat.peran_saya() = 'operator' and privat.unit_saya() = u), false) $$;

-- Pemetaan baris anak ke unit kerja (security definer agar tidak terhalang RLS induknya)
create or replace function privat.unit_depo(d text) returns text
language sql stable security definer set search_path = '' as
$$ select unit_id from public.depo where id = d $$;

create or replace function privat.unit_posko(p text) returns text
language sql stable security definer set search_path = '' as
$$ select unit_id from public.posko where id = p $$;

create or replace function privat.unit_peminjaman(p uuid) returns text
language sql stable security definer set search_path = '' as
$$ select unit_id from public.peminjaman where id = p $$;

revoke all on all functions in schema privat from public;
grant execute on all functions in schema privat to anon, authenticated;

-- ===== Hak tabel (Data API) =====
-- Hanya tabel AVERA; tabel modul lain di proyek ini tidak disentuh.
do $$
declare t text;
begin
  foreach t in array array[
    'unit_kerja','profil','pengaturan','kategori','jenis_sarpras','depo','inventaris','mutasi',
    'personil','kegiatan','rencana_kegiatan','posko','posko_armada','log_pemanfaat','foto_posko',
    'pemanfaat_harian_nasional','tren_mudik','tren_titik','peminjaman','peminjaman_item',
    'peminjaman_personil','log_aktivitas']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant usage on all sequences in schema public to authenticated;
-- Publik hanya membaca referensi nama (bukan kondisi / pinjam-pakai / personil)
grant select on public.unit_kerja, public.kategori, public.jenis_sarpras to anon;

-- ===== Kebijakan =====
-- Pembuat kebijakan sementara: satu kebijakan per perintah (menghindari tumpang-tindih SELECT).
create or replace function privat.buat_kebijakan(tabel text, lihat text, ubah text) returns void
language plpgsql set search_path = '' as $$
begin
  execute format('create policy %I on public.%I for select to authenticated using (%s)', tabel || '_lihat', tabel, lihat);
  execute format('create policy %I on public.%I for insert to authenticated with check (%s)', tabel || '_tambah', tabel, ubah);
  execute format('create policy %I on public.%I for update to authenticated using (%s) with check (%s)', tabel || '_ubah', tabel, ubah, ubah);
  execute format('create policy %I on public.%I for delete to authenticated using (%s)', tabel || '_hapus', tabel, ubah);
end $$;

-- Referensi: semua bisa baca, hanya admin mengubah
select privat.buat_kebijakan('kategori',      'true', '(select privat.admin())');
select privat.buat_kebijakan('jenis_sarpras', 'true', '(select privat.admin())');
select privat.buat_kebijakan('unit_kerja',    'true', '(select privat.admin())');
select privat.buat_kebijakan('pengaturan',    'true', '(select privat.admin())');
select privat.buat_kebijakan('kegiatan',      'true', '(select privat.admin())');
select privat.buat_kebijakan('pemanfaat_harian_nasional', 'true', '(select privat.admin())');
select privat.buat_kebijakan('tren_mudik',    'true', '(select privat.admin())');
select privat.buat_kebijakan('tren_titik',    'true', '(select privat.admin())');
create policy kategori_publik on public.kategori for select to anon using (true);
create policy jenis_sarpras_publik on public.jenis_sarpras for select to anon using (aktif);
create policy unit_kerja_publik on public.unit_kerja for select to anon using (true);

-- Profil: lihat milik sendiri (admin/pimpinan lihat semua); hanya admin mengubah
select privat.buat_kebijakan('profil',
  'user_id = (select auth.uid()) or (select privat.peran_saya()) in (''admin'', ''pimpinan'')',
  '(select privat.admin())');

-- Data per unit kerja
select privat.buat_kebijakan('depo',             'privat.boleh_lihat(unit_id)', 'privat.boleh_ubah(unit_id)');
select privat.buat_kebijakan('rencana_kegiatan', 'privat.boleh_lihat(unit_id)', 'privat.boleh_ubah(unit_id)');
select privat.buat_kebijakan('posko',            'privat.boleh_lihat(unit_id)', 'privat.boleh_ubah(unit_id)');
select privat.buat_kebijakan('personil',   'privat.boleh_lihat_pribadi(unit_id)', 'privat.boleh_ubah(unit_id)');
select privat.buat_kebijakan('peminjaman', 'privat.boleh_lihat_pribadi(unit_id)', 'privat.boleh_ubah(unit_id)');

select privat.buat_kebijakan('inventaris',
  'privat.boleh_lihat(privat.unit_depo(depo_id))', 'privat.boleh_ubah(privat.unit_depo(depo_id))');
select privat.buat_kebijakan('mutasi',
  'privat.boleh_lihat(privat.unit_depo(dari_depo)) or privat.boleh_lihat(privat.unit_depo(ke_depo))',
  'privat.boleh_ubah(privat.unit_depo(dari_depo)) and privat.boleh_ubah(privat.unit_depo(ke_depo))');
select privat.buat_kebijakan('posko_armada',
  'privat.boleh_lihat(privat.unit_posko(posko_id))', 'privat.boleh_ubah(privat.unit_posko(posko_id))');
select privat.buat_kebijakan('log_pemanfaat',
  'privat.boleh_lihat(privat.unit_posko(posko_id))', 'privat.boleh_ubah(privat.unit_posko(posko_id))');
select privat.buat_kebijakan('foto_posko',
  'privat.boleh_lihat(privat.unit_posko(posko_id))', 'privat.boleh_ubah(privat.unit_posko(posko_id))');
select privat.buat_kebijakan('peminjaman_item',
  'privat.boleh_lihat_pribadi(privat.unit_peminjaman(peminjaman_id))', 'privat.boleh_ubah(privat.unit_peminjaman(peminjaman_id))');
select privat.buat_kebijakan('peminjaman_personil',
  'privat.boleh_lihat_pribadi(privat.unit_peminjaman(peminjaman_id))', 'privat.boleh_ubah(privat.unit_peminjaman(peminjaman_id))');

-- Log aktivitas: dibaca admin & pimpinan; ditulis oleh trigger (0003). Tidak bisa diubah/dihapus.
create policy log_aktivitas_lihat on public.log_aktivitas for select to authenticated
  using ((select privat.peran_saya()) in ('admin', 'pimpinan'));
revoke insert, update, delete on public.log_aktivitas from authenticated;

drop function privat.buat_kebijakan(text, text, text);

-- ===== Agregat untuk publik =====
-- Sengaja SECURITY DEFINER dan bisa dipanggil anon: hanya mengembalikan TOTAL
-- (tanpa kondisi, pinjam-pakai, flags, personil). Lihat CLAUDE.md "Aturan tampilan" no. 3.

create or replace function public.publik_total_per_jenis()
returns table (jenis_id int, nama text, kategori_id text, satuan text, jumlah_unit bigint)
language sql stable security definer set search_path = '' as $$
  select j.id, j.nama, j.kategori_id, j.satuan, coalesce(sum(i.stok), 0)
  from public.jenis_sarpras j
  left join (public.inventaris i join public.depo d on d.id = i.depo_id and d.dihapus_pada is null)
    on i.jenis_id = j.id
  where j.aktif
  group by j.id
  order by j.urutan, j.id
$$;

create or replace function public.publik_titik_depo()
returns table (depo_id text, unit_id text, unit_nama text, nama text, lat double precision, lng double precision, jumlah_unit bigint)
language sql stable security definer set search_path = '' as $$
  select d.id, d.unit_id, u.nama, d.nama, d.lat, d.lng, coalesce(sum(i.stok), 0)
  from public.depo d
  join public.unit_kerja u on u.id = d.unit_id
  left join public.inventaris i on i.depo_id = d.id
  where d.aktif and d.dihapus_pada is null
  group by d.id, u.nama, u.urutan
  order by u.urutan, d.id
$$;

create or replace function public.publik_ringkasan()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'total_unit', (select coalesce(sum(i.stok), 0) from public.inventaris i
                   join public.depo d on d.id = i.depo_id and d.dihapus_pada is null
                   join public.jenis_sarpras j on j.id = i.jenis_id and j.aktif),
    'jumlah_jenis', (select count(*) from public.jenis_sarpras where aktif),
    'depo_aktif', (select count(*) from public.depo where aktif and dihapus_pada is null),
    'kegiatan_berikutnya', (
      select jsonb_build_object('id', k.id, 'nama', k.nama, 'mulai', k.mulai, 'hari_h', k.hari_h)
      from public.kegiatan k where k.status <> 'Selesai' and coalesce(k.hari_h, k.mulai) >= current_date
      order by coalesce(k.hari_h, k.mulai) limit 1),
    'kegiatan_terakhir', (
      select jsonb_build_object('id', k.id, 'nama', k.nama,
        'posko', (select count(*) from public.posko p where p.kegiatan_id = k.id),
        'pemanfaat', (select coalesce(sum(p.pria_awal + p.wanita_awal), 0) from public.posko p where p.kegiatan_id = k.id)
                   + (select coalesce(sum(l.pria + l.wanita), 0) from public.log_pemanfaat l
                      join public.posko p on p.id = l.posko_id where p.kegiatan_id = k.id))
      from public.kegiatan k where exists (select 1 from public.posko p where p.kegiatan_id = k.id)
      order by k.selesai desc limit 1)
  )
$$;

revoke all on function public.publik_total_per_jenis(), public.publik_titik_depo(), public.publik_ringkasan() from public;
grant execute on function public.publik_total_per_jenis(), public.publik_titik_depo(), public.publik_ringkasan() to anon, authenticated;
