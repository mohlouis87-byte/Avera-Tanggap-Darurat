-- AVERA Tahap 5: peminjaman (pinjam-pakai) dalam satu transaksi.
-- SECURITY INVOKER: RLS tetap berlaku (operator hanya unitnya, pimpinan tidak bisa mengubah).
-- Aturan (docs/02):
--   catat baru       -> di_depo -= jumlah, dipinjam += jumlah
--   rinci (draf PDF) -> stok tidak berubah; jumlah <= dipinjam − Σ item peminjaman aktif lain
--   tandai kembali   -> dipinjam -= jumlah, di_depo += jumlah, baik -= (RR+RB), RR += RR, RB += RB

-- p: { id?, mode: 'baru'|'rinci', unit_id, peminjam, pic, no_hp_pic, kegiatan_id, kegiatan_lain,
--      rujukan_kejadian, lokasi, tgl_pinjam, rencana_kembali, no_surat, kondisi_pinjam, catatan,
--      items: [{depo_id, jenis_id, jumlah}], personil: [uuid] }
create or replace function public.simpan_peminjaman(p jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := nullif(p->>'id', '')::uuid;
  v_unit text := p->>'unit_id';
  v_mode text := coalesce(p->>'mode', 'baru');
  v_lama public.peminjaman;
  it record;
  inv public.inventaris;
  tersedia int;
begin
  if v_mode not in ('baru', 'rinci') then raise exception 'Mode tidak dikenal'; end if;
  if not privat.boleh_ubah(v_unit) then raise exception 'Tidak berhak mencatat peminjaman unit kerja ini'; end if;
  if coalesce(trim(p->>'peminjam'), '') = '' then raise exception 'Peminjam wajib diisi'; end if;
  if coalesce(trim(p->>'lokasi'), '') = '' then raise exception 'Lokasi pemakaian wajib diisi'; end if;
  if coalesce(p->>'kegiatan_id', '') = '' and coalesce(trim(p->>'kegiatan_lain'), '') = '' then
    raise exception 'Pilih kegiatan atau isi nama kegiatan';
  end if;
  if (p->>'tgl_pinjam') is null or (p->>'rencana_kembali') is null then
    raise exception 'Tanggal pinjam dan rencana kembali wajib diisi';
  end if;
  if (p->>'rencana_kembali')::date < (p->>'tgl_pinjam')::date then
    raise exception 'Rencana kembali tidak boleh sebelum tanggal pinjam';
  end if;
  if jsonb_array_length(coalesce(p->'items', '[]')) = 0 then raise exception 'Tambahkan minimal satu unit'; end if;

  if v_id is not null then
    select * into v_lama from public.peminjaman where id = v_id for update;
    if not found then raise exception 'Peminjaman tidak ditemukan'; end if;
    if v_lama.status <> 'perlu_dilengkapi' then raise exception 'Hanya draf (perlu dilengkapi) yang bisa dirinci ulang'; end if;
    if v_lama.unit_id <> v_unit then raise exception 'Unit kerja tidak sesuai'; end if;
    v_mode := 'rinci';  -- draf dari PDF: angka dipinjam sudah ada di inventaris
  end if;

  -- Periksa & terapkan per depo × jenis (jumlah digabung bila ada baris ganda)
  for it in
    select x.depo_id, x.jenis_id::int as jenis_id, sum(x.jumlah::int)::int as jumlah
    from jsonb_to_recordset(p->'items') as x(depo_id text, jenis_id text, jumlah text)
    group by x.depo_id, x.jenis_id
  loop
    if it.jumlah is null or it.jumlah <= 0 then raise exception 'Jumlah unit harus lebih dari 0'; end if;
    if (select unit_id from public.depo where id = it.depo_id and dihapus_pada is null) is distinct from v_unit then
      raise exception 'Depo % bukan milik unit kerja ini', it.depo_id;
    end if;
    select * into inv from public.inventaris where depo_id = it.depo_id and jenis_id = it.jenis_id for update;
    if v_mode = 'baru' then
      tersedia := coalesce(inv.di_depo, 0);
      if tersedia < it.jumlah then
        raise exception 'Unit tidak cukup di depo: % tersedia % unit, diminta % unit',
          (select nama from public.jenis_sarpras where id = it.jenis_id), tersedia, it.jumlah;
      end if;
      update public.inventaris set di_depo = di_depo - it.jumlah, dipinjam = dipinjam + it.jumlah
      where depo_id = it.depo_id and jenis_id = it.jenis_id;
    else
      tersedia := coalesce(inv.dipinjam, 0) - coalesce((
        select sum(pi.jumlah) from public.peminjaman_item pi join public.peminjaman pm on pm.id = pi.peminjaman_id
        where pm.status = 'aktif' and pi.depo_id = it.depo_id and pi.jenis_id = it.jenis_id
          and pm.id is distinct from v_id), 0);
      if tersedia < it.jumlah then
        raise exception 'Melebihi unit yang belum dirinci: % belum dirinci % unit, diminta % unit',
          (select nama from public.jenis_sarpras where id = it.jenis_id), greatest(tersedia, 0), it.jumlah;
      end if;
    end if;
  end loop;

  if v_id is null then
    insert into public.peminjaman (unit_id, peminjam, pic, no_hp_pic, kegiatan_id, kegiatan_lain, rujukan_kejadian, lokasi,
                                   tgl_pinjam, rencana_kembali, no_surat, kondisi_pinjam, catatan, status, dibuat_oleh)
    values (v_unit, trim(p->>'peminjam'), nullif(trim(p->>'pic'), ''), nullif(trim(p->>'no_hp_pic'), ''),
            nullif(p->>'kegiatan_id', ''),
            case when coalesce(p->>'kegiatan_id', '') = '' then nullif(trim(p->>'kegiatan_lain'), '') end,
            nullif(trim(p->>'rujukan_kejadian'), ''), trim(p->>'lokasi'),
            (p->>'tgl_pinjam')::date, (p->>'rencana_kembali')::date, nullif(trim(p->>'no_surat'), ''),
            nullif(trim(p->>'kondisi_pinjam'), ''), nullif(trim(p->>'catatan'), ''), 'aktif', (select auth.uid()))
    returning id into v_id;
  else
    update public.peminjaman set
    peminjam = trim(p->>'peminjam'),
    pic = nullif(trim(p->>'pic'), ''),
    no_hp_pic = nullif(trim(p->>'no_hp_pic'), ''),
    kegiatan_id = nullif(p->>'kegiatan_id', ''),
    kegiatan_lain = case when coalesce(p->>'kegiatan_id', '') = '' then nullif(trim(p->>'kegiatan_lain'), '') end,
    rujukan_kejadian = nullif(trim(p->>'rujukan_kejadian'), ''),
    lokasi = trim(p->>'lokasi'),
    tgl_pinjam = (p->>'tgl_pinjam')::date,
    rencana_kembali = (p->>'rencana_kembali')::date,
    no_surat = nullif(trim(p->>'no_surat'), ''),
    kondisi_pinjam = nullif(trim(p->>'kondisi_pinjam'), ''),
    catatan = nullif(trim(p->>'catatan'), ''),
    status = 'aktif'
    where id = v_id;
  end if;

  delete from public.peminjaman_item where peminjaman_id = v_id;
  insert into public.peminjaman_item (peminjaman_id, depo_id, jenis_id, jumlah)
  select v_id, x.depo_id, x.jenis_id::int, sum(x.jumlah::int)
  from jsonb_to_recordset(p->'items') as x(depo_id text, jenis_id text, jumlah text)
  group by x.depo_id, x.jenis_id;

  delete from public.peminjaman_personil where peminjaman_id = v_id;
  insert into public.peminjaman_personil (peminjaman_id, personil_id)
  select v_id, pr.id from public.personil pr
  where pr.id in (select (jsonb_array_elements_text(coalesce(p->'personil', '[]')))::uuid)
    and pr.unit_id = v_unit and pr.dihapus_pada is null;

  return v_id;
end $$;

-- p_kondisi: [{depo_id, jenis_id, rr, rb}] jumlah yang kembali rusak (sisanya dianggap baik)
create or replace function public.tandai_kembali(p_id uuid, p_tgl date, p_catatan text, p_kondisi jsonb)
returns void
language plpgsql security invoker set search_path = '' as $$
declare
  pm public.peminjaman;
  it record;
  v_rusak int := 0;
begin
  select * into pm from public.peminjaman where id = p_id for update;
  if not found then raise exception 'Peminjaman tidak ditemukan'; end if;
  if not privat.boleh_ubah(pm.unit_id) then raise exception 'Tidak berhak mengubah peminjaman ini'; end if;
  if pm.status <> 'aktif' then raise exception 'Hanya peminjaman yang sedang dipinjam yang bisa ditandai kembali'; end if;
  if p_tgl is null then raise exception 'Tanggal kembali wajib diisi'; end if;
  if pm.tgl_pinjam is not null and p_tgl < pm.tgl_pinjam then raise exception 'Tanggal kembali tidak boleh sebelum tanggal pinjam'; end if;

  for it in
    select pi.depo_id, pi.jenis_id, pi.jumlah,
           greatest(coalesce(k.rr, 0), 0) as rr, greatest(coalesce(k.rb, 0), 0) as rb
    from public.peminjaman_item pi
    left join jsonb_to_recordset(coalesce(p_kondisi, '[]')) as k(depo_id text, jenis_id int, rr int, rb int)
      on k.depo_id = pi.depo_id and k.jenis_id = pi.jenis_id
    where pi.peminjaman_id = p_id
  loop
    if it.rr + it.rb > it.jumlah then
      raise exception 'Jumlah rusak (% unit) melebihi jumlah dipinjam (% unit)', it.rr + it.rb, it.jumlah;
    end if;
    update public.inventaris set
      dipinjam = greatest(dipinjam - it.jumlah, 0),
      di_depo = di_depo + it.jumlah,
      baik = greatest(baik - (it.rr + it.rb), 0),
      rusak_ringan = rusak_ringan + it.rr,
      rusak_berat = rusak_berat + it.rb
    where depo_id = it.depo_id and jenis_id = it.jenis_id;
    update public.peminjaman_item set kembali_rusak_ringan = it.rr, kembali_rusak_berat = it.rb
    where peminjaman_id = p_id and depo_id = it.depo_id and jenis_id = it.jenis_id;
    v_rusak := v_rusak + it.rr + it.rb;
  end loop;

  update public.peminjaman set
    status = 'kembali',
    tgl_kembali = p_tgl,
    kondisi_kembali = (case when v_rusak > 0 then v_rusak || ' unit kembali rusak' else 'Semua kembali baik' end)
                      || coalesce(' · ' || nullif(trim(p_catatan), ''), '')
  where id = p_id;
end $$;

revoke all on function public.simpan_peminjaman(jsonb), public.tandai_kembali(uuid, date, text, jsonb) from public, anon;
grant execute on function public.simpan_peminjaman(jsonb), public.tandai_kembali(uuid, date, text, jsonb) to authenticated;
