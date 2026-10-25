"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Semua aksi memakai sesi pengguna; RLS menentukan hak (admin: kegiatan; operator: posko & rencana unitnya).
// Perubahan tercatat otomatis di log_aktivitas oleh trigger.

export type Hasil = { ok: boolean; pesan?: string; id?: string };

function pesanDb(e: { message: string; code?: string }) {
  if (e.code === "42501" || /row-level security/i.test(e.message)) return "Akun ini tidak berhak mengubah data tersebut.";
  if (e.code === "23505") return "Data dengan isian yang sama sudah ada.";
  return e.message;
}
const segarkan = () => { revalidatePath("/kegiatan", "layout"); revalidatePath("/"); };
const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

const JENIS = ["Mudik Lebaran", "Nataru", "Bencana", "Lainnya"];
const STATUS = ["Persiapan", "Berjalan", "Selesai"];

export async function buatKegiatan(form: FormData): Promise<Hasil> {
  const nama = t(form, "nama"), jenis = t(form, "jenis"), mulai = t(form, "mulai"), selesai = t(form, "selesai"), hari_h = t(form, "hari_h");
  if (!nama) return { ok: false, pesan: "Nama kegiatan wajib diisi." };
  if (!JENIS.includes(jenis)) return { ok: false, pesan: "Jenis kegiatan tidak dikenal." };
  if (!mulai || !selesai) return { ok: false, pesan: "Tanggal mulai dan selesai wajib diisi." };
  if (selesai < mulai) return { ok: false, pesan: "Tanggal selesai tidak boleh sebelum tanggal mulai." };
  if (hari_h && (hari_h < mulai || hari_h > selesai)) return { ok: false, pesan: "Hari-H harus di antara tanggal mulai dan selesai." };
  const db = await createClient();
  const { data, error } = await db.from("kegiatan").insert({
    nama, jenis, mulai, selesai, hari_h: hari_h || null, harian_mulai: mulai, tahun: Number(mulai.slice(0, 4)),
    status: "Persiapan", rujukan_kejadian: t(form, "rujukan_kejadian") || null,
  }).select("id");
  if (error) return { ok: false, pesan: pesanDb(error) };
  segarkan();
  return { ok: true, id: data[0].id as string };
}

export async function ubahStatusKegiatan(id: string, status: string): Promise<Hasil> {
  if (!STATUS.includes(status)) return { ok: false, pesan: "Status tidak dikenal." };
  const db = await createClient();
  const { data, error } = await db.from("kegiatan").update({ status }).eq("id", id).select("id");
  if (error) return { ok: false, pesan: pesanDb(error) };
  if (!data?.length) return { ok: false, pesan: "Hanya Admin Pusat yang bisa mengubah status kegiatan." };
  segarkan();
  return { ok: true };
}

export async function simpanRencana(kegiatanId: string, unitId: string, jumlahPosko: number, kebutuhan: Record<string, number>, catatan: string): Promise<Hasil> {
  const bersih = Object.fromEntries(Object.entries(kebutuhan).filter(([, v]) => Number.isInteger(v) && v > 0));
  if (!Number.isInteger(jumlahPosko) || jumlahPosko < 0) return { ok: false, pesan: "Jumlah rencana posko tidak valid." };
  const db = await createClient();
  const kosong = jumlahPosko === 0 && !Object.keys(bersih).length;
  const { error } = kosong
    ? await db.from("rencana_kegiatan").delete().eq("kegiatan_id", kegiatanId).eq("unit_id", unitId)
    : await db.from("rencana_kegiatan").upsert(
        { kegiatan_id: kegiatanId, unit_id: unitId, jumlah_posko: jumlahPosko, kebutuhan: bersih, catatan: catatan.trim() || null },
        { onConflict: "kegiatan_id,unit_id" });
  if (error) return { ok: false, pesan: pesanDb(error) };
  segarkan();
  return { ok: true };
}

// Admin: isi awal rencana dari jumlah posko & armada kegiatan sebelumnya (hanya unit yang belum punya rencana)
export async function isiAwalRencana(kegiatanId: string, dariKegiatanId: string): Promise<Hasil> {
  const db = await createClient();
  const [{ data: posko }, { data: ada }] = await Promise.all([
    db.from("posko").select("unit_id, armada:posko_armada(jenis_id, jumlah)").eq("kegiatan_id", dariKegiatanId),
    db.from("rencana_kegiatan").select("unit_id").eq("kegiatan_id", kegiatanId),
  ]);
  const sudah = new Set((ada ?? []).map((r) => r.unit_id as string));
  const per = new Map<string, { jumlah_posko: number; kebutuhan: Record<string, number> }>();
  for (const p of (posko ?? []) as unknown as { unit_id: string; armada: { jenis_id: number; jumlah: number }[] }[]) {
    if (sudah.has(p.unit_id)) continue;
    const x = per.get(p.unit_id) ?? { jumlah_posko: 0, kebutuhan: {} };
    x.jumlah_posko++;
    for (const a of p.armada) x.kebutuhan[a.jenis_id] = (x.kebutuhan[a.jenis_id] ?? 0) + a.jumlah;
    per.set(p.unit_id, x);
  }
  if (!per.size) return { ok: false, pesan: "Tidak ada rencana baru yang bisa diisi (semua unit kerja sudah punya rencana atau kegiatan sumber tidak punya posko)." };
  const { error } = await db.from("rencana_kegiatan").insert(
    [...per.entries()].map(([unit_id, x]) => ({ kegiatan_id: kegiatanId, unit_id, ...x, catatan: "Isi awal dari kegiatan sebelumnya, sesuaikan dengan rencana sebenarnya." })),
  );
  if (error) return { ok: false, pesan: pesanDb(error) };
  segarkan();
  return { ok: true, pesan: `Rencana awal diisi untuk ${per.size} unit kerja.` };
}

export type IsianPosko = {
  id?: string; kegiatan_id: string; unit_id: string; nama: string; provinsi: string; alamat: string;
  lat: number | null; lng: number | null; sumber_koordinat: string | null;
  jumlah_personil: number | null; periode_mulai: string; periode_selesai: string;
  armada: Record<string, number>;
};

export async function simpanPosko(p: IsianPosko): Promise<Hasil> {
  if (!p.nama.trim()) return { ok: false, pesan: "Nama posko wajib diisi." };
  if (!p.provinsi.trim()) return { ok: false, pesan: "Provinsi wajib diisi." };
  if ((p.lat === null) !== (p.lng === null)) return { ok: false, pesan: "Isi lintang dan bujur sekaligus, atau kosongkan keduanya." };
  if (p.lat !== null && (p.lat < -11.5 || p.lat > 6.5 || p.lng! < 94 || p.lng! > 141.5)) return { ok: false, pesan: "Koordinat di luar wilayah Indonesia." };
  if (p.periode_mulai && p.periode_selesai && p.periode_selesai < p.periode_mulai) return { ok: false, pesan: "Periode selesai tidak boleh sebelum mulai." };
  const isian = {
    nama: p.nama.trim(), provinsi: p.provinsi.trim(), alamat: p.alamat.trim() || null, lat: p.lat, lng: p.lng,
    sumber_koordinat: p.lat === null ? null : (p.sumber_koordinat ?? "manual"),
    jumlah_personil: p.jumlah_personil, periode_mulai: p.periode_mulai || null, periode_selesai: p.periode_selesai || null,
  };
  const db = await createClient();
  let id = p.id;
  if (id) {
    const { data, error } = await db.from("posko").update(isian).eq("id", id).select("id");
    if (error) return { ok: false, pesan: pesanDb(error) };
    if (!data?.length) return { ok: false, pesan: "Akun ini tidak berhak mengubah posko ini." };
  } else {
    const { data, error } = await db.from("posko").insert({ ...isian, kegiatan_id: p.kegiatan_id, unit_id: p.unit_id }).select("id");
    if (error) return { ok: false, pesan: pesanDb(error) };
    id = data[0].id as string;
  }
  // Armada: ganti seluruhnya sesuai isian (semua jenis boleh)
  const armada = Object.entries(p.armada).filter(([, v]) => Number.isInteger(v) && v > 0).map(([jenis_id, jumlah]) => ({ posko_id: id!, jenis_id: Number(jenis_id), jumlah }));
  const { error: e1 } = await db.from("posko_armada").delete().eq("posko_id", id);
  if (e1) return { ok: false, pesan: pesanDb(e1) };
  if (armada.length) {
    const { error: e2 } = await db.from("posko_armada").insert(armada);
    if (e2) return { ok: false, pesan: pesanDb(e2) };
  }
  segarkan();
  return { ok: true, id };
}

export async function simpanLog(poskoId: string, tanggal: string, pria: number, wanita: number): Promise<Hasil> {
  if (!tanggal) return { ok: false, pesan: "Tanggal wajib diisi." };
  if (![pria, wanita].every((v) => Number.isInteger(v) && v >= 0)) return { ok: false, pesan: "Jumlah pria dan wanita harus bilangan bulat 0 atau lebih." };
  const db = await createClient();
  const { data, error } = await db.from("log_pemanfaat")
    .upsert({ posko_id: poskoId, tanggal, pria, wanita }, { onConflict: "posko_id,tanggal" }).select("id");
  if (error) return { ok: false, pesan: pesanDb(error) };
  if (!data?.length) return { ok: false, pesan: "Akun ini tidak berhak mengisi log posko ini." };
  segarkan();
  return { ok: true };
}

export async function hapusLog(id: string): Promise<Hasil> {
  const db = await createClient();
  const { data, error } = await db.from("log_pemanfaat").delete().eq("id", id).select("id");
  if (error) return { ok: false, pesan: pesanDb(error) };
  if (!data?.length) return { ok: false, pesan: "Akun ini tidak berhak menghapus log ini." };
  segarkan();
  return { ok: true };
}

// Catat foto yang sudah diunggah klien ke bucket 'dokumentasi' ({unit}/{posko}/…)
export async function catatFoto(f: {
  posko_id: string; path: string; path_thumb: string | null; lat: number | null; lng: number | null; diambil_pada: string | null; keterangan: string;
}): Promise<Hasil> {
  const db = await createClient();
  const { data: akhir } = await db.from("foto_posko").select("urutan").eq("posko_id", f.posko_id).order("urutan", { ascending: false }).limit(1);
  const { error } = await db.from("foto_posko").insert({
    ...f, keterangan: f.keterangan.trim() || null, urutan: ((akhir?.[0]?.urutan as number | null) ?? 0) + 1,
  });
  if (error) return { ok: false, pesan: pesanDb(error) };
  segarkan();
  return { ok: true };
}
