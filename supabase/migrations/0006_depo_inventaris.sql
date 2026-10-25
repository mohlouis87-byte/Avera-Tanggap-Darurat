-- AVERA Tahap 3: aturan konsistensi inventaris (flags), mutasi antar depo, info "terakhir diubah", ikon bawaan.

-- ===== Flags otomatis =====
-- Aturan (docs/02): di_depo + dipinjam = stok; baik + RR + RB <= stok (sisanya = belum terdata).
-- Pelanggaran TIDAK ditolak, tetapi ditandai flag berawalan 'Aturan:' (muncul di Cek Data).
-- Flag lain (dari impor PDF) dipertahankan, kecuali pembaruan mengirim flags baru secara eksplisit
-- (form Edit mengirim flags = '{}' = operator sudah memeriksa baris ini).
-- Skrip impor (tanpa auth.uid) menyimpan flags apa adanya.
create or replace function privat.hitung_flags_inventaris() returns trigger
language plpgsql set search_path = '' as $$
declare
  lain text[];
  aturan text[] := '{}';
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  lain := case when tg_op = 'UPDATE' and new.flags is not distinct from old.flags then old.flags else new.flags end;
  lain := array(select f from unnest(coalesce(lain, '{}')) f where f not like 'Aturan:%');
  if new.di_depo + new.dipinjam <> new.stok then
    aturan := aturan || format('Aturan: di depo %s + dipinjam %s unit tidak sama dengan stok %s unit',
                               new.di_depo, new.dipinjam, new.stok);
  end if;
  if new.baik + new.rusak_ringan + new.rusak_berat > new.stok then
    aturan := aturan || format('Aturan: baik %s + RR %s + RB %s unit melebihi stok %s unit',
                               new.baik, new.rusak_ringan, new.rusak_berat, new.stok);
  end if;
  new.flags := lain || aturan;
  return new;
end $$;
revoke all on function privat.hitung_flags_inventaris() from public, anon, authenticated;

create trigger inventaris_flags before insert or update on public.inventaris
  for each row execute function privat.hitung_flags_inventaris();

-- ===== Mutasi antar depo (satu unit kerja) =====
alter table public.mutasi add column if not exists kondisi text not null default 'baik'
  check (kondisi in ('baik', 'rusak_ringan', 'rusak_berat', 'belum'));

-- SECURITY INVOKER: RLS tetap berlaku (operator hanya depo unitnya, pimpinan tidak bisa).
create or replace function public.mutasi_unit(
  p_dari text, p_ke text, p_jenis int, p_jumlah int, p_kondisi text, p_catatan text default null
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  a public.inventaris;
  u_dari text;
  u_ke text;
  tersedia int;
begin
  if p_jumlah is null or p_jumlah <= 0 then raise exception 'Jumlah harus lebih dari 0 unit'; end if;
  if p_dari = p_ke then raise exception 'Depo asal dan tujuan sama'; end if;
  if p_kondisi not in ('baik', 'rusak_ringan', 'rusak_berat', 'belum') then raise exception 'Kondisi tidak dikenal'; end if;

  select unit_id into u_dari from public.depo where id = p_dari and dihapus_pada is null;
  select unit_id into u_ke from public.depo where id = p_ke and dihapus_pada is null and aktif;
  if u_dari is null or u_ke is null then raise exception 'Depo tidak ditemukan atau nonaktif'; end if;
  if u_dari <> u_ke then raise exception 'Mutasi hanya antar depo dalam unit kerja yang sama'; end if;
  if not privat.boleh_ubah(u_dari) then raise exception 'Tidak berhak mengubah data unit kerja ini'; end if;

  select * into a from public.inventaris where depo_id = p_dari and jenis_id = p_jenis for update;
  if not found or a.di_depo < p_jumlah then
    raise exception 'Unit di depo asal tidak cukup: ada % unit di depo (unit yang dipinjam tidak bisa dipindah)', coalesce(a.di_depo, 0);
  end if;
  tersedia := case p_kondisi
    when 'baik' then a.baik when 'rusak_ringan' then a.rusak_ringan when 'rusak_berat' then a.rusak_berat
    else greatest(a.stok - a.baik - a.rusak_ringan - a.rusak_berat, 0) end;
  if tersedia < p_jumlah then
    raise exception 'Unit dengan kondisi itu tidak cukup: ada % unit', tersedia;
  end if;

  update public.inventaris set
    stok = stok - p_jumlah,
    di_depo = di_depo - p_jumlah,
    baik = baik - case when p_kondisi = 'baik' then p_jumlah else 0 end,
    rusak_ringan = rusak_ringan - case when p_kondisi = 'rusak_ringan' then p_jumlah else 0 end,
    rusak_berat = rusak_berat - case when p_kondisi = 'rusak_berat' then p_jumlah else 0 end
  where depo_id = p_dari and jenis_id = p_jenis;

  insert into public.inventaris as i (depo_id, jenis_id, stok, di_depo, baik, rusak_ringan, rusak_berat)
  values (p_ke, p_jenis, p_jumlah, p_jumlah,
          case when p_kondisi = 'baik' then p_jumlah else 0 end,
          case when p_kondisi = 'rusak_ringan' then p_jumlah else 0 end,
          case when p_kondisi = 'rusak_berat' then p_jumlah else 0 end)
  on conflict (depo_id, jenis_id) do update set
    stok = i.stok + excluded.stok,
    di_depo = i.di_depo + excluded.di_depo,
    baik = i.baik + excluded.baik,
    rusak_ringan = i.rusak_ringan + excluded.rusak_ringan,
    rusak_berat = i.rusak_berat + excluded.rusak_berat;

  insert into public.mutasi (dari_depo, ke_depo, jenis_id, jumlah, kondisi, catatan, dibuat_oleh)
  values (p_dari, p_ke, p_jenis, p_jumlah, p_kondisi, nullif(trim(p_catatan), ''), (select auth.uid()));
end $$;
revoke all on function public.mutasi_unit(text, text, int, int, text, text) from public, anon;
grant execute on function public.mutasi_unit(text, text, int, int, text, text) to authenticated;

-- ===== "Terakhir diubah ... oleh ..." per unit kerja =====
-- Operator tidak membaca log_aktivitas; fungsi ini hanya memberi waktu & nama pelaku terakhir.
create or replace function public.terakhir_diubah(p_unit text)
returns table (waktu timestamptz, aktor text)
language sql stable security definer set search_path = '' as $$
  select l.waktu, l.aktor from public.log_aktivitas l
  where l.unit_id = p_unit and privat.boleh_lihat(p_unit)
  order by l.waktu desc limit 1
$$;
revoke all on function public.terakhir_diubah(text) from public, anon;
grant execute on function public.terakhir_diubah(text) to authenticated;

-- ===== Ikon bawaan untuk 15 jenis awal (jenis baru tanpa ikon = "no icon") =====
update public.jenis_sarpras set ikon = 'bawaan:' || id where id between 1 and 15 and ikon is null;
