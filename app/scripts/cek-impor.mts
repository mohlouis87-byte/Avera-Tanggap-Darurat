// Memeriksa hasil impor terhadap angka di docs/05-data-awal.md.
//   npm run cek-impor

import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function semua<T>(tabel: string, kolom: string): Promise<T[]> {
  const hasil: T[] = [];
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await db.from(tabel).select(kolom).range(dari, dari + 999);
    if (error) throw new Error(`${tabel}: ${error.message}`);
    hasil.push(...(data as T[]));
    if (!data || data.length < 1000) return hasil;
  }
}

const jumlah = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

async function utama() {
  const unit = await semua<{ id: string }>("unit_kerja", "id");
  const jenis = await semua<{ id: number }>("jenis_sarpras", "id");
  const depo = await semua<{ id: string; lat: number | null }>("depo", "id, lat");
  const inv = await semua<{ stok: number; flags: string[] }>("inventaris", "stok, flags");
  const posko = await semua<{ pria_awal: number; wanita_awal: number; jumlah_personil: number | null; periode_mulai: string | null; periode_teks: string | null }>(
    "posko", "pria_awal, wanita_awal, jumlah_personil, periode_mulai, periode_teks");
  const armada = await semua<{ jumlah: number }>("posko_armada", "jumlah");
  const foto = await semua<{ path: string }>("foto_posko", "path");
  const pinjam = await semua<{ status: string }>("peminjaman", "status");
  const item = await semua<{ jumlah: number }>("peminjaman_item", "jumlah");
  const harian = await semua<{ jumlah: number }>("pemanfaat_harian_nasional", "jumlah");
  const kegiatan = await semua<{ id: string }>("kegiatan", "id");

  let objek = 0;
  for (const u of unit) {
    const { data: folder } = await db.storage.from("dokumentasi").list(u.id, { limit: 100 });
    for (const f of folder ?? []) {
      const { data } = await db.storage.from("dokumentasi").list(`${u.id}/${f.name}`, { limit: 100 });
      objek += data?.length ?? 0;
    }
  }

  const baris: [string, number, number | null][] = [
    ["Unit kerja (unit kerja)", unit.length, 35],
    ["Jenis peralatan & kendaraan (jenis)", jenis.length, 15],
    ["Depo (depo)", depo.length, 35],
    ["Depo berkoordinat (depo)", depo.filter((d) => d.lat !== null).length, 35],
    ["Baris inventaris (baris)", inv.length, 525],
    ["Total stok nasional (unit)", jumlah(inv.map((r) => r.stok)), 4963],
    ["Baris inventaris ber-flag (baris)", inv.filter((r) => r.flags.length > 0).length, 95],
    ["Kegiatan (kegiatan)", kegiatan.length, 2],
    ["Posko Mudik 2026 (posko)", posko.length, 45],
    ["Pemanfaat posko (orang)", jumlah(posko.map((p) => p.pria_awal + p.wanita_awal)), 28962],
    ["Personil posko (orang)", jumlah(posko.map((p) => p.jumlah_personil ?? 0)), 205],
    ["Armada posko (unit)", jumlah(armada.map((a) => a.jumlah)), 132],
    ["Posko dengan periode terbaca (posko)", posko.filter((p) => p.periode_mulai).length, posko.filter((p) => p.periode_teks).length],
    ["Pemanfaat harian nasional (orang)", jumlah(harian.map((h) => h.jumlah)), 28962],
    ["Foto tercatat (foto)", foto.length, 177],
    ["Foto di Storage (foto)", objek, 177],
    ["Draf peminjaman (catatan)", pinjam.filter((p) => p.status === "perlu_dilengkapi").length, null],
    ["Unit di draf peminjaman (unit)", jumlah(item.map((i) => i.jumlah)), null],
  ];

  let gagal = 0;
  for (const [nama, nyata, harap] of baris) {
    const ok = harap === null || nyata === harap;
    if (!ok) gagal++;
    console.log(`${ok ? "✓" : "✗"} ${nama.padEnd(40)} ${nyata.toLocaleString("id-ID").padStart(7)}${harap === null || ok ? "" : `  (harapan ${harap.toLocaleString("id-ID")})`}`);
  }
  console.log(gagal ? `\n${gagal} pemeriksaan tidak cocok.` : "\nSemua pemeriksaan cocok.");
  process.exit(gagal ? 1 : 0);
}

utama().catch((e) => {
  console.error("GAGAL:", e instanceof Error ? e.message : e);
  process.exit(1);
});
