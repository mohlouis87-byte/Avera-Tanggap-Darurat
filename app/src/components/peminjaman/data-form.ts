import type { DataFormPinjam } from "./form-peminjaman";
import type { DataInventaris } from "@/lib/data/depo";
import { namaUnit } from "@/lib/inventaris";
import { rinciAktif, type Peminjaman } from "@/lib/peminjaman";

export const COOKIE_PINJAM = "avera_tampilan_pinjam";

// Data untuk form catat/rinci satu unit kerja
export function bentukDataForm(
  data: DataInventaris, unitId: string, pinjam: Peminjaman[],
  personil: { id: string; nama: string; peran: string | null }[], kegiatan: { id: string; nama: string }[],
): DataFormPinjam {
  const depo = data.depo.filter((d) => d.unit_id === unitId && !d.dihapus_pada);
  const ids = new Set(depo.map((d) => d.id));
  const u = data.unitKerja.find((x) => x.id === unitId)!;
  return {
    unitId, unitNama: namaUnit(u), depo, jenis: data.jenis,
    baris: data.baris.filter((b) => ids.has(b.depo_id)),
    rinciAktif: Object.fromEntries(rinciAktif(pinjam.filter((p) => p.unit_id === unitId))),
    personil, kegiatan,
  };
}

