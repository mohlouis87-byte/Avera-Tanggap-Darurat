import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Sesi } from "@/lib/sesi";

export type Kegiatan = {
  id: string; nama: string; jenis: string; mulai: string; selesai: string; hari_h: string | null;
  harian_mulai: string | null; status: string; ringkasan_pdf: Record<string, number> | null;
};

export type PoskoRingkas = {
  id: string; nama: string; unit_id: string; provinsi: string | null; lat: number | null; lng: number | null;
  personil: number; pria: number; wanita: number; armada: Record<string, number>;
};

// Kegiatan (dibaca semua peran). Terakhir = selesai paling akhir yang punya posko; berikutnya = belum selesai terdekat.
export async function muatKegiatanBeranda() {
  const db = await createClient();
  const { data } = await db
    .from("kegiatan")
    .select("id, nama, jenis, mulai, selesai, hari_h, harian_mulai, status, ringkasan_pdf")
    .order("mulai", { ascending: false });
  return (data ?? []) as Kegiatan[];
}

// Posko satu kegiatan dalam bentuk seragam: pengguna login lewat tabel (RLS), Publik lewat publik_posko().
export async function muatPoskoKegiatan(sesi: Sesi, kegiatanId: string): Promise<PoskoRingkas[]> {
  const db = await createClient();
  if (sesi.peran === "publik") {
    const { data } = await db.rpc("publik_posko", { p_kegiatan: kegiatanId });
    return ((data ?? []) as { id: string; nama: string; unit_id: string; provinsi: string | null; lat: number | null; lng: number | null; jumlah_personil: number | null; pria: number; wanita: number; armada: Record<string, number> }[])
      .map((p) => ({ id: p.id, nama: p.nama, unit_id: p.unit_id, provinsi: p.provinsi, lat: p.lat, lng: p.lng, personil: p.jumlah_personil ?? 0, pria: Number(p.pria), wanita: Number(p.wanita), armada: p.armada ?? {} }));
  }
  const { data } = await db
    .from("posko")
    .select("id, nama, unit_id, provinsi, lat, lng, jumlah_personil, pria_awal, wanita_awal, armada:posko_armada(jenis_id, jumlah), log:log_pemanfaat(pria, wanita)")
    .eq("kegiatan_id", kegiatanId);
  type Baris = {
    id: string; nama: string; unit_id: string; provinsi: string | null; lat: number | null; lng: number | null; jumlah_personil: number | null;
    pria_awal: number; wanita_awal: number; armada: { jenis_id: number; jumlah: number }[]; log: { pria: number; wanita: number }[];
  };
  return ((data ?? []) as unknown as Baris[]).map((p) => ({
    id: p.id, nama: p.nama, unit_id: p.unit_id, provinsi: p.provinsi, lat: p.lat, lng: p.lng, personil: p.jumlah_personil ?? 0,
    pria: p.pria_awal + p.log.reduce((a, l) => a + l.pria, 0),
    wanita: p.wanita_awal + p.log.reduce((a, l) => a + l.wanita, 0),
    armada: Object.fromEntries(p.armada.map((a) => [String(a.jenis_id), a.jumlah])),
  }));
}

// Pemanfaat per hari: rekap nasional PDF + log harian posko (bila ada)
export async function muatHarian(kegiatanId: string) {
  const db = await createClient();
  const [{ data: nasional }, { data: log }] = await Promise.all([
    db.from("pemanfaat_harian_nasional").select("tanggal, jumlah").eq("kegiatan_id", kegiatanId).order("tanggal"),
    db.from("log_pemanfaat").select("tanggal, pria, wanita, posko!inner(kegiatan_id)").eq("posko.kegiatan_id", kegiatanId),
  ]);
  const per = new Map<string, number>();
  for (const r of (nasional ?? []) as { tanggal: string; jumlah: number }[]) per.set(r.tanggal, (per.get(r.tanggal) ?? 0) + r.jumlah);
  for (const r of (log ?? []) as unknown as { tanggal: string; pria: number; wanita: number }[]) per.set(r.tanggal, (per.get(r.tanggal) ?? 0) + r.pria + r.wanita);
  return [...per.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([tanggal, jumlah]) => ({ tanggal, jumlah }));
}

export async function muatTrenMudik() {
  const db = await createClient();
  const { data } = await db.from("tren_mudik").select("tahun, lokasi, provinsi, pemanfaat, unit, personil, puncak, durasi").order("tahun");
  return (data ?? []) as { tahun: number; lokasi: number; provinsi: number; pemanfaat: number; unit: number; personil: number; puncak: string; durasi: string }[];
}
