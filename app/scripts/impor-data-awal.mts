// Impor data awal dari data/seed/*.json (hasil ekstraksi PDF) ke Supabase.
//
//   npm run impor            -> aman dijalankan ulang: referensi diperbarui, data operasional
//                               (inventaris, posko, peminjaman, foto) hanya ditambah bila belum ada
//   npm run impor -- --timpa -> data operasional ikut ditimpa kembali ke angka PDF
//
// Memakai SUPABASE_SECRET_KEY (melewati RLS). Semua baris diberi sumber = 'Import PDF Okt 2026'.
// Data PDF yang tidak konsisten disimpan apa adanya beserta flags (lihat docs/05-data-awal.md).

import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const SUMBER = "Import PDF Okt 2026";
const TIMPA = process.argv.includes("--timpa");
const SEED = path.resolve(import.meta.dirname, "../../data/seed");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const kunci = process.env.SUPABASE_SECRET_KEY;
if (!url || !kunci) {
  console.error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY belum diisi di app/.env.local");
  process.exit(1);
}
const db = createClient(url, kunci, { auth: { persistSession: false, autoRefreshToken: false } });

// ===== Bentuk data seed =====
type UnitKerja = { id: string; nama: string; tipe: "pusat" | "bpbpk"; provinsi: string[] };
type Jenis = { id: number; nama: string; kategori: string; kategori_label: string; satuan: string };
type Depo = { id: string; unit_id: string; nama: string; lat: number | null; lng: number | null; aktif: boolean; sumber_koordinat: string | null };
type Inventaris = {
  depo_id: string; jenis_id: number; stok: number; di_depo: number; dipinjam: number;
  baik: number; rusak_ringan: number; rusak_berat: number; keterangan: string | null; flags: string[];
};
type Kegiatan = {
  id: string; nama: string; jenis: string; tahun: number; mulai: string; selesai: string; hariH: string | null;
  status: string; harianMulai: string | null;
  brief_unit: number | null; brief_personil: number | null; brief_pemanfaat: number | null; brief_provinsi: number | null;
};
type Posko = {
  id: string; kegiatan_id: string; unit_id: string; provinsi: string; nama: string; alamat: string | null;
  lat: number | null; lng: number | null; sumber_koordinat: string | null; personil: number | null;
  pria: number; wanita: number; periode_teks: string | null; flags: string[]; armada: Record<string, number>; halaman_pdf: number;
};
type Draf = {
  unit_id: string; depo_id: string; jenis_id: number; dipinjam_menurut_pdf: number; stok: number;
  rincian_terbaca: { jumlah: number; tujuan: string }[]; jumlah_cocok: boolean; keterangan_asli: string; catatan: string | null;
};

async function baca<T>(nama: string): Promise<T> {
  return JSON.parse(await readFile(path.join(SEED, nama), "utf8")) as T;
}

// ===== Bantuan =====
async function simpan(tabel: string, baris: object[], onConflict: string, timpa = true) {
  for (let i = 0; i < baris.length; i += 500) {
    const { error } = await db
      .from(tabel)
      .upsert(baris.slice(i, i + 500), { onConflict, ignoreDuplicates: !timpa });
    if (error) throw new Error(`${tabel}: ${error.message}`);
  }
  console.log(`  ${tabel.padEnd(26)} ${String(baris.length).padStart(4)} baris${timpa ? "" : " (yang sudah ada tidak ditimpa)"}`);
}

// UUID tetap dari sebuah teks, agar baris tanpa id alami tetap bisa di-upsert ulang.
function uuidDari(teks: string) {
  const h = createHash("sha1").update(teks).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16], 16) & 3) | 8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const BULAN: Record<string, string> = {
  januari: "01", februari: "02", maret: "03", april: "04", mei: "05", juni: "06",
  juli: "07", agustus: "08", september: "09", oktober: "10", november: "11", desember: "12",
};

// '20-24 Maret 2026', '14 – 28 Maret 2026', '28 Maret - 2 April 2026' -> [mulai, selesai]
function periode(teks: string | null): [string | null, string | null] {
  if (!teks) return [null, null];
  const t = teks.toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
  const tgl = (d: string, b: string, y: string) => `${y}-${BULAN[b]}-${d.padStart(2, "0")}`;
  let m = t.match(/^(\d{1,2}) ?- ?(\d{1,2}) ([a-z]+) (\d{4})$/);
  if (m && BULAN[m[3]]) return [tgl(m[1], m[3], m[4]), tgl(m[2], m[3], m[4])];
  m = t.match(/^(\d{1,2}) ([a-z]+) ?- ?(\d{1,2}) ([a-z]+) (\d{4})$/);
  if (m && BULAN[m[2]] && BULAN[m[4]]) return [tgl(m[1], m[2], m[5]), tgl(m[3], m[4], m[5])];
  return [null, null];
}

function tambahHari(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// ===== Langkah impor =====
async function referensi() {
  const unit = await baca<UnitKerja[]>("unit_kerja.json");
  const jenis = await baca<Jenis[]>("jenis_sarpras.json");
  const depo = await baca<Depo[]>("depo.json");

  const kategori = [...new Map(jenis.map((j) => [j.kategori, j.kategori_label])).entries()];
  const URUTAN_KATEGORI = ["kendaraan", "sanitasi", "air", "hunian"];
  await simpan(
    "kategori",
    kategori.map(([id, label]) => ({ id, label, urutan: URUTAN_KATEGORI.indexOf(id) + 1 || 99 })),
    "id",
  );
  await simpan("unit_kerja", unit.map((u, i) => ({ ...u, urutan: i, sumber: SUMBER })), "id");
  // Kolom ikon & aktif sengaja tidak dikirim, agar pilihan admin tidak tertimpa.
  await simpan(
    "jenis_sarpras",
    jenis.map((j) => ({ id: j.id, nama: j.nama, kategori_id: j.kategori, satuan: j.satuan, urutan: j.id, sumber: SUMBER })),
    "id",
  );
  // serial: setel urutan id berikutnya setelah id tetap dari seed (migrasi 0004)
  const { error } = await db.rpc("avera_setel_urutan_jenis");
  if (error) throw new Error(`avera_setel_urutan_jenis: ${error.message}`);

  await simpan(
    "depo",
    depo.map((d) => ({ ...d, sumber: SUMBER })),
    "id",
    TIMPA,
  );
}

async function inventaris() {
  const inv = await baca<Inventaris[]>("inventaris.json");
  await simpan(
    "inventaris",
    inv.map((r) => ({
      depo_id: r.depo_id, jenis_id: r.jenis_id, stok: r.stok, di_depo: r.di_depo, dipinjam: r.dipinjam,
      baik: r.baik, rusak_ringan: r.rusak_ringan, rusak_berat: r.rusak_berat,
      keterangan: r.keterangan, flags: r.flags, sumber: SUMBER,
    })),
    "depo_id,jenis_id",
    TIMPA,
  );
}

async function kegiatan() {
  const keg = await baca<Kegiatan[]>("kegiatan.json");
  await simpan(
    "kegiatan",
    keg.map((k) => ({
      id: k.id, nama: k.nama, jenis: k.jenis, tahun: k.tahun, mulai: k.mulai, selesai: k.selesai,
      hari_h: k.hariH, harian_mulai: k.harianMulai, status: k.status, sumber: SUMBER,
      ringkasan_pdf: k.brief_unit === null ? null : {
        brief_unit: k.brief_unit, brief_personil: k.brief_personil,
        brief_pemanfaat: k.brief_pemanfaat, brief_provinsi: k.brief_provinsi,
      },
    })),
    "id",
    TIMPA,
  );

  const harian = await baca<{ kegiatan_id: string; tanggal_mulai: string; jumlah_per_hari: number[] }[]>(
    "pemanfaat_harian_nasional.json",
  );
  await simpan(
    "pemanfaat_harian_nasional",
    harian.flatMap((h) =>
      h.jumlah_per_hari.map((jumlah, i) => ({
        kegiatan_id: h.kegiatan_id, tanggal: tambahHari(h.tanggal_mulai, i), jumlah, sumber: SUMBER,
      })),
    ),
    "kegiatan_id,tanggal",
  );

  const tren = await baca<object[]>("tren_mudik_2024_2026.json");
  await simpan("tren_mudik", tren.map((t) => ({ ...t, sumber: SUMBER })), "tahun");

  const titik = await baca<{ nama: string; pemanfaat: Record<string, number> }[]>("tren_14_titik.json");
  await simpan(
    "tren_titik",
    titik.flatMap((t) =>
      Object.entries(t.pemanfaat).map(([tahun, pemanfaat]) => ({ nama: t.nama, tahun: Number(tahun), pemanfaat, sumber: SUMBER })),
    ),
    "nama,tahun",
  );
}

async function posko() {
  const daftar = await baca<Posko[]>("posko.json");
  const kode = await baca<Record<string, number>>("armada_kode.json");
  const gagalPeriode: string[] = [];

  await simpan(
    "posko",
    daftar.map((p) => {
      const [mulai, selesai] = periode(p.periode_teks);
      if (p.periode_teks && !mulai) gagalPeriode.push(`${p.id}: ${p.periode_teks}`);
      return {
        id: p.id, kegiatan_id: p.kegiatan_id, unit_id: p.unit_id, nama: p.nama, provinsi: p.provinsi,
        alamat: p.alamat, lat: p.lat, lng: p.lng, sumber_koordinat: p.sumber_koordinat,
        jumlah_personil: p.personil, periode_mulai: mulai, periode_selesai: selesai, periode_teks: p.periode_teks,
        pria_awal: p.pria, wanita_awal: p.wanita, halaman_pdf: p.halaman_pdf, flags: p.flags, sumber: SUMBER,
      };
    }),
    "id",
    TIMPA,
  );
  if (gagalPeriode.length) console.warn("  ! periode tidak terbaca:", gagalPeriode.join("; "));

  const armada = daftar.flatMap((p) =>
    Object.entries(p.armada).map(([k, jumlah]) => {
      if (!kode[k]) throw new Error(`Kode armada tidak dikenal: ${k} (posko ${p.id})`);
      return { posko_id: p.id, jenis_id: kode[k], jumlah };
    }),
  );
  await simpan("posko_armada", armada, "posko_id,jenis_id", TIMPA);
}

async function foto() {
  const daftar = await baca<{ posko_id: string; file: string; halaman_pdf: number; urutan: number }[]>("foto_posko.json");
  const unitPosko = new Map((await baca<Posko[]>("posko.json")).map((p) => [p.id, p.unit_id]));
  const bucket = db.storage.from("dokumentasi");

  // File yang sudah ada di Storage (per folder unit/posko)
  const ada = new Set<string>();
  for (const folder of new Set(daftar.map((f) => `${unitPosko.get(f.posko_id)}/${f.posko_id}`))) {
    const { data } = await bucket.list(folder, { limit: 100 });
    data?.forEach((o) => ada.add(`${folder}/${o.name}`));
  }

  let diunggah = 0;
  const baris = [];
  for (const f of daftar) {
    const unit = unitPosko.get(f.posko_id);
    if (!unit) throw new Error(`Foto ${f.file}: posko ${f.posko_id} tidak ada`);
    const tujuan = `${unit}/${f.posko_id}/${path.basename(f.file)}`;
    if (TIMPA || !ada.has(tujuan)) {
      const isi = await readFile(path.join(SEED, f.file));
      const { error } = await bucket.upload(tujuan, isi, { contentType: "image/jpeg", upsert: true });
      if (error) throw new Error(`Unggah ${tujuan}: ${error.message}`);
      diunggah++;
      if (diunggah % 25 === 0) console.log(`    … ${diunggah} foto diunggah`);
    }
    baris.push({ posko_id: f.posko_id, path: tujuan, urutan: f.urutan, halaman_pdf: f.halaman_pdf, sumber: SUMBER });
  }
  console.log(`  storage dokumentasi        ${String(diunggah).padStart(4)} foto diunggah, ${daftar.length - diunggah} sudah ada`);
  await simpan("foto_posko", baris, "path", TIMPA);

  const lokal = (await readdir(path.join(SEED, "foto"))).filter((n) => n.endsWith(".jpg")).length;
  if (lokal !== daftar.length) console.warn(`  ! foto di folder (${lokal}) ≠ foto_posko.json (${daftar.length})`);
}

// Draf pinjam-pakai dari keterangan PDF: satu peminjaman per tujuan yang terbaca, status perlu_dilengkapi.
// Stok tidak diubah (angka dipinjam sudah ada di inventaris).
async function drafPeminjaman() {
  const draf = await baca<Draf[]>("draf_peminjaman_dari_pdf.json");
  const pinjam: object[] = [];
  const item: object[] = [];

  for (const d of draf) {
    const tujuan = d.rincian_terbaca.length
      ? d.rincian_terbaca
      : d.dipinjam_menurut_pdf > 0
        ? [{ jumlah: d.dipinjam_menurut_pdf, tujuan: "(tujuan belum terbaca dari PDF)" }]
        : [];
    const catatan = [
      d.catatan,
      !d.rincian_terbaca.length ? "Keterangan PDF tidak bisa dirinci otomatis; lihat keterangan asli." : null,
      `Angka pinjam-pakai PDF untuk depo × jenis ini: ${d.dipinjam_menurut_pdf} unit.`,
    ].filter(Boolean).join(" ");

    tujuan.forEach((t, i) => {
      if (t.jumlah <= 0) return;
      const id = uuidDari(`draf-pdf:${d.depo_id}:${d.jenis_id}:${i}`);
      pinjam.push({
        id, unit_id: d.unit_id, peminjam: t.tujuan, status: "perlu_dilengkapi",
        keterangan_asli: d.keterangan_asli, catatan, sumber: SUMBER,
      });
      item.push({ peminjaman_id: id, depo_id: d.depo_id, jenis_id: d.jenis_id, jumlah: t.jumlah });
    });
  }
  await simpan("peminjaman", pinjam, "id", TIMPA);
  await simpan("peminjaman_item", item, "peminjaman_id,depo_id,jenis_id", TIMPA);
}

async function catatLog(mulai: number) {
  const { error } = await db.from("log_aktivitas").insert({
    aktor: "Skrip impor",
    aksi: TIMPA ? "mengubah" : "menambah",
    objek: "data awal",
    tabel: "impor",
    detail: `${SUMBER}${TIMPA ? " (--timpa)" : ""}, ${((Date.now() - mulai) / 1000).toFixed(0)} detik`,
  });
  if (error) throw error;
}

async function utama() {
  const mulai = Date.now();
  console.log(`Impor data awal ke ${url}${TIMPA ? "  [--timpa]" : ""}`);
  console.log("1. Referensi");
  await referensi();
  console.log("2. Inventaris");
  await inventaris();
  console.log("3. Kegiatan & data historis");
  await kegiatan();
  console.log("4. Posko");
  await posko();
  console.log("5. Draf pinjam-pakai");
  await drafPeminjaman();
  console.log("6. Foto dokumentasi");
  await foto();
  await catatLog(mulai);
  console.log(`Selesai dalam ${((Date.now() - mulai) / 1000).toFixed(1)} detik. Cek: npm run cek-impor`);
}

utama().catch((e) => {
  console.error("GAGAL:", e instanceof Error ? e.message : e);
  process.exit(1);
});
