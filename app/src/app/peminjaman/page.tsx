import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { HalamanMenu } from "@/components/halaman";
import { DaftarPeminjaman } from "@/components/peminjaman/daftar-peminjaman";
import { FormPeminjaman } from "@/components/peminjaman/form-peminjaman";
import { bentukDataForm, COOKIE_PINJAM } from "@/components/peminjaman/data-form";
import { PilihTampilan, type Tampilan } from "@/components/pilih-tampilan";
import { muatInventaris, muatKegiatan, muatPeminjamanLengkap, muatPersonil } from "@/lib/data/depo";
import { angka } from "@/lib/format";
import { namaUnit } from "@/lib/inventaris";
import { statusTampil, unitPinjam, type StatusTampil } from "@/lib/peminjaman";
import type { Sesi } from "@/lib/sesi";

export const metadata: Metadata = { title: "Peminjaman" };

type Param = { st?: string; u?: string; k?: string; buka?: string };
const FILTER_STATUS: [string, string][] = [
  ["dipinjam", "Sedang dipinjam"],
  ["telat", "Lewat jatuh tempo"],
  ["perlu_dilengkapi", "Perlu dilengkapi"],
  ["kembali", "Sudah kembali"],
  ["semua", "Semua"],
];
const URUT: Record<StatusTampil, number> = { telat: 0, aktif: 1, perlu_dilengkapi: 2, kembali: 3 };

export default function Halaman(props: PageProps<"/peminjaman">) {
  return (
    <HalamanMenu id="peminjaman">
      {(sesi) => <Rekap sesi={sesi} searchParams={props.searchParams} />}
    </HalamanMenu>
  );
}

async function Rekap({ sesi, searchParams }: { sesi: Sesi; searchParams: PageProps<"/peminjaman">["searchParams"] }) {
  const sp = (await searchParams) as Param;
  const operator = sesi.peran === "operator";
  const [data, semuaPinjam, kegiatan, kue] = await Promise.all([
    muatInventaris(sesi), muatPeminjamanLengkap(), muatKegiatan(), cookies(),
  ]);
  const tampilan: Tampilan = kue.get(COOKIE_PINJAM)?.value === "tabel" ? "tabel" : "kartu";

  const unitPilih = operator ? sesi.unit?.id : data.unitKerja.some((u) => u.id === sp.u) ? sp.u : undefined;
  const status = FILTER_STATUS.some(([k]) => k === sp.st) ? sp.st! : "dipinjam";
  const keg = sp.k && (sp.k === "lain" || kegiatan.some((x) => x.id === sp.k)) ? sp.k : undefined;

  const cakupan = semuaPinjam.filter((p) => !unitPilih || p.unit_id === unitPilih);
  const hitung = (s: StatusTampil) => cakupan.filter((p) => statusTampil(p) === s).length;
  const daftar = cakupan
    .filter((p) => {
      const s = statusTampil(p);
      if (status === "dipinjam" && s !== "aktif" && s !== "telat") return false;
      if (status !== "dipinjam" && status !== "semua" && s !== status) return false;
      if (keg === "lain" && p.kegiatan_id) return false;
      if (keg && keg !== "lain" && p.kegiatan_id !== keg) return false;
      return true;
    })
    .sort((a, b) => URUT[statusTampil(a)] - URUT[statusTampil(b)] || (b.tgl_pinjam ?? "").localeCompare(a.tgl_pinjam ?? ""));

  // Total unit dipinjam menurut inventaris (termasuk angka PDF yang belum dirinci)
  const depoCakupan = new Set(data.depo.filter((d) => !d.dihapus_pada && (!unitPilih || d.unit_id === unitPilih)).map((d) => d.id));
  const totalDipinjam = data.baris.filter((b) => depoCakupan.has(b.depo_id)).reduce((a, b) => a + (b.dipinjam ?? 0), 0);
  const unitRinci = cakupan.filter((p) => p.status === "aktif").reduce((a, p) => a + unitPinjam(p), 0);

  const bolehUbahUnit = (u: string) => sesi.peran === "admin" || (operator && sesi.unit?.id === u);
  const satuUnit = unitPilih && bolehUbahUnit(unitPilih);
  const [personil] = await Promise.all([satuUnit ? muatPersonil(unitPilih!) : Promise.resolve([])]);
  const form = satuUnit ? bentukDataForm(data, unitPilih!, semuaPinjam, personil, kegiatan) : undefined;

  const url = (ubah: Partial<Param>) => {
    const v = { st: status, u: unitPilih, k: keg, buka: sp.buka, ...ubah };
    const q = new URLSearchParams();
    if (v.st && v.st !== "dipinjam") q.set("st", v.st);
    if (v.u && !operator) q.set("u", v.u);
    if (v.k) q.set("k", v.k);
    if (v.buka) q.set("buka", v.buka);
    const s = q.toString();
    return `/peminjaman${s ? `?${s}` : ""}`;
  };

  const namaUnitMap = Object.fromEntries(data.unitKerja.map((u) => [u.id, namaUnit(u)]));
  return (
    <div className="grid gap-3">
      <section className="panel flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow">{unitPilih ? namaUnitMap[unitPilih] : "Nasional"}</span>
          <h1 className="m-0 mt-0.5 text-[22px] font-semibold leading-tight text-navy">Peminjaman (pinjam-pakai)</h1>
          <p className="m-0 text-xs text-muted">Siapa meminjam, untuk kegiatan apa, unit dari depo mana, dan siapa personil yang ikut.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Angka n={hitung("aktif") + hitung("telat")} label="peminjaman berjalan" />
          <Angka n={hitung("telat")} label="lewat jatuh tempo" warn={hitung("telat") > 0} />
          <Angka n={hitung("kembali")} label="sudah kembali" />
          <Angka n={hitung("perlu_dilengkapi")} label="draf perlu dilengkapi" />
          <Angka n={totalDipinjam} label="unit dipinjam" />
        </div>
      </section>

      <section className="panel grid gap-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="eyebrow">Daftar peminjaman</span>
            <h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">{angka(daftar.length)} peminjaman</h2>
            <span className="text-xs text-muted">
              {angka(unitRinci)} unit tercatat rinci di peminjaman berjalan
              {totalDipinjam > unitRinci && ` · ${angka(totalDipinjam - unitRinci)} unit lagi masih berupa angka dari PDF (lihat tab "Perlu dilengkapi")`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PilihTampilan nama={COOKIE_PINJAM} nilai={tampilan} />
            {form && <FormPeminjaman data={form} mode="baru" label="+ Catat peminjaman" />}
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <nav className="seg max-w-full overflow-x-auto [&>*]:whitespace-nowrap" aria-label="Status">
            {FILTER_STATUS.map(([k, l]) => (
              <Link key={k} href={url({ st: k, buka: undefined })} scroll={false} className={status === k ? "on" : ""}>{l}</Link>
            ))}
          </nav>
          <form method="get" className="flex flex-wrap items-end gap-2">
            {status !== "dipinjam" && <input type="hidden" name="st" value={status} />}
            {!operator && (
              <label className="fg">
                <span className="sr-only">Unit kerja</span>
                <select name="u" defaultValue={unitPilih ?? ""}>
                  <option value="">Semua unit kerja</option>
                  {data.unitKerja.map((u) => <option key={u.id} value={u.id}>{namaUnitMap[u.id]}</option>)}
                </select>
              </label>
            )}
            <label className="fg">
              <span className="sr-only">Kegiatan</span>
              <select name="k" defaultValue={keg ?? ""}>
                <option value="">Semua kegiatan</option>
                {kegiatan.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
                <option value="lain">Bencana / lainnya</option>
              </select>
            </label>
            <button type="submit" className="btn">Terapkan</button>
          </form>
        </div>

        {!form && !operator && sesi.peran === "admin" && (
          <p className="m-0 text-xs text-muted">Pilih satu unit kerja untuk mencatat peminjaman baru atau melengkapi draf dari PDF.</p>
        )}

        <DaftarPeminjaman
          pinjam={daftar}
          k={{
            tampilan,
            namaJenis: Object.fromEntries(data.jenis.map((j) => [j.id, j.nama])),
            namaDepo: Object.fromEntries(data.depo.map((d) => [d.id, d.nama])),
            namaUnit: unitPilih ? undefined : namaUnitMap,
            bolehUbah: bolehUbahUnit,
            dataForm: (u) => (u === unitPilih ? form : undefined),
            bukaId: sp.buka,
            hrefBuka: (id) => url({ buka: id ?? undefined }),
          }}
        />
      </section>
    </div>
  );
}

function Angka({ n, label, warn }: { n: number; label: string; warn?: boolean }) {
  return (
    <div className="grid min-w-[96px] gap-0.5 rounded-[10px] border border-line bg-card px-3 py-2">
      <b className={`text-[22px] font-bold leading-none tnum ${warn ? "text-[#b33030]" : "text-navy"}`}>{angka(n)}</b>
      <span className="text-[11.5px] text-muted">{label}</span>
    </div>
  );
}
