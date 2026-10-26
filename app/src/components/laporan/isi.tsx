import { existsSync } from "node:fs";
import path from "node:path";
import { Fragment } from "react";
import {
  BriefNotes, DokumentasiPosko, DukunganProvinsi, InventarisUnit, PetaLokasi, RekapHarian, RekapInventarisNasional, RekapSarpras, RekapTitik, Tren,
} from "./bagian";
import { LABEL } from "@/lib/label";
import { judulLaporan, judulLengkap, statistik, tglPanjang, type DataLaporan, type DataLaporanLengkap } from "@/lib/laporan";

const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

// Urutan bagian mengikuti PDF sumber (docs/03)
export function IsiLaporan({ d, urlFoto }: { d: DataLaporan; urlFoto: Record<string, string> }) {
  if (d.jenis === "inventaris") {
    return (
      <>
        <RekapInventarisNasional d={d} />
        {d.unit.map((u) => <InventarisUnit key={u.unit_id} d={d} u={u} />)}
      </>
    );
  }
  const nasional = !d.cakupan.unit_id;
  return (
    <>
      <BriefNotes d={d} />
      {nasional && <RekapHarian d={d} />}
      {nasional && <Tren d={d} />}
      <PetaLokasi d={d} />
      <DukunganProvinsi d={d} />
      <RekapTitik d={d} />
      <RekapSarpras d={d} />
      <DokumentasiPosko d={d} urlFoto={urlFoto} />
    </>
  );
}

// Logo PU dipakai bila berkas resmi sudah ditaruh di app/public/logo-pu.png (tidak dibuat/ditiru di sini)
const adaLogo = () => existsSync(path.join(process.cwd(), "public", "logo-pu.png"));

// Export gabungan: sampul utama, inventaris, lalu tiap kegiatan diawali sampulnya sendiri (seperti PDF sumber hal. 1 s.d. akhir)
export function IsiLengkap({ d, urlFoto }: { d: DataLaporanLengkap; urlFoto: Record<string, string> }) {
  return (
    <>
      <IsiLaporan d={d.inventaris} urlFoto={urlFoto} />
      {d.kegiatan.map((k) => (
        <Fragment key={k.kegiatan.id}>
          <Sampul d={k} pembatas />
          <IsiLaporan d={k} urlFoto={urlFoto} />
        </Fragment>
      ))}
    </>
  );
}

export function SampulLengkap({ d }: { d: DataLaporanLengkap }) {
  return (
    <section className="hal hal-sampul relative grid min-h-[70vh] content-between overflow-hidden rounded-xl bg-navy p-10 text-white print:min-h-[7.9in]">
      <KepalaSampul />
      <div className="grid gap-3">
        <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[#ffd28a]">{LABEL.produkResmi}</span>
        <h1 className="m-0 max-w-[24ch] text-[44px] font-bold leading-[1.1]">{judulLengkap(d)}</h1>
        <ul className="m-0 grid gap-1 pl-5 text-[16px] opacity-90">
          <li>Inventaris peralatan & kendaraan · {d.inventaris.unit.length.toLocaleString("id-ID")} unit kerja</li>
          {d.kegiatan.map((k) => <li key={k.kegiatan.id}>{k.kegiatan.nama} · {tglPanjang(k.kegiatan.mulai)} – {tglPanjang(k.kegiatan.selesai)}</li>)}
        </ul>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 text-[12px] opacity-85">
        <span>{d.cakupan.nama ? `Cakupan: ${d.cakupan.nama}` : "Cakupan: nasional (Depo Pusat + 34 BPBPK)"}</span>
        <span>Data per {WAKTU.format(new Date(d.dibuat))} · dicetak {WAKTU.format(new Date())}</span>
      </div>
      <span className="absolute -right-16 -bottom-16 size-72 rounded-full bg-orange/15" aria-hidden="true" />
    </section>
  );
}

function KepalaSampul() {
  return (
    <div className="flex items-center gap-4">
      {adaLogo()
        // eslint-disable-next-line @next/next/no-img-element -- berkas statis lokal
        ? <img src="/logo-pu.png" alt="Logo Kementerian Pekerjaan Umum" className="h-16 w-auto" />
        : <span className="grid size-14 place-items-center rounded-xl bg-orange text-[11px] font-bold text-navy">PU</span>}
      <div className="leading-tight">
        <b className="block text-[15px] tracking-wide">KEMENTERIAN PEKERJAAN UMUM</b>
        <span className="text-[13px] opacity-85">{LABEL.instansi}</span>
      </div>
    </div>
  );
}

export function Sampul({ d, final, pembatas }: { d: DataLaporan; final?: { nama: string | null; pada: string }; pembatas?: boolean }) {
  const st = d.jenis === "kegiatan" ? statistik(d) : null;
  return (
    <section className={`hal hal-sampul ${pembatas ? "hal-pembatas" : ""} relative grid min-h-[70vh] content-between overflow-hidden rounded-xl bg-navy p-10 text-white print:min-h-[7.9in]`}>
      <div className="flex items-center gap-4">
        {adaLogo()
          // eslint-disable-next-line @next/next/no-img-element -- berkas statis lokal
          ? <img src="/logo-pu.png" alt="Logo Kementerian Pekerjaan Umum" className="h-16 w-auto" />
          : <span className="grid size-14 place-items-center rounded-xl bg-orange text-[11px] font-bold text-navy">PU</span>}
        <div className="leading-tight">
          <b className="block text-[15px] tracking-wide">KEMENTERIAN PEKERJAAN UMUM</b>
          <span className="text-[13px] opacity-85">{LABEL.instansi}</span>
        </div>
      </div>
      <div className="grid gap-3">
        <span className="text-[13px] font-semibold uppercase tracking-[0.2em] text-[#ffd28a]">{LABEL.produkResmi}</span>
        <h1 className="m-0 max-w-[22ch] text-[44px] font-bold leading-[1.1]">{judulLaporan(d)}</h1>
        {d.jenis === "kegiatan" && (
          <span className="text-[16px] opacity-90">
            {tglPanjang(d.kegiatan.mulai)} – {tglPanjang(d.kegiatan.selesai)}
            {st && st.posko > 0 && ` · ${st.posko.toLocaleString("id-ID")} posko di ${st.provinsi.length.toLocaleString("id-ID")} provinsi`}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3 text-[12px] opacity-85">
        <span>{d.cakupan.nama ? `Cakupan: ${d.cakupan.nama}` : "Cakupan: nasional (Depo Pusat + 34 BPBPK)"}</span>
        <span>
          {final ? `FINAL · dikunci ${WAKTU.format(new Date(final.pada))}${final.nama ? ` oleh ${final.nama}` : ""}` : `DRAF · data per ${WAKTU.format(new Date(d.dibuat))}`}
          {" · dicetak "}{WAKTU.format(new Date())}
        </span>
      </div>
      <span className="absolute -right-16 -bottom-16 size-72 rounded-full bg-orange/15" aria-hidden="true" />
    </section>
  );
}
