import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Sesi } from "@/lib/sesi";

export type Rencana = { unit_id: string; jumlah_posko: number; kebutuhan: Record<string, number>; catatan: string | null };

// Jumlah posko per kegiatan (untuk keterangan "(belum ada data posko)" di pemilih kegiatan)
export async function jumlahPoskoPerKegiatan(sesi: Sesi) {
  const db = await createClient();
  const { data } = sesi.peran === "publik"
    ? await db.rpc("publik_posko")
    : await db.from("posko").select("kegiatan_id");
  const m = new Map<string, number>();
  for (const p of (data ?? []) as { kegiatan_id: string }[]) m.set(p.kegiatan_id, (m.get(p.kegiatan_id) ?? 0) + 1);
  return m;
}

export async function muatRencana(kegiatanId: string) {
  const db = await createClient();
  const { data } = await db.from("rencana_kegiatan").select("unit_id, jumlah_posko, kebutuhan, catatan").eq("kegiatan_id", kegiatanId);
  return (data ?? []) as Rencana[];
}

export async function muatTrenTitik() {
  const db = await createClient();
  const { data } = await db.from("tren_titik").select("nama, tahun, pemanfaat").order("nama");
  return (data ?? []) as { nama: string; tahun: number; pemanfaat: number }[];
}

export type PoskoDetail = {
  id: string; kegiatan_id: string; unit_id: string; nama: string; provinsi: string | null; alamat: string | null;
  lat: number | null; lng: number | null; sumber_koordinat: string | null; jumlah_personil: number | null;
  periode_mulai: string | null; periode_selesai: string | null; periode_teks: string | null;
  pria_awal: number; wanita_awal: number; flags: string[]; sumber: string | null;
  armada: { jenis_id: number; jumlah: number }[];
  log: { id: string; tanggal: string; pria: number; wanita: number }[];
  foto: { id: string; path: string; path_thumb: string | null; keterangan: string | null; lat: number | null; lng: number | null; diambil_pada: string | null; urutan: number | null; halaman_pdf: number | null }[];
  kegiatan: { id: string; nama: string; mulai: string; selesai: string; hari_h: string | null; status: string };
};

export async function muatPoskoDetail(id: string) {
  const db = await createClient();
  const { data } = await db
    .from("posko")
    .select(`id, kegiatan_id, unit_id, nama, provinsi, alamat, lat, lng, sumber_koordinat, jumlah_personil, periode_mulai, periode_selesai,
      periode_teks, pria_awal, wanita_awal, flags, sumber,
      armada:posko_armada(jenis_id, jumlah),
      log:log_pemanfaat(id, tanggal, pria, wanita),
      foto:foto_posko(id, path, path_thumb, keterangan, lat, lng, diambil_pada, urutan, halaman_pdf),
      kegiatan:kegiatan_id(id, nama, mulai, selesai, hari_h, status)`)
    .eq("id", id)
    .maybeSingle();
  return (data as unknown as PoskoDetail) ?? null;
}

// Tautan sementara (1 jam) untuk foto di bucket privat 'dokumentasi'; Storage RLS memeriksa hak lihat.
export async function tautanFoto(paths: string[]) {
  if (!paths.length) return new Map<string, string>();
  const db = await createClient();
  const { data } = await db.storage.from("dokumentasi").createSignedUrls(paths, 3600);
  return new Map<string, string>((data ?? []).filter((d) => d.path && d.signedUrl).map((d) => [d.path!, d.signedUrl as string]));
}
