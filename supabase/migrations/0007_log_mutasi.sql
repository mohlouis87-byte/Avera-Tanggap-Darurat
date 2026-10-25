-- AVERA: log mutasi lebih jelas ("memindahkan 1 unit … dari depo A ke depo B").
-- Sama dengan 0003, ditambah penanganan khusus tabel mutasi.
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
  rahasia text[] := array['no_hp', 'no_hp_pic'];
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

  if tg_table_name = 'mutasi' then
    -- objek: 'mutasi <dari> → <ke> × <jenis>' ; detail: jumlah & kondisi
    v_aksi := case tg_op when 'INSERT' then 'memindahkan' else v_aksi end;
    v_objek := format('mutasi %s → %s × %s', b->>'dari_depo', b->>'ke_depo', b->>'jenis_id');
    v_detail := format('%s unit, kondisi %s%s', b->>'jumlah', replace(b->>'kondisi', '_', ' '),
                       coalesce(' · ' || (b->>'catatan'), ''));
  else
    v_objek := tg_table_name || ' ' || coalesce(
      b->>'nama',
      b->>'peminjam',
      nullif(concat_ws(' × ', b->>'depo_id', b->>'jenis_id'), ''),
      b->>'id');
  end if;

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
      return null;
    end if;
  end if;

  insert into public.log_aktivitas (user_id, aktor, aksi, objek, tabel, detail, unit_id)
  values (uid,
          coalesce((select nama from public.profil where user_id = uid), 'pengguna'),
          v_aksi, v_objek, tg_table_name, v_detail,
          (select id from public.unit_kerja where id = v_unit));
  return null;
end $$;
revoke all on function privat.catat_aktivitas() from public, anon, authenticated;
