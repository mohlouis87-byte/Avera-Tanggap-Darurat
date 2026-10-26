import "server-only";
import { createClient } from "@/lib/supabase/server";
import { muatInventaris } from "@/lib/data/depo";
import { muatHarian, muatTrenMudik } from "@/lib/data/beranda";
import { namaUnit, perJenis } from "@/lib/inventaris";
import type { DataLaporan, DataLaporanInventaris, DataLaporanKegiatan, DataLaporanLengkap } from "@/lib/laporan";
import type { Sesi } from "@/lib/sesi";

const TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function periodeTeks(mulai: string | null, selesai: string | null, teks: string | null) {
  if (mulai && selesai) {
    const a = new Date(`${mulai}T00:00:00Z`), b = new Date(`${selesai}T00:00:00Z`);
    return a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()
      ? `${a.getUTCDate()}–${TGL.format(b)}`
      : `${TGL.format(a)} – ${TGL.format(b)}`;
  }
  return teks;
}

// Cakupan: operator selalu unitnya; admin/pimpinan nasional (unitId kosong) atau satu unit.
export function cakupanLaporan(sesi: Sesi, unitDiminta?: string) {
  if (sesi.peran === "operator") return sesi.unit?.id ?? null;
  return unitDiminta || null;
}

export async function susunLaporanKegiatan(sesi: Sesi, kegiatanId: string, unitId: string | null): Promise<DataLaporanKegiatan | null> {
  const db = await createClient();
  const [{ data: keg }, data, { data: poskoRaw }] = await Promise.all([
    db.from("kegiatan").select("id, nama, jenis, mulai, selesai, hari_h, harian_mulai, ringkasan_pdf").eq("id", kegiatanId).maybeSingle(),
    muatInventaris(sesi),
    (() => {
      let q = db.from("posko").select(`id, nama, unit_id, provinsi, alamat, lat, lng, jumlah_personil, pria_awal, wanita_awal,
        periode_mulai, periode_selesai, periode_teks, flags, halaman_pdf,
        armada:posko_armada(jenis_id, jumlah), log:log_pemanfaat(pria, wanita), foto:foto_posko(path, urutan)`).eq("kegiatan_id", kegiatanId);
      if (unitId) q = q.eq("unit_id", unitId);
      return q.order("halaman_pdf", { nullsFirst: false }).order("nama");
    })(),
  ]);
  if (!keg) return null;
  const nasional = !unitId;
  const [harian, tren] = await Promise.all([
    nasional ? muatHarian(kegiatanId) : Promise.resolve([]),
    nasional && keg.jenis === "Mudik Lebaran" ? muatTrenMudik() : Promise.resolve([]),
  ]);
  const unitMap = new Map(data.unitKerja.map((u) => [u.id, u]));
  type Raw = {
    id: string; nama: string; unit_id: string; provinsi: string | null; alamat: string | null; lat: number | null; lng: number | null;
    jumlah_personil: number | null; pria_awal: number; wanita_awal: number; periode_mulai: string | null; periode_selesai: string | null;
    periode_teks: string | null; flags: string[]; armada: { jenis_id: number; jumlah: number }[]; log: { pria: number; wanita: number }[];
    foto: { path: string; urutan: number | null }[];
  };
  const depoHidup = data.depo.filter((d) => !d.dihapus_pada);
  const unitRekap = data.unitKerja.filter((u) => (!unitId || u.id === unitId) && depoHidup.some((d) => d.unit_id === u.id));

  return {
    jenis: "kegiatan",
    dibuat: new Date().toISOString(),
    cakupan: { unit_id: unitId, nama: unitId ? (unitMap.get(unitId) ? namaUnit(unitMap.get(unitId)!) : unitId) : null },
    kegiatan: keg as DataLaporanKegiatan["kegiatan"],
    jenisSarpras: data.jenis.map((j) => ({ id: j.id, nama: j.nama, ikon: j.ikon, kategori_id: j.kategori_id })),
    posko: ((poskoRaw ?? []) as unknown as Raw[]).map((p) => ({
      id: p.id, nama: p.nama, unit_id: p.unit_id, unit_nama: unitMap.get(p.unit_id) ? namaUnit(unitMap.get(p.unit_id)!) : p.unit_id,
      provinsi: p.provinsi ?? "–", alamat: p.alamat, lat: p.lat, lng: p.lng, personil: p.jumlah_personil ?? 0,
      pria: p.pria_awal + p.log.reduce((a, l) => a + l.pria, 0),
      wanita: p.wanita_awal + p.log.reduce((a, l) => a + l.wanita, 0),
      periode: periodeTeks(p.periode_mulai, p.periode_selesai, p.periode_teks),
      armada: Object.fromEntries(p.armada.map((a) => [String(a.jenis_id), a.jumlah])),
      foto: [...p.foto].sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0)).map((f) => f.path),
      ada_log: p.log.length > 0 || p.pria_awal + p.wanita_awal > 0,
      flags: p.flags ?? [],
    })),
    harian,
    tren,
    rekapSarpras: unitRekap.map((u) => {
      const ids = new Set(depoHidup.filter((d) => d.unit_id === u.id).map((d) => d.id));
      return { unit_id: u.id, nama: namaUnit(u), stok: Object.fromEntries(perJenis(data.jenis, data.baris, ids).map((x) => [String(x.jenis.id), x.stok])) };
    }),
  };
}

export async function susunLaporanInventaris(sesi: Sesi, unitId: string | null): Promise<DataLaporanInventaris> {
  const data = await muatInventaris(sesi);
  const depoHidup = data.depo.filter((d) => !d.dihapus_pada);
  const units = data.unitKerja.filter((u) => (!unitId || u.id === unitId) && depoHidup.some((d) => d.unit_id === u.id));
  const unitMap = new Map(data.unitKerja.map((u) => [u.id, u]));
  return {
    jenis: "inventaris",
    dibuat: new Date().toISOString(),
    cakupan: { unit_id: unitId, nama: unitId && unitMap.get(unitId) ? namaUnit(unitMap.get(unitId)!) : null },
    jenisSarpras: data.jenis.map((j) => ({ id: j.id, nama: j.nama, ikon: j.ikon, kategori_id: j.kategori_id })),
    unit: units.map((u) => {
      const ids = new Set(depoHidup.filter((d) => d.unit_id === u.id).map((d) => d.id));
      return {
        unit_id: u.id, nama: namaUnit(u), wilayah: u.tipe === "pusat" ? "Tanggap Darurat Pusat" : u.provinsi.join(", "),
        baris: perJenis(data.jenis, data.baris, ids).map((x) => ({
          jenis_id: x.jenis.id, stok: x.stok, di_depo: x.diDepo, dipinjam: x.dipinjam, baik: x.baik, rr: x.rr, rb: x.rb,
          keterangan: x.keterangan.join("\n") || null, perlu_cek: x.flags.length > 0,
        })),
      };
    }),
  };
}

// Export gabungan: inventaris + semua kegiatan yang punya posko (urut tanggal mulai); bagian Final memakai snapshot-nya.
export async function susunLaporanLengkap(sesi: Sesi, unitId: string | null): Promise<DataLaporanLengkap> {
  const db = await createClient();
  const { data: daftar } = await db.from("kegiatan").select("id").order("mulai");
  const finalInv = await cariLaporanFinal("inventaris", null, unitId);
  const inventaris = (finalInv?.snapshot as DataLaporanInventaris | undefined) ?? await susunLaporanInventaris(sesi, unitId);
  const kegiatan: DataLaporanKegiatan[] = [];
  for (const { id } of daftar ?? []) {
    const f = await cariLaporanFinal("kegiatan", id, unitId);
    const k = (f?.snapshot as DataLaporanKegiatan | undefined) ?? await susunLaporanKegiatan(sesi, id, unitId);
    if (k && k.posko.length) kegiatan.push(k);
  }
  return { dibuat: new Date().toISOString(), cakupan: inventaris.cakupan, inventaris, kegiatan };
}

export type LaporanFinal ={ id: string; judul: string; snapshot: DataLaporan; difinalkan_nama: string | null; difinalkan_pada: string };

export async function cariLaporanFinal(jenis: "kegiatan" | "inventaris", kegiatanId: string | null, unitId: string | null) {
  const db = await createClient();
  let q = db.from("laporan_final").select("id, judul, snapshot, difinalkan_nama, difinalkan_pada").eq("jenis", jenis);
  q = kegiatanId ? q.eq("kegiatan_id", kegiatanId) : q.is("kegiatan_id", null);
  q = unitId ? q.eq("unit_id", unitId) : q.is("unit_id", null);
  const { data } = await q.maybeSingle();
  return (data as LaporanFinal | null) ?? null;
}

// Tautan sementara foto untuk laporan (maks. 4 foto per posko)
export async function tautanFotoLaporan(d: DataLaporan | DataLaporanLengkap) {
  const keg = "inventaris" in d ? d.kegiatan : d.jenis === "kegiatan" ? [d] : [];
  const paths = keg.flatMap((k) => k.posko.flatMap((p) => p.foto.slice(0, 4)));
  if (!paths.length) return {};
  const db = await createClient();
  const { data } = await db.storage.from("dokumentasi").createSignedUrls(paths, 3600);
  return Object.fromEntries((data ?? []).filter((x) => x.path && x.signedUrl).map((x) => [x.path!, x.signedUrl as string]));
}
