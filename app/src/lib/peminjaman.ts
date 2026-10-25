// Tipe & aturan tampilan peminjaman (dipakai server dan klien).

export type ItemPinjam = {
  depo_id: string; jenis_id: number; jumlah: number;
  kembali_rusak_ringan?: number; kembali_rusak_berat?: number;
};

export type Peminjaman = {
  id: string; unit_id: string; peminjam: string; pic: string | null; no_hp_pic: string | null;
  kegiatan_id: string | null; kegiatan_lain: string | null; rujukan_kejadian: string | null;
  lokasi: string | null; tgl_pinjam: string | null; rencana_kembali: string | null; tgl_kembali: string | null;
  no_surat: string | null; dokumen_path: string | null; kondisi_pinjam: string | null; kondisi_kembali: string | null;
  catatan: string | null; keterangan_asli: string | null; sumber: string | null;
  status: "perlu_dilengkapi" | "aktif" | "kembali";
  items: ItemPinjam[];
  personil: { personil: { id: string; nama: string; peran: string | null; no_hp: string | null } | null }[];
  kegiatan: { nama: string } | null;
};

export type StatusTampil = "perlu_dilengkapi" | "aktif" | "telat" | "kembali";

export const STATUS_LABEL: Record<StatusTampil, [string, string]> = {
  perlu_dilengkapi: ["Perlu dilengkapi", "pil-n"],
  aktif: ["Sedang dipinjam", "pil-y"],
  telat: ["Lewat jatuh tempo", "pil-r"],
  kembali: ["Sudah kembali", "pil-g"],
};

export function hariIniWIB() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

// "Lewat jatuh tempo" dihitung, tidak disimpan (docs/02)
export function statusTampil(p: Pick<Peminjaman, "status" | "rencana_kembali">, hariIni = hariIniWIB()): StatusTampil {
  if (p.status === "aktif" && p.rencana_kembali && p.rencana_kembali < hariIni) return "telat";
  return p.status;
}

export const unitPinjam = (p: { items: ItemPinjam[] }) => p.items.reduce((a, i) => a + i.jumlah, 0);

export const namaKegiatan = (p: Pick<Peminjaman, "kegiatan" | "kegiatan_lain">) =>
  p.kegiatan?.nama ?? p.kegiatan_lain ?? "–";

// Unit yang sudah dirinci (peminjaman aktif) per depo × jenis
export function rinciAktif(pinjam: Pick<Peminjaman, "status" | "items" | "id">[], kecuali?: string) {
  const m = new Map<string, number>();
  for (const p of pinjam) {
    if (p.status !== "aktif" || p.id === kecuali) continue;
    for (const i of p.items) m.set(`${i.depo_id}|${i.jenis_id}`, (m.get(`${i.depo_id}|${i.jenis_id}`) ?? 0) + i.jumlah);
  }
  return m;
}

const TGL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
export const tglPendek = (iso: string | null) => (iso ? TGL.format(new Date(`${iso}T00:00:00+07:00`)) : "–");
