import "server-only";
import PptxGenJS from "pptxgenjs";
import sharp from "sharp";
import { susunDeret } from "@/components/deret-harian";
import { IKON_BAWAAN } from "@/lib/ikon-data";
import { LABEL } from "@/lib/label";
import {
  briefNotes, judulLaporan, judulLengkap, labelH, statistik, tglPanjang, totalPosko, unitPosko,
  type DataLaporanInventaris, type DataLaporanKegiatan, type DataLaporanLengkap, type PoskoLaporan,
} from "@/lib/laporan";

// Export PowerPoint yang bisa diedit: isi sama dengan laporan PDF (components/laporan), gaya AVERA (Konsep 3.5).
// Teks, tabel, dan grafik = objek PowerPoint asli; foto posko, ikon jenis, dan peta = gambar.
// Ukuran slide 16:9 (13,33 × 7,5 in).

type Slide = ReturnType<PptxGenJS["addSlide"]>;
type Sel = PptxGenJS.TableCell;

const W = {
  navy: "0F2A5F", navy2: "173A7A", oranye: "F39C12", biru: "2F6FE4", wanita: "E0578F",
  muted: "6B7487", garis: "E3E7EF", fg: "1B2333", latar: "F6F8FB", kuning: "FFD28A", putih: "FFFFFF",
};
const FONT = "Poppins";
const LEBAR = 13.333;
const KIRI = 0.5;
const ISI_W = LEBAR - KIRI * 2;
const fmt = (n: number) => n.toLocaleString("id-ID");
const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export type GambarPpt = { data: string; w: number; h: number }; // data URI

// ===== Bahan gambar =====

// Ikon jenis (SVG) → PNG agar tampil di semua versi PowerPoint
async function ikonPng(kunci: string | null, cache: Map<string, string | null>) {
  if (!kunci) return null;
  if (cache.has(kunci)) return cache.get(kunci)!;
  const svg = IKON_BAWAAN[kunci];
  const hasil = svg ? `data:image/png;base64,${(await sharp(Buffer.from(svg)).resize(96, 60).png().toBuffer()).toString("base64")}` : null;
  cache.set(kunci, hasil);
  return hasil;
}

// Foto posko dari tautan Storage → JPEG diperkecil (4:3) agar ukuran PPT wajar
async function fotoKecil(url: string) {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const buf = await sharp(Buffer.from(await r.arrayBuffer())).rotate().resize(800, 600, { fit: "cover" }).jpeg({ quality: 68 }).toBuffer();
    return `data:image/jpeg;base64,${buf.toString("base64")}`;
  } catch {
    return null;
  }
}

async function siapkanFoto(d: DataLaporanLengkap, urlFoto: Record<string, string>) {
  const paths = d.kegiatan.flatMap((k) => k.posko.flatMap((p) => p.foto.slice(0, 4))).filter((p) => urlFoto[p]);
  const hasil = new Map<string, string>();
  for (let i = 0; i < paths.length; i += 8) {
    const bagian = paths.slice(i, i + 8);
    const isi = await Promise.all(bagian.map((p) => fotoKecil(urlFoto[p])));
    bagian.forEach((p, k) => { if (isi[k]) hasil.set(p, isi[k]!); });
  }
  return hasil;
}

// ===== Kerangka slide =====

function definisiMaster(pptx: PptxGenJS) {
  pptx.defineSlideMaster({
    title: "ISI",
    background: { color: W.putih },
    objects: [
      { text: { text: `${LABEL.produk} · ${LABEL.produkResmi}`, options: { x: KIRI, y: 7.08, w: 9, h: 0.3, fontFace: FONT, fontSize: 8, color: W.muted } } },
    ],
    slideNumber: { x: LEBAR - KIRI - 1.2, y: 7.08, w: 1.2, h: 0.3, fontFace: FONT, fontSize: 8, color: W.muted, align: "right" },
  });
  pptx.defineSlideMaster({ title: "SAMPUL", background: { color: W.navy } });
}

// Judul halaman gaya AVERA: judul navy + keterangan abu + garis oranye
function slideIsi(pptx: PptxGenJS, judul: string, sub?: string): Slide {
  const s = pptx.addSlide({ masterName: "ISI" });
  s.addText(judul, { x: KIRI, y: 0.3, w: ISI_W, h: 0.5, fontFace: FONT, fontSize: 20, bold: true, color: W.navy, margin: 0 });
  if (sub) s.addText(sub, { x: KIRI, y: 0.78, w: ISI_W, h: 0.3, fontFace: FONT, fontSize: 10, color: W.muted, margin: 0 });
  s.addShape("line", { x: KIRI, y: 1.15, w: ISI_W, h: 0, line: { color: W.oranye, width: 2 } });
  return s;
}

function kotakAngka(s: Slide, x: number, y: number, w: number, h: number, n: number, label: string, ukuranLabel = 9) {
  s.addShape("roundRect", { x, y, w, h, rectRadius: 0.08, fill: { color: W.putih }, line: { color: W.garis, width: 1 } });
  s.addText([
    { text: fmt(n), options: { fontSize: 20, bold: true, color: W.navy, breakLine: true } },
    { text: label, options: { fontSize: ukuranLabel, color: W.muted } },
  ], { x: x + 0.1, y, w: w - 0.2, h, fontFace: FONT, valign: "middle", margin: 0 });
}

const kepala = (teks: string, rata: "left" | "right" | "center" = "left", fontSize?: number): Sel =>
  ({ text: teks, options: { bold: true, color: W.putih, fill: { color: W.navy2 }, align: rata, valign: "middle", ...(fontSize ? { fontSize } : {}) } });
const sel = (isi: string | number | null, angka = false, tebal = false): Sel =>
  ({ text: isi === null || isi === "" ? "" : typeof isi === "number" ? fmt(isi) : isi, options: { align: angka ? "right" : "left", bold: tebal, valign: "middle" } });
const baris_total = (cells: Sel[]): Sel[] => cells.map((c) => ({ ...c, options: { ...c.options, bold: true, fill: { color: W.latar } } }));

const TABEL = { fontFace: FONT, color: W.fg, border: { type: "solid" as const, pt: 0.5, color: W.garis }, margin: 0.04 };

// ===== Ikon jenis pada tabel =====
// Sel tabel PowerPoint tidak bisa berisi gambar: ikon diletakkan tepat di atas sel. Karena itu tinggi baris
// tabel yang memuat ikon ditetapkan (rowH), dan kolom ikon dihitung dari colW.
type IkonJenis = Map<number, string | null>;
const TINGGI_KEPALA_IKON = 0.85;
const kepalaIkon = (teks: string): Sel =>
  ({ text: teks, options: { bold: true, color: W.putih, fill: { color: W.navy2 }, align: "center", valign: "bottom", fontSize: 6.5 } });

function ikonDiKepala(s: Slide, ikon: IkonJenis, jenisIds: number[], colW: number[], kolomAwal: number, y: number) {
  let x = KIRI + colW.slice(0, kolomAwal).reduce((a, b) => a + b, 0);
  jenisIds.forEach((id, k) => {
    const w = colW[kolomAwal + k];
    const png = ikon.get(id);
    if (png) s.addImage({ data: png, x: x + (w - 0.4) / 2, y: y + 0.08, w: 0.4, h: 0.25 });
    x += w;
  });
}

// Bagi baris tabel ke beberapa slide (judul diulang dengan "(lanjutan)")
function potong<T>(xs: T[], per: number) {
  return Array.from({ length: Math.max(1, Math.ceil(xs.length / per)) }, (_, i) => xs.slice(i * per, i * per + per));
}

// ===== Sampul =====

function sampul(pptx: PptxGenJS, opsi: { label: string; judul: string; isi: string[]; kiri: string; kanan: string }) {
  const s = pptx.addSlide({ masterName: "SAMPUL" });
  s.addShape("ellipse", { x: LEBAR - 3, y: 5.2, w: 4.2, h: 4.2, fill: { color: W.oranye, transparency: 85 }, line: { type: "none" } });
  s.addShape("roundRect", { x: 0.8, y: 0.7, w: 0.62, h: 0.62, rectRadius: 0.1, fill: { color: W.oranye }, line: { type: "none" } });
  s.addText("PU", { x: 0.8, y: 0.7, w: 0.62, h: 0.62, fontFace: FONT, fontSize: 11, bold: true, color: W.navy, align: "center", valign: "middle" });
  s.addText([
    { text: "KEMENTERIAN PEKERJAAN UMUM", options: { bold: true, fontSize: 12, breakLine: true } },
    { text: LABEL.instansi, options: { fontSize: 11 } },
  ], { x: 1.55, y: 0.7, w: 8, h: 0.62, fontFace: FONT, color: W.putih, valign: "middle", margin: 0 });
  s.addText(opsi.label.toUpperCase(), { x: 0.8, y: 2.55, w: 11.5, h: 0.35, fontFace: FONT, fontSize: 11, bold: true, color: W.kuning, charSpacing: 3, margin: 0 });
  s.addText(opsi.judul, { x: 0.8, y: 2.95, w: 9.5, h: 1.6, fontFace: FONT, fontSize: 36, bold: true, color: W.putih, valign: "top", margin: 0, fit: "shrink" });
  if (opsi.isi.length) {
    s.addText(opsi.isi.map((t) => ({ text: t, options: { bullet: opsi.isi.length > 1, breakLine: true } })),
      { x: 0.8, y: 4.6, w: 10, h: 1.4, fontFace: FONT, fontSize: 14, color: W.putih, valign: "top", margin: 0, paraSpaceAfter: 4 });
  }
  s.addText(opsi.kiri, { x: 0.8, y: 6.7, w: 6, h: 0.3, fontFace: FONT, fontSize: 9, color: W.putih, margin: 0 });
  s.addText(opsi.kanan, { x: LEBAR - 7.3, y: 6.7, w: 6.5, h: 0.3, fontFace: FONT, fontSize: 9, color: W.putih, align: "right", margin: 0 });
}

const cakupanTeks = (c: { nama: string | null }) => (c.nama ? `Cakupan: ${c.nama}` : "Cakupan: nasional (Depo Pusat + 34 BPBPK)");

// ===== Inventaris =====

function rekapInventaris(pptx: PptxGenJS, d: DataLaporanInventaris, ikon: IkonJenis) {
  const jenis = d.jenisSarpras;
  const head: Sel[] = [kepala("No", "right"), kepala("Unit kerja"), ...jenis.map((j) => kepalaIkon(j.nama)), kepala("Total", "right")];
  const baris = d.unit.map((u, i) => {
    const n = jenis.map((j) => u.baris.find((b) => b.jenis_id === j.id)?.stok ?? 0);
    return [sel(i + 1, true), sel(u.nama), ...n.map((x) => sel(x || "–", true)), sel(n.reduce((a, b) => a + b, 0), true, true)];
  });
  const total = jenis.map((j) => d.unit.reduce((a, u) => a + (u.baris.find((b) => b.jenis_id === j.id)?.stok ?? 0), 0));
  const colW = [0.35, 1.9, ...jenis.map(() => (ISI_W - 0.35 - 1.9 - 0.55) / jenis.length), 0.55];
  const halaman = potong(baris, 18);
  halaman.forEach((bs, i) => {
    const s = slideIsi(pptx, `Rekapitulasi Peralatan & Kendaraan${halaman.length > 1 ? ` [${i + 1}]` : ""}`,
      `${d.cakupan.nama ?? "Depo Pusat + 34 BPBPK"} · semua kolom jenis dalam satuan unit`);
    const rows: Sel[][] = [head, ...bs];
    if (i === halaman.length - 1 && d.unit.length > 1) rows.push(baris_total([sel(""), sel("Total"), ...total.map((t) => sel(t, true)), sel(total.reduce((a, b) => a + b, 0), true)]));
    s.addTable(rows, { ...TABEL, x: KIRI, y: 1.35, w: ISI_W, colW, fontSize: 7.5, rowH: [TINGGI_KEPALA_IKON, ...rows.slice(1).map(() => 0.26)] });
    ikonDiKepala(s, ikon, jenis.map((j) => j.id), colW, 2, 1.35);
  });
}

function inventarisUnit(pptx: PptxGenJS, d: DataLaporanInventaris, ikon: IkonJenis) {
  const jenis = new Map(d.jenisSarpras.map((j) => [j.id, j]));
  // Kolom ke-2 kosong untuk ikon jenis
  const colW = [0.35, 0.45, 1.7, 0.6, 0.85, 0.9, 0.6, 0.75, 0.75, ISI_W - 6.95];
  const lebarKet = colW[9];
  const Y = 1.3, KEPALA = 0.4;
  // Tinggi baris ditetapkan dari jumlah baris keterangan (huruf 6 pt ≈ 0,1 in per baris) agar posisi ikon pas
  const tinggi = (ket: string | null) => {
    const baris = (ket ?? "").split("\n").reduce((a, l) => a + Math.max(1, Math.ceil(l.length / (lebarKet / 0.045))), 0);
    return Math.max(0.27, baris * 0.1 + 0.07);
  };
  for (const u of d.unit) {
    const s = slideIsi(pptx, u.nama, `Inventaris peralatan & kendaraan · ${u.wilayah} · satuan: unit`);
    const head: Sel[] = ["No", "", "Jenis", "Stok", "Kantor/Depo", "Pinjam-Pakai", "Baik", "Rusak Ringan", "Rusak Berat", "Keterangan"]
      .map((t, i) => kepala(t, i === 2 || i === 9 ? "left" : "right"));
    const T = (k: "stok" | "di_depo" | "dipinjam" | "baik" | "rr" | "rb") => u.baris.reduce((a, b) => a + b[k], 0);
    const rows: Sel[][] = [head, ...u.baris.map((b, i) => [
      sel(i + 1, true), sel(""), sel(jenis.get(b.jenis_id)?.nama ?? String(b.jenis_id)), sel(b.stok, true, true), sel(b.di_depo, true), sel(b.dipinjam, true),
      sel(b.baik, true), sel(b.rr, true), sel(b.rb, true),
      { text: b.keterangan ?? "", options: { fontSize: 6, valign: "middle" } } satisfies Sel,
    ]),
    baris_total([sel(""), sel(""), sel("Total"), sel(T("stok"), true), sel(T("di_depo"), true), sel(T("dipinjam"), true), sel(T("baik"), true), sel(T("rr"), true), sel(T("rb"), true), sel("")])];
    const rowH = [KEPALA, ...u.baris.map((b) => tinggi(b.keterangan)), 0.27];
    s.addTable(rows, { ...TABEL, margin: 0.02, x: KIRI, y: Y, w: ISI_W, colW, fontSize: 7.5, rowH });
    let y = Y + KEPALA;
    u.baris.forEach((b, i) => {
      const png = ikon.get(b.jenis_id);
      if (png) s.addImage({ data: png, x: KIRI + colW[0] + (colW[1] - 0.36) / 2, y: y + (rowH[i + 1] - 0.225) / 2, w: 0.36, h: 0.225 });
      y += rowH[i + 1];
    });
  }
}

// ===== Kegiatan =====

function briefNotesSlide(pptx: PptxGenJS, d: DataLaporanKegiatan) {
  const s = slideIsi(pptx, "Brief Notes", d.kegiatan.nama);
  const notes = briefNotes(d);
  const st = statistik(d);
  s.addText(notes.length ? notes.map((n) => ({ text: n, options: { bullet: { type: "number" as const }, breakLine: true } })) : "Belum ada data posko untuk kegiatan ini.",
    { x: KIRI, y: 1.35, w: ISI_W, h: 4.3, fontFace: FONT, fontSize: 12, color: W.fg, valign: "top", paraSpaceAfter: 6, fit: "shrink", margin: 0 });
  const puncak = d.harian.length ? Math.max(...d.harian.map((h) => h.jumlah)) : 0;
  const kotak: [number, string][] = [[st.posko, `posko di ${fmt(st.provinsi.length)} provinsi`], [st.unit, "unit diturunkan"], [st.personil, "orang personil"], [st.pemanfaat, "orang pemanfaat"], [puncak, "orang, puncak harian"]];
  const lebar = (ISI_W - 0.4) / 5;
  kotak.forEach(([n, l], i) => kotakAngka(s, KIRI + i * (lebar + 0.1), 5.85, lebar, 0.95, n, l));
}

function rekapHarianSlide(pptx: PptxGenJS, d: DataLaporanKegiatan) {
  if (!d.harian.length) return;
  const deret = susunDeret(d.harian, d.kegiatan.harian_mulai, d.kegiatan.selesai, d.kegiatan.hari_h);
  const s = slideIsi(pptx, "Rekapitulasi Pengguna per Hari", "Jumlah pemanfaat per hari (orang)");
  s.addChart(pptx.ChartType.bar, [{ name: "Pemanfaat (orang)", labels: deret.map((x) => labelH(x.h)), values: deret.map((x) => x.jumlah) }], {
    x: KIRI, y: 1.35, w: ISI_W, h: 5.5, barDir: "col", chartColors: [W.biru], barGapWidthPct: 40,
    showValue: true, dataLabelFontSize: 8, dataLabelColor: W.fg, dataLabelFormatCode: "#,##0", dataLabelPosition: "outEnd",
    catAxisLabelFontSize: 9, catAxisLabelFontFace: FONT, valAxisLabelFontSize: 9, valAxisLabelFontFace: FONT, valAxisLabelFormatCode: "#,##0",
    showValAxisTitle: true, valAxisTitle: "orang", valAxisTitleFontSize: 9, valGridLine: { color: W.garis, size: 0.5 },
    showLegend: false,
  });
}

function trenSlide(pptx: PptxGenJS, d: DataLaporanKegiatan) {
  if (!d.tren.length) return;
  const t = d.tren;
  const s = slideIsi(pptx, `Tren ${d.kegiatan.jenis} ${t[0].tahun}–${t[t.length - 1].tahun}`);
  s.addChart(pptx.ChartType.bar, [{ name: "Pemanfaat (orang)", labels: t.map((x) => String(x.tahun)), values: t.map((x) => x.pemanfaat) }], {
    x: KIRI, y: 1.35, w: 5.9, h: 4.6, barDir: "col", chartColors: [W.biru], showValue: true, dataLabelFormatCode: "#,##0", dataLabelFontSize: 10,
    catAxisLabelFontFace: FONT, valAxisLabelFontFace: FONT, valAxisLabelFormatCode: "#,##0", showValAxisTitle: true, valAxisTitle: "orang", valAxisTitleFontSize: 9,
    valGridLine: { color: W.garis, size: 0.5 }, showLegend: true, legendPos: "b", legendFontSize: 9, showTitle: true, title: "Jumlah pemanfaat per tahun", titleFontSize: 11, titleColor: W.navy,
  });
  const baris: [string, (x: (typeof t)[number]) => string | number][] = [
    ["Lokasi (posko)", (x) => x.lokasi], ["Provinsi", (x) => x.provinsi], ["Durasi", (x) => x.durasi], ["Pemanfaat (orang)", (x) => x.pemanfaat],
    ["Unit sarana (unit)", (x) => x.unit], ["Personil (orang)", (x) => x.personil], ["Puncak harian", (x) => x.puncak],
  ];
  s.addTable([[kepala("Keterangan"), ...t.map((x) => kepala(String(x.tahun), "right"))], ...baris.map(([l, f]) => [sel(l), ...t.map((x) => sel(f(x), typeof f(x) === "number"))])],
    { ...TABEL, x: 6.7, y: 1.35, w: ISI_W - 6.2, colW: [1.8, ...t.map(() => (ISI_W - 6.2 - 1.8) / t.length)], fontSize: 9, rowH: 0.42 });
}

function petaSlide(pptx: PptxGenJS, d: DataLaporanKegiatan, peta: GambarPpt | undefined) {
  const n = d.posko.filter((p) => p.lat !== null && p.lng !== null).length;
  if (!n) return;
  const s = slideIsi(pptx, "Peta Titik Lokasi", `${fmt(n)} posko berkoordinat`);
  if (peta) {
    const h = Math.min(5.5, (ISI_W * peta.h) / peta.w);
    const w = (h * peta.w) / peta.h;
    s.addImage({ data: peta.data, x: KIRI + (ISI_W - w) / 2, y: 1.35, w, h });
  } else {
    s.addText("Gambar peta tidak tersedia (browser untuk mengambil gambar peta tidak ditemukan).", { x: KIRI, y: 3, w: ISI_W, h: 0.5, fontFace: FONT, fontSize: 12, color: W.muted, align: "center" });
  }
}

function dukunganProvinsiSlide(pptx: PptxGenJS, d: DataLaporanKegiatan, ikon: IkonJenis) {
  const jenisDipakai = d.jenisSarpras.filter((j) => d.posko.some((p) => p.armada[j.id]));
  const prov = [...new Set(d.posko.map((p) => p.provinsi))].sort();
  if (!prov.length) return;
  const head = [kepala("No", "right"), kepala("Provinsi"), kepala("Posko", "right"), ...jenisDipakai.map((j) => kepalaIkon(j.nama)), kepala("Total", "right")];
  const baris = prov.map((pv, i) => {
    const ps = d.posko.filter((p) => p.provinsi === pv);
    return [sel(i + 1, true), sel(pv), sel(ps.length, true), ...jenisDipakai.map((j) => sel(ps.reduce((a, p) => a + (p.armada[j.id] ?? 0), 0) || "", true)), sel(ps.reduce((a, p) => a + unitPosko(p), 0), true, true)];
  });
  const total = baris_total([sel(""), sel("Total"), sel(d.posko.length, true), ...jenisDipakai.map((j) => sel(d.posko.reduce((a, p) => a + (p.armada[j.id] ?? 0), 0), true)), sel(d.posko.reduce((a, p) => a + unitPosko(p), 0), true)]);
  const colW = [0.35, 2.4, 0.6, ...jenisDipakai.map(() => (ISI_W - 0.35 - 2.4 - 0.6 - 0.7) / jenisDipakai.length), 0.7];
  const halaman = potong(baris, 14);
  halaman.forEach((bs, i) => {
    const s = slideIsi(pptx, `Dukungan Sarpras per Provinsi${halaman.length > 1 ? ` [${i + 1}]` : ""}`, "Satuan: unit (kecuali kolom Posko)");
    const rows = [head, ...bs, ...(i === halaman.length - 1 ? [total] : [])];
    s.addTable(rows, { ...TABEL, x: KIRI, y: 1.35, w: ISI_W, colW, fontSize: 8.5, rowH: [TINGGI_KEPALA_IKON, ...rows.slice(1).map(() => 0.33)] });
    ikonDiKepala(s, ikon, jenisDipakai.map((j) => j.id), colW, 3, 1.35);
  });
}

function rekapTitikSlide(pptx: PptxGenJS, d: DataLaporanKegiatan, ikon: IkonJenis) {
  if (!d.posko.length) return;
  const jenisDipakai = d.jenisSarpras.filter((j) => d.posko.some((p) => p.armada[j.id]));
  const head = [kepala("No", "right"), kepala("Provinsi"), kepala("Titik"), ...jenisDipakai.map((j) => kepalaIkon(j.nama)),
    kepala("Personil (orang)", "right", 6.5), kepala("Pria (orang)", "right", 6.5), kepala("Wanita (orang)", "right", 6.5), kepala("Pemanfaat (orang)", "right", 6.5), kepala("Unit kerja")];
  const baris = d.posko.map((p, i) => [sel(i + 1, true), sel(p.provinsi), sel(p.nama), ...jenisDipakai.map((j) => sel(p.armada[j.id] ?? "", true)),
    sel(p.personil, true), sel(p.pria, true), sel(p.wanita, true), sel(totalPosko(p), true, true), sel(p.unit_nama)]);
  const st = statistik(d);
  const total = baris_total([sel(""), sel(""), sel("Total"), ...jenisDipakai.map((j) => sel(d.posko.reduce((a, p) => a + (p.armada[j.id] ?? 0), 0), true)),
    sel(st.personil, true), sel(d.posko.reduce((a, p) => a + p.pria, 0), true), sel(d.posko.reduce((a, p) => a + p.wanita, 0), true), sel(st.pemanfaat, true), sel("")]);
  const tetap = 0.35 + 1.3 + 2.4 + 0.72 * 4 + 1.5;
  const colW = [0.35, 1.3, 2.4, ...jenisDipakai.map(() => (ISI_W - tetap) / jenisDipakai.length), 0.72, 0.72, 0.72, 0.72, 1.5];
  const halaman = potong(baris, 16);
  halaman.forEach((bs, i) => {
    const s = slideIsi(pptx, `Rekapitulasi Titik Dukungan${halaman.length > 1 ? ` [${i + 1}]` : ""}`, "Kolom jenis dalam satuan unit");
    const rows = [head, ...bs, ...(i === halaman.length - 1 ? [total] : [])];
    // Hanya baris kepala yang tingginya ditetapkan (tempat ikon); baris isi boleh memanjang bila nama titik panjang
    s.addTable(rows, { ...TABEL, x: KIRI, y: 1.35, w: ISI_W, colW, fontSize: 7.5, rowH: [TINGGI_KEPALA_IKON, ...rows.slice(1).map(() => 0.25)] });
    ikonDiKepala(s, ikon, jenisDipakai.map((j) => j.id), colW, 3, 1.35);
  });
}

function rekapSarprasSlide(pptx: PptxGenJS, d: DataLaporanKegiatan, ikon: IkonJenis) {
  if (!d.rekapSarpras.length) return;
  const jenis = d.jenisSarpras;
  const head = [kepala("No", "right"), kepala("Unit kerja"), ...jenis.map((j) => kepalaIkon(j.nama)), kepala("Total", "right")];
  const baris = d.rekapSarpras.map((u, i) => {
    const n = jenis.map((j) => u.stok[j.id] ?? 0);
    return [sel(i + 1, true), sel(u.nama), ...n.map((x) => sel(x || "–", true)), sel(n.reduce((a, b) => a + b, 0), true, true)];
  });
  const colW = [0.35, 1.9, ...jenis.map(() => (ISI_W - 0.35 - 1.9 - 0.55) / jenis.length), 0.55];
  const halaman = potong(baris, 18);
  halaman.forEach((bs, i) => {
    const s = slideIsi(pptx, `Rekapitulasi Sarpras per Unit Kerja${halaman.length > 1 ? ` [${i + 1}]` : ""}`, "Jumlah peralatan & kendaraan (unit) saat laporan dibuat");
    s.addTable([head, ...bs], { ...TABEL, x: KIRI, y: 1.35, w: ISI_W, colW, fontSize: 7.5, rowH: [TINGGI_KEPALA_IKON, ...bs.map(() => 0.26)] });
    ikonDiKepala(s, ikon, jenis.map((j) => j.id), colW, 2, 1.35);
  });
}

async function poskoSlide(pptx: PptxGenJS, p: PoskoLaporan, d: DataLaporanKegiatan, foto: Map<string, string>, ikon: Map<string, string | null>) {
  const s = slideIsi(pptx, p.nama, `${p.provinsi} · ${p.unit_nama}`);
  if (p.periode) {
    s.addText(`Periode ${p.periode}`, { shape: "roundRect", rectRadius: 0.15, x: LEBAR - KIRI - 3.2, y: 0.32, w: 3.2, h: 0.38, fill: { color: W.navy }, color: W.putih, fontFace: FONT, fontSize: 10, bold: true, align: "center", valign: "middle" });
  }
  // Kiri: 4 foto 2 × 2
  const fw = 3.25, fh = fw * 0.75, gap = 0.12;
  const daftar = p.foto.slice(0, 4).map((f) => foto.get(f)).filter(Boolean) as string[];
  if (daftar.length) {
    daftar.forEach((data, i) => s.addImage({ data, x: KIRI + (i % 2) * (fw + gap), y: 1.35 + Math.floor(i / 2) * (fh + gap), w: fw, h: fh }));
  } else {
    s.addText("Belum ada foto dokumentasi.", { x: KIRI, y: 1.35, w: fw * 2 + gap, h: fh * 2 + gap, fontFace: FONT, fontSize: 12, color: W.muted, align: "center", valign: "middle", fill: { color: W.latar } });
  }
  // Kanan: angka, grafik pria/wanita, armada, alamat
  const x0 = KIRI + fw * 2 + gap + 0.35, w0 = LEBAR - KIRI - x0, kw = (w0 - 0.3) / 4;
  ([[totalPosko(p), "pemanfaat (orang)"], [p.pria, "pria (orang)"], [p.wanita, "wanita (orang)"], [p.personil, "personel (orang)"]] as const)
    .forEach(([n, l], i) => kotakAngka(s, x0 + i * (kw + 0.1), 1.35, kw, 0.8, n, l, 7.5));
  s.addChart(pptx.ChartType.bar, [
    { name: "Pria", labels: ["Pemanfaat (orang)"], values: [p.pria] },
    { name: "Wanita", labels: ["Pemanfaat (orang)"], values: [p.wanita] },
  ], {
    x: x0, y: 2.25, w: w0, h: 2.1, barDir: "col", barGrouping: "clustered", chartColors: [W.biru, W.wanita], barGapWidthPct: 80,
    showValue: true, dataLabelFormatCode: "#,##0", dataLabelFontSize: 9, catAxisLabelFontFace: FONT, catAxisLabelFontSize: 9,
    valAxisHidden: true, valGridLine: { style: "none" }, showLegend: true, legendPos: "r", legendFontSize: 9, legendFontFace: FONT,
  });
  s.addText("ARMADA YANG DIGUNAKAN", { x: x0, y: 4.45, w: w0, h: 0.25, fontFace: FONT, fontSize: 8, bold: true, color: W.muted, charSpacing: 1, margin: 0 });
  const armada = Object.entries(p.armada);
  for (const [i, [j, n]] of armada.entries()) {
    const jenis = d.jenisSarpras.find((x) => String(x.id) === j);
    const y = 4.75 + Math.floor(i / 2) * 0.34, x = x0 + (i % 2) * (w0 / 2);
    const png = await ikonPng(jenis?.ikon ?? null, ikon);
    if (png) s.addImage({ data: png, x, y: y + 0.02, w: 0.42, h: 0.26 });
    s.addText([{ text: `${jenis?.nama ?? j} ` }, { text: `${fmt(n)} unit`, options: { bold: true, color: W.navy } }],
      { x: x + 0.48, y, w: w0 / 2 - 0.5, h: 0.3, fontFace: FONT, fontSize: 9, color: W.fg, valign: "middle", margin: 0 });
  }
  if (!armada.length) s.addText("–", { x: x0, y: 4.75, w: 1, h: 0.3, fontFace: FONT, fontSize: 9, color: W.muted, margin: 0 });
  const yInfo = 4.85 + Math.ceil(Math.max(1, armada.length) / 2) * 0.34;
  s.addText([
    { text: "Alamat   ", options: { color: W.muted } }, { text: p.alamat ?? "–", options: { breakLine: true } },
    { text: "Koordinat   ", options: { color: W.muted } }, { text: p.lat !== null && p.lng !== null ? `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}` : "–" },
  ], { x: x0, y: yInfo, w: w0, h: Math.max(0.6, 6.9 - yInfo), fontFace: FONT, fontSize: 9, color: W.fg, valign: "top", margin: 0, paraSpaceAfter: 3, fit: "shrink" });
}

// ===== Susunan lengkap (urutan sama dengan export PDF "semua") =====

export async function buatPptLengkap(d: DataLaporanLengkap, urlFoto: Record<string, string>, peta: GambarPpt[]) {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = LABEL.instansi;
  pptx.company = LABEL.instansi;
  pptx.title = judulLengkap(d);
  definisiMaster(pptx);

  const [foto, ikon] = [await siapkanFoto(d, urlFoto), new Map<string, string | null>()];
  const waktu = `Data per ${WAKTU.format(new Date(d.dibuat))} · dibuat ${WAKTU.format(new Date())}`;

  sampul(pptx, {
    label: LABEL.produkResmi, judul: judulLengkap(d), kiri: cakupanTeks(d.cakupan), kanan: waktu,
    isi: [`Inventaris peralatan & kendaraan · ${fmt(d.inventaris.unit.length)} unit kerja`, ...d.kegiatan.map((k) => `${k.kegiatan.nama} · ${tglPanjang(k.kegiatan.mulai)} – ${tglPanjang(k.kegiatan.selesai)}`)],
  });
  // Ikon tiap jenis (PNG) dipakai di kepala tabel & kolom jenis
  const ikonJenis: IkonJenis = new Map();
  for (const j of d.inventaris.jenisSarpras) ikonJenis.set(j.id, await ikonPng(j.ikon, ikon));
  rekapInventaris(pptx, d.inventaris, ikonJenis);
  inventarisUnit(pptx, d.inventaris, ikonJenis);

  // Gambar peta urut sesuai kegiatan yang punya posko berkoordinat (hanya kegiatan itu yang punya peta di halaman cetak)
  let iPeta = 0;
  for (const k of d.kegiatan) {
    const st = statistik(k);
    const petaIni = k.posko.some((p) => p.lat !== null && p.lng !== null) ? peta[iPeta++] : undefined;
    sampul(pptx, {
      label: LABEL.produkResmi, judul: judulLaporan(k), kiri: cakupanTeks(k.cakupan), kanan: waktu,
      isi: [`${tglPanjang(k.kegiatan.mulai)} – ${tglPanjang(k.kegiatan.selesai)}${st.posko ? ` · ${fmt(st.posko)} posko di ${fmt(st.provinsi.length)} provinsi` : ""}`],
    });
    const nasional = !k.cakupan.unit_id;
    briefNotesSlide(pptx, k);
    if (nasional) rekapHarianSlide(pptx, k);
    if (nasional) trenSlide(pptx, k);
    petaSlide(pptx, k, petaIni);
    dukunganProvinsiSlide(pptx, k, ikonJenis);
    rekapTitikSlide(pptx, k, ikonJenis);
    rekapSarprasSlide(pptx, k, ikonJenis);
    for (const p of k.posko) await poskoSlide(pptx, p, k, foto, ikon);
  }

  return (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
}
