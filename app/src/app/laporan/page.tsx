import type { Metadata } from "next";
import Link from "next/link";
import { HalamanMenu, JudulHalaman } from "@/components/halaman";
import { IsiLaporan } from "@/components/laporan/isi";
import { TombolFinal, TombolUnduhPdf } from "@/components/laporan/tombol";
import { muatKegiatanBeranda } from "@/lib/data/beranda";
import { muatInventaris } from "@/lib/data/depo";
import { cakupanLaporan, cariLaporanFinal, susunLaporanInventaris, susunLaporanKegiatan, tautanFotoLaporan } from "@/lib/data/laporan";
import { namaUnit } from "@/lib/inventaris";
import { cekKelengkapan, judulLaporan } from "@/lib/laporan";
import type { Sesi } from "@/lib/sesi";

export const metadata: Metadata = { title: "Laporan" };

type Param = { j?: string; k?: string; u?: string };
const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export default function Halaman(props: PageProps<"/laporan">) {
  return (
    <HalamanMenu id="laporan">
      {(sesi) => <Laporan sesi={sesi} searchParams={props.searchParams} />}
    </HalamanMenu>
  );
}

async function Laporan({ sesi, searchParams }: { sesi: Sesi; searchParams: PageProps<"/laporan">["searchParams"] }) {
  const sp = (await searchParams) as Param;
  const jenis = sp.j === "inventaris" ? "inventaris" : "kegiatan";
  const [semuaKeg, inv] = await Promise.all([muatKegiatanBeranda(), muatInventaris(sesi)]);
  const kegiatan = semuaKeg.find((k) => k.id === sp.k)
    ?? semuaKeg.filter((k) => k.status === "Selesai").sort((a, b) => b.selesai.localeCompare(a.selesai))[0] ?? semuaKeg[0];
  const unitId = cakupanLaporan(sesi, inv.unitKerja.some((u) => u.id === sp.u) ? sp.u : undefined);
  const kegId = jenis === "kegiatan" ? kegiatan?.id ?? null : null;

  const final = await cariLaporanFinal(jenis, kegId, unitId);
  const d = final?.snapshot
    ?? (jenis === "kegiatan" ? (kegiatan ? await susunLaporanKegiatan(sesi, kegiatan.id, unitId) : null) : await susunLaporanInventaris(sesi, unitId));
  const urlFoto = d ? await tautanFotoLaporan(d) : {};
  const kurang = d && !final ? cekKelengkapan(d) : [];
  const bisaFinal = !final && (sesi.peran === "admin" || (sesi.peran === "operator" && Boolean(unitId)));
  const q = new URLSearchParams({ j: jenis, ...(kegId ? { k: kegId } : {}), ...(unitId && sesi.peran !== "operator" ? { u: unitId } : {}) });
  const qSemua = new URLSearchParams({ j: "semua", ...(unitId && sesi.peran !== "operator" ? { u: unitId } : {}) }).toString();

  return (
    <>
      <JudulHalaman id="laporan" sub={sesi.peran === "operator" ? `Laporan balai: ${sesi.unit?.nama}` : "Admin & Pimpinan: laporan nasional atau per unit kerja"} />
      <div className="grid gap-3">
        <form method="get" className="panel flex flex-wrap items-end gap-2.5">
          <label className="fg">Jenis laporan
            <select name="j" defaultValue={jenis}>
              <option value="kegiatan">Laporan akhir kegiatan</option>
              <option value="inventaris">Laporan inventaris peralatan & kendaraan</option>
            </select>
          </label>
          {jenis === "kegiatan" && (
            <label className="fg">Kegiatan
              <select name="k" defaultValue={kegiatan?.id}>{semuaKeg.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>
            </label>
          )}
          {sesi.peran !== "operator" && (
            <label className="fg">Cakupan
              <select name="u" defaultValue={unitId ?? ""}>
                <option value="">Nasional (semua unit kerja)</option>
                {inv.unitKerja.map((u) => <option key={u.id} value={u.id}>{namaUnit(u)}</option>)}
              </select>
            </label>
          )}
          <button type="submit" className="btn">Tampilkan</button>
          {/* Export gabungan: inventaris + semua kegiatan dalam satu PDF (seperti PDF sumber hal. 1 s.d. akhir), langsung terunduh */}
          <span className="ml-auto inline-flex flex-wrap items-center justify-end gap-2">
            <TombolUnduhPdf label="Export semua ke PDF ⬇" query={qSemua} />
            {/* PowerPoint yang bisa diedit (lib/laporan-ppt.ts) */}
            <TombolUnduhPdf label="Export semua ke PPT ⬇" query={qSemua} alamat="/laporan/unduh-ppt" berkas="PPT" />
          </span>
        </form>

        {d && (
          <section className="panel flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className={`pil ${final ? "pil-g" : "pil-y"}`}>{final ? "FINAL" : "DRAF"}</span>
              <h2 className="m-0 mt-1 text-[18px] font-semibold text-navy">{judulLaporan(d)}</h2>
              <span className="text-xs text-muted">
                {final
                  ? `Dikunci ${WAKTU.format(new Date(final.difinalkan_pada))}${final.difinalkan_nama ? ` oleh ${final.difinalkan_nama}` : ""}. Data di laporan ini tidak berubah walaupun data asal diubah.`
                  : `Dibuat otomatis dari data saat ini (${WAKTU.format(new Date(d.dibuat))}). Nama berkas PDF: ${judulLaporan(d)}.pdf`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/laporan/cetak?${q}`} target="_blank" className="btn btn-pri">Buka halaman cetak (PDF) ↗</Link>
              {bisaFinal && <TombolFinal jenis={jenis} kegiatanId={kegId} unitId={unitId} />}
            </div>
          </section>
        )}

        {kurang.length > 0 && (
          <section className="catatan catatan-warn grid gap-1">
            <b>Cek kelengkapan sebelum membuat PDF</b>
            {kurang.map((k) => (
              <details key={k.pesan}>
                <summary className="cursor-pointer">{k.pesan}</summary>
                <p className="m-0 mt-1 pl-4 text-[11.5px]">{k.daftar.slice(0, 40).join(" · ")}{k.daftar.length > 40 ? " · …" : ""}</p>
              </details>
            ))}
          </section>
        )}

        {d ? <IsiLaporan d={d} urlFoto={urlFoto} /> : <div className="kosong">Belum ada kegiatan.</div>}
      </div>
    </>
  );
}
