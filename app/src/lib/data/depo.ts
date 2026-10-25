import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { BarisInventaris, Depo, Jenis, Kategori, UnitKerja } from "@/lib/inventaris";
import type { Sesi } from "@/lib/sesi";

export type DataInventaris = {
  kategori: Kategori[];
  jenis: Jenis[];
  unitKerja: UnitKerja[];
  depo: Depo[];
  baris: BarisInventaris[];
  // false = tampilan Publik (stok saja, tanpa kondisi/lokasi/flags)
  rinci: boolean;
};

async function semua<T>(q: () => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, nama: string) {
  const { data, error } = await q();
  if (error) throw new Error(`${nama}: ${error.message}`);
  return data ?? [];
}

// Data referensi + inventaris sesuai hak akses (RLS untuk pengguna login, fungsi publik_* untuk Publik).
export const muatInventaris = cache(async (sesi: Sesi): Promise<DataInventaris> => {
  const db = await createClient();
  const [kategori, jenis, unitKerja] = await Promise.all([
    semua<Kategori>(() => db.from("kategori").select("id, label, urutan").order("urutan"), "kategori"),
    semua<Jenis>(() => db.from("jenis_sarpras").select("id, nama, kategori_id, satuan, ikon, urutan").eq("aktif", true).order("urutan").order("id"), "jenis"),
    semua<UnitKerja>(() => db.from("unit_kerja").select("id, nama, tipe, provinsi").order("urutan"), "unit_kerja"),
  ]);

  if (sesi.peran === "publik") {
    const [depo, inv] = await Promise.all([
      semua<{ id: string; unit_id: string; nama: string; alamat: string | null; lat: number | null; lng: number | null }>(
        () => db.rpc("publik_depo"), "publik_depo"),
      semua<{ depo_id: string; jenis_id: number; jumlah_unit: number }>(() => db.rpc("publik_inventaris"), "publik_inventaris"),
    ]);
    return {
      kategori, jenis, unitKerja, rinci: false,
      depo: depo.map((d) => ({ ...d, pic: null, sumber_koordinat: null, aktif: true, dihapus_pada: null })),
      baris: inv.map((r) => ({
        depo_id: r.depo_id, jenis_id: r.jenis_id, stok: r.jumlah_unit,
        di_depo: null, dipinjam: null, baik: null, rusak_ringan: null, rusak_berat: null, keterangan: null, flags: [],
      })),
    };
  }

  const [depo, baris] = await Promise.all([
    semua<Depo>(() => db.from("depo").select("id, unit_id, nama, alamat, pic, lat, lng, sumber_koordinat, aktif, dihapus_pada").order("id"), "depo"),
    semua<BarisInventaris>(
      () => db.from("inventaris").select("depo_id, jenis_id, stok, di_depo, dipinjam, baik, rusak_ringan, rusak_berat, keterangan, flags").range(0, 9999),
      "inventaris"),
  ]);
  return { kategori, jenis, unitKerja, depo, baris, rinci: true };
});

export type Personil = { id: string; nama: string; peran: string | null; keahlian: string | null; no_hp: string | null };

export async function muatPersonil(unitId: string) {
  const db = await createClient();
  return semua<Personil>(
    () => db.from("personil").select("id, nama, peran, keahlian, no_hp").eq("unit_id", unitId).is("dihapus_pada", null).order("dibuat_pada"),
    "personil");
}

// Personil yang bertugas di posko kegiatan terakhir yang punya posko (keterangan di panel Tim TD)
export async function personilPoskoTerakhir(unitId: string) {
  const db = await createClient();
  const { data } = await db
    .from("posko")
    .select("jumlah_personil, kegiatan:kegiatan_id(nama, selesai)")
    .eq("unit_id", unitId);
  const rows = (data ?? []) as unknown as { jumlah_personil: number | null; kegiatan: { nama: string; selesai: string } }[];
  if (!rows.length) return null;
  const terakhir = rows.reduce((a, r) => (r.kegiatan.selesai > a.kegiatan.selesai ? r : a)).kegiatan;
  const di = rows.filter((r) => r.kegiatan.nama === terakhir.nama);
  return { kegiatan: terakhir.nama, posko: di.length, orang: di.reduce((a, r) => a + (r.jumlah_personil ?? 0), 0) };
}

export type PeminjamanRingkas = {
  id: string; peminjam: string; status: "perlu_dilengkapi" | "aktif" | "kembali";
  lokasi: string | null; tgl_pinjam: string | null; rencana_kembali: string | null; tgl_kembali: string | null;
  kegiatan_lain: string | null; keterangan_asli: string | null; catatan: string | null;
  items: { depo_id: string; jenis_id: number; jumlah: number }[];
};

export async function muatPeminjaman(unitId: string) {
  const db = await createClient();
  return semua<PeminjamanRingkas>(
    () => db.from("peminjaman")
      .select("id, peminjam, status, lokasi, tgl_pinjam, rencana_kembali, tgl_kembali, kegiatan_lain, keterangan_asli, catatan, items:peminjaman_item(depo_id, jenis_id, jumlah)")
      .eq("unit_id", unitId).order("dibuat_pada"),
    "peminjaman");
}

export async function terakhirDiubah(unitId: string) {
  const db = await createClient();
  const { data } = await db.rpc("terakhir_diubah", { p_unit: unitId });
  const r = (data ?? [])[0] as { waktu: string; aktor: string } | undefined;
  return r ?? null;
}

export type LogAktivitas = {
  id: number; waktu: string; aktor: string | null; aksi: string; objek: string | null;
  tabel: string | null; detail: string | null; unit_id: string | null;
};

export async function muatLog(opsi: { unit?: string; aksi?: string; batas?: number }) {
  const db = await createClient();
  let q = db.from("log_aktivitas").select("id, waktu, aktor, aksi, objek, tabel, detail, unit_id").order("waktu", { ascending: false }).limit(opsi.batas ?? 200);
  if (opsi.unit) q = q.eq("unit_id", opsi.unit);
  if (opsi.aksi) q = q.eq("aksi", opsi.aksi);
  return semua<LogAktivitas>(() => q, "log_aktivitas");
}

// Posko kegiatan yang belum selesai yang memakai jenis tertentu (catatan "Dipakai di posko" di halaman Sarpras)
export async function poskoBertugas(sesi: Sesi, jenisId: number) {
  const db = await createClient();
  const kegiatan = await semua<{ id: string; nama: string }>(
    () => db.from("kegiatan").select("id, nama").neq("status", "Selesai"), "kegiatan");
  if (!kegiatan.length) return [];
  const namaKeg = new Map(kegiatan.map((k) => [k.id, k.nama]));
  type Baris = { id: string; nama: string; unit_id: string; kegiatan_id: string; jumlah: number };
  let hasil: Baris[];
  if (sesi.peran === "publik") {
    const ps = await semua<{ id: string; nama: string; unit_id: string; kegiatan_id: string; armada: Record<string, number> }>(
      () => db.rpc("publik_posko"), "publik_posko");
    hasil = ps.filter((p) => namaKeg.has(p.kegiatan_id) && p.armada[String(jenisId)])
      .map((p) => ({ id: p.id, nama: p.nama, unit_id: p.unit_id, kegiatan_id: p.kegiatan_id, jumlah: p.armada[String(jenisId)] }));
  } else {
    const ps = await semua<{ id: string; nama: string; unit_id: string; kegiatan_id: string; posko_armada: { jumlah: number }[] }>(
      () => db.from("posko").select("id, nama, unit_id, kegiatan_id, posko_armada!inner(jumlah)")
        .in("kegiatan_id", [...namaKeg.keys()]).eq("posko_armada.jenis_id", jenisId), "posko");
    hasil = ps.map((p) => ({ id: p.id, nama: p.nama, unit_id: p.unit_id, kegiatan_id: p.kegiatan_id, jumlah: p.posko_armada.reduce((a, x) => a + x.jumlah, 0) }));
  }
  return hasil.map((p) => ({ ...p, kegiatan: namaKeg.get(p.kegiatan_id)! }));
}

// Peminjaman lengkap (rekap & detail). RLS: operator hanya unitnya.
export async function muatPeminjamanLengkap(opsi: { unit?: string } = {}) {
  const db = await createClient();
  let q = db
    .from("peminjaman")
    .select(`id, unit_id, peminjam, pic, no_hp_pic, kegiatan_id, kegiatan_lain, rujukan_kejadian, lokasi, tgl_pinjam,
      rencana_kembali, tgl_kembali, no_surat, dokumen_path, kondisi_pinjam, kondisi_kembali, catatan, keterangan_asli, sumber, status,
      items:peminjaman_item(depo_id, jenis_id, jumlah, kembali_rusak_ringan, kembali_rusak_berat),
      personil:peminjaman_personil(personil:personil_id(id, nama, peran, no_hp)),
      kegiatan:kegiatan_id(nama)`)
    .order("tgl_pinjam", { ascending: false, nullsFirst: false })
    .order("dibuat_pada", { ascending: false })
    .range(0, 1999);
  if (opsi.unit) q = q.eq("unit_id", opsi.unit);
  const { data, error } = await q;
  if (error) throw new Error(`peminjaman: ${error.message}`);
  return (data ?? []) as unknown as import("@/lib/peminjaman").Peminjaman[];
}

export async function muatKegiatan() {
  const db = await createClient();
  return semua<{ id: string; nama: string; status: string }>(
    () => db.from("kegiatan").select("id, nama, status").order("mulai", { ascending: false }), "kegiatan");
}
