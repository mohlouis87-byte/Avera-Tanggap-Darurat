// Tipe & perhitungan inventaris yang dipakai server dan klien (tanpa akses database).

export type Kategori = { id: string; label: string; urutan: number };
export type Jenis = { id: number; nama: string; kategori_id: string; satuan: string; ikon: string | null; urutan: number };
export type UnitKerja = { id: string; nama: string; tipe: "pusat" | "bpbpk"; provinsi: string[] };
export type Depo = {
  id: string; unit_id: string; nama: string; alamat: string | null; pic: string | null;
  lat: number | null; lng: number | null; sumber_koordinat: string | null;
  aktif: boolean; dihapus_pada: string | null;
};
// Untuk Publik, kolom kondisi/lokasi bernilai null (hanya stok yang boleh dilihat).
export type BarisInventaris = {
  depo_id: string; jenis_id: number; stok: number;
  di_depo: number | null; dipinjam: number | null;
  baik: number | null; rusak_ringan: number | null; rusak_berat: number | null;
  keterangan: string | null; flags: string[];
};

export const WARNA_KATEGORI: Record<string, string> = {
  kendaraan: "var(--pill-kendaraan)",
  sanitasi: "var(--pill-sanitasi)",
  air: "var(--pill-air)",
  hunian: "var(--pill-hunian)",
};

export type PerJenis = {
  jenis: Jenis;
  stok: number; diDepo: number; dipinjam: number;
  baik: number; rr: number; rb: number; belum: number;
  siapPakai: number;
  keterangan: string[]; flags: string[]; baris: BarisInventaris[];
};

// Jumlahkan baris inventaris per jenis untuk sekumpulan depo. Jenis tanpa baris tetap muncul (stok 0).
export function perJenis(jenis: Jenis[], baris: BarisInventaris[], depoIds: Set<string>, depoAktif?: Set<string>): PerJenis[] {
  return jenis.map((j) => {
    const rs = baris.filter((r) => r.jenis_id === j.id && depoIds.has(r.depo_id));
    const a: PerJenis = {
      jenis: j, stok: 0, diDepo: 0, dipinjam: 0, baik: 0, rr: 0, rb: 0, belum: 0, siapPakai: 0,
      keterangan: [], flags: [], baris: rs,
    };
    for (const r of rs) {
      a.stok += r.stok;
      a.diDepo += r.di_depo ?? 0;
      a.dipinjam += r.dipinjam ?? 0;
      a.baik += r.baik ?? 0;
      a.rr += r.rusak_ringan ?? 0;
      a.rb += r.rusak_berat ?? 0;
      // Siap pakai = baik dan sedang ada di depo (hanya depo aktif)
      if (!depoAktif || depoAktif.has(r.depo_id)) a.siapPakai += Math.max(0, Math.min(r.baik ?? 0, r.di_depo ?? 0));
      if (r.keterangan) a.keterangan.push(r.keterangan);
      a.flags.push(...r.flags);
    }
    a.belum = Math.max(0, a.stok - a.baik - a.rr - a.rb);
    return a;
  });
}

export type Ringkasan = {
  stok: number; diDepo: number; dipinjam: number; baik: number; rr: number; rb: number; belum: number;
  siapPakai: number; barisPerluCek: number;
};

export function ringkas(rows: PerJenis[]): Ringkasan {
  const r: Ringkasan = { stok: 0, diDepo: 0, dipinjam: 0, baik: 0, rr: 0, rb: 0, belum: 0, siapPakai: 0, barisPerluCek: 0 };
  for (const x of rows) {
    r.stok += x.stok; r.diDepo += x.diDepo; r.dipinjam += x.dipinjam;
    r.baik += x.baik; r.rr += x.rr; r.rb += x.rb; r.belum += x.belum; r.siapPakai += x.siapPakai;
    r.barisPerluCek += x.baris.filter((b) => b.flags.length > 0).length;
  }
  return r;
}

// Alasan "perlu cek" dalam bahasa ringkas (flags impor PDF & aturan simpan).
export function flagSingkat(t: string): string {
  let m: RegExpMatchArray | null;
  if (t.startsWith("Aturan: ")) return t.slice(8);
  if (/^Kondisi belum lengkap/.test(t)) return "Kondisi belum diisi lengkap (baik + RR + RB belum sama dengan stok)";
  if (/^Lokasi tidak cocok/.test(t)) return "Jumlah di depo + dipinjam belum sama dengan stok";
  if ((m = t.match(/^Stok di halaman detail \((\d+)\) beda dengan rekap \((\d+)\)/)))
    return `Stok di halaman detail PDF (${m[1]} unit) beda dengan rekap (${m[2]} unit), kondisi belum diisi`;
  if (/^Baris tidak ada di halaman detail/.test(t)) return "Tidak ada di halaman detail PDF, kondisi belum diisi";
  if (/identik/.test(t)) return "Halaman detail PDF identik antara Jawa Barat & Jakarta Metropolitan";
  return t;
}

export function alasanUnik(flags: string[]) {
  return [...new Set(flags.map(flagSingkat))];
}

export function namaUnit(u: Pick<UnitKerja, "nama" | "tipe">) {
  return u.tipe === "pusat" ? "Depo Pusat Bekasi" : u.nama;
}

export function namaDepoPendek(nama: string) {
  return nama.replace(/^Depo BPBPK /, "Depo ");
}
