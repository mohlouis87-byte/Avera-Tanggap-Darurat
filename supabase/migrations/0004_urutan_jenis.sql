-- AVERA: impor memakai id jenis tetap dari seed (1–15), sehingga urutan serial perlu disetel
-- agar "+ Jenis baru" mendapat id berikutnya. Hanya bisa dipanggil skrip impor (service_role).
create or replace function public.avera_setel_urutan_jenis() returns void
language sql security definer set search_path = '' as $$
  select setval(pg_get_serial_sequence('public.jenis_sarpras', 'id'),
                greatest((select max(id) from public.jenis_sarpras), 1))
$$;
revoke all on function public.avera_setel_urutan_jenis() from public, anon, authenticated;
grant execute on function public.avera_setel_urutan_jenis() to service_role;
