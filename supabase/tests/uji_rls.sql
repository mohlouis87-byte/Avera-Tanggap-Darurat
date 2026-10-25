-- AVERA: uji aturan akses (RLS) per peran. Aman dijalankan ulang: semua perubahan di-ROLLBACK.
-- Butuh akun: Operator Jambi, Admin Pusat, Pimpinan (dibuat otomatis lewat "Ganti akun").
-- Hasil: satu baris per uji dengan kolom lulus = true/false.
--
-- Arti harapan:
--   'boleh'   = perintah berhasil dan mengenai >= 1 baris
--   'ditolak' = ditolak (error izin) atau tidak mengenai baris apa pun (RLS menyaring diam-diam)
--   '=N' / '>N' = jumlah baris hasil SELECT

begin;

create temp table hasil (no serial, peran text, uji text, harap text, dapat text, lulus boolean) on commit drop;

do $$
declare
  akun jsonb := jsonb_build_object(
    'operator', (select user_id from profil where nama = 'Operator Jambi'),
    'admin', (select user_id from profil where nama = 'Admin Pusat'),
    'pimpinan', (select user_id from profil where nama = 'Pimpinan'));
  t record;
  n bigint;
  dapat text;
  ok boolean;
begin
  if akun->>'operator' is null or akun->>'admin' is null or akun->>'pimpinan' is null then
    raise exception 'Akun Operator Jambi / Admin Pusat / Pimpinan belum ada. Buka masing-masing sekali lewat "Ganti akun".';
  end if;

  for t in select * from (values
    -- ===== Publik (anon) =====
    ('anon', 'baca inventaris (kondisi)',        'select count(*) from inventaris',                  'ditolak'),
    ('anon', 'baca peminjaman',                  'select count(*) from peminjaman',                  'ditolak'),
    ('anon', 'baca personil',                    'select count(*) from personil',                    'ditolak'),
    ('anon', 'baca posko (tabel)',               'select count(*) from posko',                       'ditolak'),
    ('anon', 'baca log aktivitas',               'select count(*) from log_aktivitas',               'ditolak'),
    ('anon', 'baca profil',                      'select count(*) from profil',                      'ditolak'),
    ('anon', 'baca jenis (referensi)',           'select count(*) from jenis_sarpras',               '>0'),
    ('anon', 'baca kegiatan',                    'select count(*) from kegiatan',                    '>0'),
    ('anon', 'publik_ringkasan total unit',      'select (publik_ringkasan()->>''total_unit'')::int', '>0'),
    ('anon', 'publik_inventaris (stok saja)',    'select count(*) from publik_inventaris()',         '>0'),
    ('anon', 'publik_posko',                     'select count(*) from publik_posko()',              '>0'),
    ('anon', 'foto dokumentasi (storage)',       'select count(*) from storage.objects where bucket_id = ''dokumentasi''', '=0'),
    ('anon', 'ubah jenis',                       'update jenis_sarpras set satuan = satuan where id = 1', 'ditolak'),
    ('anon', 'mutasi_unit',                      'select mutasi_unit(''d-jambi'', ''d-jambi'', 1, 1, ''baik'')', 'ditolak'),

    -- ===== Operator Jambi =====
    ('operator', 'baca inventaris (hanya Jambi)', 'select count(*) from inventaris',                 '=15'),
    ('operator', 'baca depo (hanya Jambi)',       'select count(*) from depo',                       '=1'),
    ('operator', 'baca posko (hanya Jambi)',      'select count(*) from posko',                      '=1'),
    ('operator', 'baca peminjaman (hanya Jambi)', 'select count(*) from peminjaman where unit_id <> ''jambi''', '=0'),
    ('operator', 'baca log aktivitas',            'select count(*) from log_aktivitas',              '=0'),
    ('operator', 'baca profil orang lain',        'select count(*) from profil where nama <> ''Operator Jambi''', '=0'),
    ('operator', 'foto dokumentasi unit lain',    'select count(*) from storage.objects where bucket_id = ''dokumentasi'' and name not like ''jambi/%''', '=0'),
    ('operator', 'foto dokumentasi Jambi',        'select count(*) from storage.objects where bucket_id = ''dokumentasi'' and name like ''jambi/%''', '>0'),
    ('operator', 'ubah inventaris Jambi',         'update inventaris set keterangan = keterangan where depo_id = ''d-jambi'' and jenis_id = 1', 'boleh'),
    ('operator', 'ubah inventaris Aceh',          'update inventaris set keterangan = keterangan where depo_id = ''d-aceh'' and jenis_id = 1', 'ditolak'),
    ('operator', 'tambah personil Jambi',         'insert into personil (unit_id, nama) values (''jambi'', ''Uji RLS'')', 'boleh'),
    ('operator', 'tambah personil Aceh',          'insert into personil (unit_id, nama) values (''aceh'', ''Uji RLS'')', 'ditolak'),
    ('operator', 'tambah depo Aceh',              'insert into depo (id, unit_id, nama) values (''d-uji-rls'', ''aceh'', ''Uji'')', 'ditolak'),
    ('operator', 'ubah posko Jambi',              'update posko set alamat = alamat where unit_id = ''jambi''', 'boleh'),
    ('operator', 'ubah posko Sumut',              'update posko set alamat = alamat where unit_id = ''sumut''', 'ditolak'),
    ('operator', 'buat kegiatan',                 'insert into kegiatan (nama, jenis, mulai, selesai) values (''Uji'', ''Lainnya'', ''2027-01-01'', ''2027-01-02'')', 'ditolak'),
    ('operator', 'tambah jenis',                  'insert into jenis_sarpras (nama, kategori_id) values (''Uji RLS'', ''hunian'')', 'ditolak'),
    ('operator', 'ubah pengaturan',               'update pengaturan set nilai = nilai', 'ditolak'),
    ('operator', 'tulis log langsung',            'insert into log_aktivitas (aksi) values (''uji'')', 'ditolak'),
    ('operator', 'finalkan laporan nasional',     'insert into laporan_final (jenis, judul, snapshot) values (''inventaris'', ''uji'', ''{}'')', 'ditolak'),
    ('operator', 'finalkan laporan Jambi',        'insert into laporan_final (jenis, unit_id, judul, snapshot) values (''inventaris'', ''jambi'', ''uji'', ''{}'')', 'boleh'),
    ('operator', 'ubah laporan final',            'update laporan_final set judul = ''x''', 'ditolak'),
    ('operator', 'hapus laporan final',           'delete from laporan_final', 'ditolak'),

    -- ===== Admin Pusat =====
    ('admin', 'baca inventaris nasional',         'select count(*) from inventaris',                 '=525'),
    ('admin', 'baca log aktivitas',               'select count(*) from log_aktivitas',              '>0'),
    ('admin', 'foto dokumentasi semua',           'select count(*) from storage.objects where bucket_id = ''dokumentasi''', '>=177'),
    ('admin', 'ubah inventaris Aceh',             'update inventaris set keterangan = keterangan where depo_id = ''d-aceh'' and jenis_id = 1', 'boleh'),
    ('admin', 'buat kegiatan',                    'insert into kegiatan (nama, jenis, mulai, selesai) values (''Uji'', ''Lainnya'', ''2027-01-01'', ''2027-01-02'')', 'boleh'),
    ('admin', 'tambah jenis',                     'insert into jenis_sarpras (nama, kategori_id) values (''Uji RLS'', ''hunian'')', 'boleh'),
    ('admin', 'ubah pengaturan',                  'update pengaturan set nilai = nilai where kunci = ''operator_lihat_nasional''', 'boleh'),
    ('admin', 'finalkan laporan nasional',        'insert into laporan_final (jenis, judul, snapshot) values (''inventaris'', ''uji'', ''{}'')', 'boleh'),
    ('admin', 'ubah laporan final',               'update laporan_final set judul = ''x''', 'ditolak'),
    ('admin', 'hapus laporan final',              'delete from laporan_final', 'ditolak'),
    ('admin', 'tulis log langsung',               'insert into log_aktivitas (aksi) values (''uji'')', 'ditolak'),
    ('admin', 'hapus log aktivitas',              'delete from log_aktivitas', 'ditolak'),

    -- ===== Pimpinan =====
    ('pimpinan', 'baca inventaris nasional',      'select count(*) from inventaris',                 '=525'),
    ('pimpinan', 'baca peminjaman nasional',      'select count(*) from peminjaman',                 '>=222'),
    ('pimpinan', 'baca log aktivitas',            'select count(*) from log_aktivitas',              '>0'),
    ('pimpinan', 'baca laporan final nasional',   'select count(*) from laporan_final where unit_id is null', '>0'),
    ('pimpinan', 'ubah inventaris',               'update inventaris set keterangan = keterangan where depo_id = ''d-jambi''', 'ditolak'),
    ('pimpinan', 'tambah personil',               'insert into personil (unit_id, nama) values (''jambi'', ''Uji RLS'')', 'ditolak'),
    ('pimpinan', 'ubah posko',                    'update posko set alamat = alamat', 'ditolak'),
    ('pimpinan', 'buat kegiatan',                 'insert into kegiatan (nama, jenis, mulai, selesai) values (''Uji'', ''Lainnya'', ''2027-01-01'', ''2027-01-02'')', 'ditolak'),
    ('pimpinan', 'catat peminjaman (RPC)',        'select simpan_peminjaman(''{"unit_id":"jambi","peminjam":"x","lokasi":"y","kegiatan_lain":"z","tgl_pinjam":"2026-10-01","rencana_kembali":"2026-10-02","items":[{"depo_id":"d-jambi","jenis_id":"1","jumlah":"1"}]}'')', 'ditolak'),
    ('pimpinan', 'mutasi_unit',                   'select mutasi_unit(''d-jambi'', ''d-jambi'', 1, 1, ''baik'')', 'ditolak'),
    ('pimpinan', 'finalkan laporan',              'insert into laporan_final (jenis, unit_id, judul, snapshot) values (''inventaris'', ''aceh'', ''uji'', ''{}'')', 'ditolak'),
    ('pimpinan', 'unggah foto',                   'insert into storage.objects (bucket_id, name) values (''dokumentasi'', ''jambi/uji/x.jpg'')', 'ditolak')
  ) as v(peran, uji, perintah, harap)
  loop
    if t.peran = 'anon' then
      perform set_config('request.jwt.claims', '{"role":"anon"}', true);
      set local role anon;
    else
      perform set_config('request.jwt.claims', json_build_object('sub', akun->>t.peran, 'role', 'authenticated')::text, true);
      set local role authenticated;
    end if;
    begin
      if t.perintah ilike 'select%' then
        execute t.perintah into n;
        dapat := n::text;
      else
        execute t.perintah;
        get diagnostics n = row_count;
        dapat := case when n > 0 then 'boleh' else 'ditolak' end;
      end if;
    exception when others then
      dapat := 'ditolak';
      n := null;
    end;
    reset role;
    ok := case
      when t.harap in ('boleh', 'ditolak') and t.perintah ilike 'select%' and t.harap = 'boleh' then dapat <> 'ditolak'
      when t.harap in ('boleh', 'ditolak') then dapat = t.harap
      when t.harap like '>=%' then dapat ~ '^\d+$' and dapat::bigint >= substr(t.harap, 3)::bigint
      when t.harap like '>%' then dapat ~ '^\d+$' and dapat::bigint > substr(t.harap, 2)::bigint
      when t.harap like '=%' then dapat = substr(t.harap, 2)
    end;
    insert into hasil (peran, uji, harap, dapat, lulus) values (t.peran, t.uji, t.harap, dapat, coalesce(ok, false));
  end loop;
end $$;

select peran, uji, harap, dapat, lulus from hasil order by no;
select count(*) filter (where lulus) as lulus, count(*) filter (where not lulus) as gagal from hasil;

rollback;
