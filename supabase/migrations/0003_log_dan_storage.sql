-- AVERA: jejak perubahan (log_aktivitas) lewat trigger, cap waktu ubah, dan bucket Storage.

-- ===== Cap waktu & pengubah =====
create or replace function privat.cap_diubah() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.diubah_pada := now();
  if tg_table_name = 'inventaris' and (select auth.uid()) is not null then
    new.diubah_oleh := (select auth.uid());
  end if;
  return new;
end $$;

create trigger inventaris_cap_diubah before update on public.inventaris
  for each row execute function privat.cap_diubah();
create trigger depo_cap_diubah before update on public.depo
  for each row execute function privat.cap_diubah();
create trigger rencana_kegiatan_cap_diubah before update on public.rencana_kegiatan
  for each row execute function privat.cap_diubah();

-- ===== Log aktivitas =====
-- Dicatat hanya untuk perubahan oleh pengguna (auth.uid() ada). Skrip impor memakai
-- kunci service role sehingga tidak membanjiri log.
create or replace function privat.catat_aktivitas() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  baru jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  lama jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  b jsonb := coalesce(baru, lama);
  v_aksi text;
  v_unit text;
  v_objek text;
  v_detail text;
  rahasia text[] := array['no_hp', 'no_hp_pic'];  -- jangan salin data pribadi ke log
begin
  if uid is null then
    return null;
  end if;

  v_aksi := case tg_op when 'INSERT' then 'menambah' when 'DELETE' then 'menghapus' else 'mengubah' end;
  if tg_op = 'UPDATE' then
    if (lama->>'dihapus_pada') is null and (baru->>'dihapus_pada') is not null then
      v_aksi := 'menghapus';
    elsif (lama->>'aktif')::boolean is true and (baru->>'aktif')::boolean is false then
      v_aksi := 'menonaktifkan';
    end if;
  end if;

  v_unit := coalesce(
    b->>'unit_id',
    privat.unit_depo(coalesce(b->>'depo_id', b->>'dari_depo')),
    privat.unit_posko(b->>'posko_id'),
    case when b ? 'peminjaman_id' then privat.unit_peminjaman((b->>'peminjaman_id')::uuid) end);

  v_objek := tg_table_name || ' ' || coalesce(
    b->>'nama',
    b->>'peminjam',
    nullif(concat_ws(' × ', b->>'depo_id', b->>'jenis_id'), ''),
    b->>'id');

  if tg_op = 'UPDATE' then
    select string_agg(
             case when key = any(rahasia) then key || ' diubah'
                  else key || ': ' || coalesce(lama->>key, '–') || ' → ' || coalesce(value #>> '{}', '–') end,
             '; ' order by key)
      into v_detail
    from jsonb_each(baru)
    where key not in ('diubah_pada', 'diubah_oleh')
      and (lama->key) is distinct from value;
    if v_detail is null then
      return null;  -- tidak ada perubahan berarti
    end if;
  end if;

  insert into public.log_aktivitas (user_id, aktor, aksi, objek, tabel, detail, unit_id)
  values (uid,
          coalesce((select nama from public.profil where user_id = uid), 'pengguna'),
          v_aksi, v_objek, tg_table_name, v_detail,
          (select id from public.unit_kerja where id = v_unit));
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'jenis_sarpras','depo','inventaris','mutasi','personil','kegiatan','rencana_kegiatan',
    'posko','posko_armada','log_pemanfaat','foto_posko','peminjaman','peminjaman_item','pengaturan','profil']
  loop
    execute format(
      'create trigger %I after insert or update or delete on public.%I for each row execute function privat.catat_aktivitas()',
      t || '_log', t);
  end loop;
end $$;

revoke all on function privat.cap_diubah(), privat.catat_aktivitas() from public, anon, authenticated;

-- ===== Storage =====
-- dokumentasi: foto posko, path '{unit_id}/{posko_id}/{file}'
-- dokumen    : surat/BAST peminjaman, path '{unit_id}/{peminjaman_id}/{file}'
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('dokumentasi', 'dokumentasi', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('dokumen', 'dokumen', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy avera_dokumentasi_lihat on storage.objects for select to authenticated
  using (bucket_id = 'dokumentasi' and privat.boleh_lihat((storage.foldername(name))[1]));
create policy avera_dokumentasi_tambah on storage.objects for insert to authenticated
  with check (bucket_id = 'dokumentasi' and privat.boleh_ubah((storage.foldername(name))[1]));
create policy avera_dokumentasi_ubah on storage.objects for update to authenticated
  using (bucket_id = 'dokumentasi' and privat.boleh_ubah((storage.foldername(name))[1]))
  with check (bucket_id = 'dokumentasi' and privat.boleh_ubah((storage.foldername(name))[1]));
create policy avera_dokumentasi_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'dokumentasi' and privat.boleh_ubah((storage.foldername(name))[1]));

create policy avera_dokumen_lihat on storage.objects for select to authenticated
  using (bucket_id = 'dokumen' and privat.boleh_lihat_pribadi((storage.foldername(name))[1]));
create policy avera_dokumen_tambah on storage.objects for insert to authenticated
  with check (bucket_id = 'dokumen' and privat.boleh_ubah((storage.foldername(name))[1]));
create policy avera_dokumen_ubah on storage.objects for update to authenticated
  using (bucket_id = 'dokumen' and privat.boleh_ubah((storage.foldername(name))[1]))
  with check (bucket_id = 'dokumen' and privat.boleh_ubah((storage.foldername(name))[1]));
create policy avera_dokumen_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'dokumen' and privat.boleh_ubah((storage.foldername(name))[1]));
