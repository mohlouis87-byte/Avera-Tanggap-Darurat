// Data laporan dalam bentuk JSON biasa: dirender langsung (Draf) atau disimpan sebagai snapshot (Final).

export type JenisRingkas = { id: number; nama: string; ikon: string | null; kategori_id: string };

export type PoskoLaporan = {
  id: string; nama: string; unit_id: string; unit_nama: string; provinsi: string; alamat: string | null;
  lat: number | null; lng: number | null; personil: number; pria: number; wanita: number;
  periode: string | null; armada: Record<string, number>; foto: string[]; ada_log: boolean; flags: string[];
};

export type DataLaporanKegiatan = {
  jenis: "kegiatan";
  dibuat: string;
  cakupan: { unit_id: string | null; nama: string | null };
  kegiatan: {
    id: string; nama: string; jenis: string; mulai: string; selesai: string; hari_h: string | null;
    harian_mulai: string | null; ringkasan_pdf: Record<string, number> | null;
  };
  jenisSarpras: JenisRingkas[];
  posko: PoskoLaporan[];
  harian: { tanggal: string; jumlah: number }[];
  tren: { tahun: number; lokasi: number; provinsi: number; durasi: string; pemanfaat: number; unit: number; personil: number; puncak: string }[];
  rekapSarpras: { unit_id: string; nama: string; stok: Record<string, number> }[];
};

export type BarisInventarisLaporan = {
  jenis_id: number; stok: number; di_depo: number; dipinjam: number; baik: number; rr: number; rb: number; keterangan: string | null; perlu_cek: boolean;
};

export type DataLaporanInventaris = {
  jenis: "inventaris";
  dibuat: string;
  cakupan: { unit_id: string | null; nama: string | null };
  jenisSarpras: JenisRingkas[];
  unit: { unit_id: string; nama: string; wilayah: string; baris: BarisInventarisLaporan[] }[];
};

export type DataLaporan = DataLaporanKegiatan | DataLaporanInventaris;

// Export gabungan: inventaris + semua kegiatan yang punya data posko dalam satu PDF (urutan seperti PDF sumber).
// Tidak difinalkan sendiri; tiap bagian memakai versi Final-nya bila sudah ada.
export type DataLaporanLengkap = {
  dibuat: string;
  cakupan: { unit_id: string | null; nama: string | null };
  inventaris: DataLaporanInventaris;
  kegiatan: DataLaporanKegiatan[];
};

export const judulLengkap = (d: DataLaporanLengkap) =>
  `Laporan Tanggap Darurat Cipta Karya ${new Date(d.dibuat).getFullYear()}${d.cakupan.nama ? ` - ${d.cakupan.nama}` : ""}`;

export const totalPosko = (p: Pick<PoskoLaporan, "pria" | "wanita">) => p.pria + p.wanita;
export const unitPosko = (p: Pick<PoskoLaporan, "armada">) => Object.values(p.armada).reduce((a, b) => a + b, 0);

export function statistik(d: DataLaporanKegiatan) {
  const prov = [...new Set(d.posko.map((p) => p.provinsi).filter(Boolean))];
  return {
    posko: d.posko.length, provinsi: prov, unit: d.posko.reduce((a, p) => a + unitPosko(p), 0),
    personil: d.posko.reduce((a, p) => a + p.personil, 0), pemanfaat: d.posko.reduce((a, p) => a + totalPosko(p), 0),
  };
}

const fmt = (n: number) => n.toLocaleString("id-ID");
const TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const tglPanjang = (iso: string | null | undefined) => (iso ? TGL.format(new Date(`${iso}T00:00:00Z`)) : "–");
const selisih = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
export const labelH = (h: number) => (h === 0 ? "H" : h > 0 ? `H+${h}` : `H${h}`);

// Brief notes otomatis (docs/03 §B.2)
export function briefNotes(d: DataLaporanKegiatan): string[] {
  const st = statistik(d);
  if (!st.posko) return [];
  const namaJenis = new Map(d.jenisSarpras.map((j) => [String(j.id), j.nama]));
  const armada = new Map<string, number>();
  d.posko.forEach((p) => Object.entries(p.armada).forEach(([k, v]) => armada.set(k, (armada.get(k) ?? 0) + v)));
  const urut = d.posko.filter((p) => totalPosko(p) > 0).sort((a, b) => totalPosko(b) - totalPosko(a));
  const lebih1000 = urut.filter((p) => totalPosko(p) > 1000);
  const n: string[] = [
    `Dukungan ${d.kegiatan.jenis.toLowerCase()} dilakukan pada ${fmt(st.posko)} titik lokasi di ${fmt(st.provinsi.length)} provinsi (${st.provinsi.join(", ")}).`,
    `Total dukungan ${fmt(st.unit)} unit sarana dan ${fmt(st.personil)} orang personil: ${[...armada.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${fmt(v)} unit ${namaJenis.get(k) ?? k}`).join(", ")}.`,
    `Jumlah pemanfaat sebanyak ${fmt(st.pemanfaat)} orang pada periode ${tglPanjang(d.kegiatan.mulai)} – ${tglPanjang(d.kegiatan.selesai)}.`,
  ];
  if (d.harian.length) {
    const puncak = d.harian.reduce((a, h) => (h.jumlah > a.jumlah ? h : a));
    const h = d.kegiatan.hari_h ? ` (${labelH(selisih(d.kegiatan.hari_h, puncak.tanggal))})` : "";
    n.push(`Pemanfaat harian tertinggi ${fmt(puncak.jumlah)} orang pada ${tglPanjang(puncak.tanggal)}${h}.`);
  }
  if (lebih1000.length) n.push(`${fmt(lebih1000.length)} titik memiliki pemanfaat di atas 1.000 orang: ${lebih1000.map((p) => `${p.nama} (${fmt(totalPosko(p))} orang)`).join("; ")}.`);
  if (urut.length > 5) n.push(`5 posko dengan pemanfaat terendah: ${urut.slice(-5).reverse().map((p) => `${p.nama} (${fmt(totalPosko(p))} orang)`).join("; ")}.`);
  return n;
}

// Cek kelengkapan sebelum membuat PDF (docs/03 "Sebelum membuat PDF")
export function cekKelengkapan(d: DataLaporan): { pesan: string; daftar: string[] }[] {
  if (d.jenis === "inventaris") {
    const cek = d.unit.flatMap((u) => u.baris.filter((b) => b.perlu_cek).map(() => u.nama));
    const belum = d.unit.flatMap((u) => u.baris.filter((b) => b.stok > 0 && b.baik + b.rr + b.rb < b.stok).map(() => u.nama));
    return [
      { pesan: "baris inventaris masih bertanda perlu cek", daftar: [...new Set(cek)] },
      { pesan: "baris inventaris dengan kondisi belum terdata lengkap", daftar: [...new Set(belum)] },
    ].filter((x) => x.daftar.length).map((x) => ({ ...x, pesan: `${fmt(x.daftar.length)} unit kerja punya ${x.pesan}` }));
  }
  const ps = d.posko;
  const daftar = (f: (p: PoskoLaporan) => boolean) => ps.filter(f).map((p) => p.nama);
  return [
    { pesan: "posko tanpa foto dokumentasi", daftar: daftar((p) => !p.foto.length) },
    { pesan: "posko tanpa periode", daftar: daftar((p) => !p.periode) },
    { pesan: "posko tanpa koordinat", daftar: daftar((p) => p.lat === null) },
    { pesan: "posko tanpa data pemanfaat (log harian kosong dan tidak ada rekap PDF)", daftar: daftar((p) => !p.ada_log && totalPosko(p) === 0) },
    { pesan: "posko bertanda perlu cek", daftar: daftar((p) => p.flags.length > 0) },
  ].filter((x) => x.daftar.length).map((x) => ({ ...x, pesan: `${fmt(x.daftar.length)} ${x.pesan}` }));
}

export function judulLaporan(d: DataLaporan) {
  const balai = d.cakupan.nama ? ` - ${d.cakupan.nama}` : "";
  return d.jenis === "kegiatan"
    ? `Laporan Akhir ${d.kegiatan.nama.replace(/ Idul Fitri/, "")}${balai}`
    : `Laporan Inventaris Peralatan dan Kendaraan${balai}`;
}
