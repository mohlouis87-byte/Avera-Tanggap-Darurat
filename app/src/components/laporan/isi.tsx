import {
  BriefNotes, DokumentasiPosko, DukunganProvinsi, InventarisUnit, Logo, PetaLokasi, RekapHarian, RekapInventarisNasional, RekapTitik, Tren, isMudik,
} from "./bagian";
import { LABEL } from "@/lib/label";
import { judulLaporan, rentangTgl, type DataLaporan } from "@/lib/laporan";

const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

// Urutan bagian mengikuti PDF sumber (docs/03)
export function IsiLaporan({ d, urlFoto }: { d: DataLaporan; urlFoto: Record<string, string> }) {
  if (d.jenis === "inventaris") {
    return (
      <>
        <RekapInventarisNasional d={d} />
        <InventarisUnit d={d} />
        <Penutup />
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
      <DokumentasiPosko d={d} urlFoto={urlFoto} />
      <Penutup mudik={isMudik(d)} />
    </>
  );
}

function Status({ d, final, terang }: { d: DataLaporan; final?: { nama: string | null; pada: string }; terang?: boolean }) {
  return (
    <span className={`absolute top-[40px] left-[48px] text-[11px] ${terang ? "text-white/60" : "text-[#7a7a7a]"}`}>
      {final ? `FINAL · dikunci ${WAKTU.format(new Date(final.pada))}${final.nama ? ` oleh ${final.nama}` : ""}` : `DRAF · data per ${WAKTU.format(new Date(d.dibuat))}`}
      {" · dicetak "}{WAKTU.format(new Date())}
    </span>
  );
}

// Sampul: kegiatan = biru tua dengan foto posko (PDF sumber hal. 22); inventaris = abu muda dengan pita bawah (hal. 1)
export function Sampul({ d, final, urlFoto = {} }: { d: DataLaporan; final?: { nama: string | null; pada: string }; urlFoto?: Record<string, string> }) {
  if (d.jenis === "inventaris") {
    return (
      <section className="hal hal-sampul-inv">
        <span className="absolute top-[34px] right-[48px]"><Logo /></span>
        <span className="absolute top-[150px] right-0 grid gap-3" aria-hidden="true">
          {[220, 130, 170].map((h, i) => <i key={i} className="block w-[16px] bg-[#1f2d5c]" style={{ height: h, opacity: 1 - i * 0.15 }} />)}
        </span>
        <div className="absolute top-[175px] left-[48px] grid max-w-[1150px] gap-4">
          <i className="block h-[4px] w-[180px] bg-[#1f2d5c]" aria-hidden="true" />
          <h1 className="m-0 text-[64px] font-extrabold leading-[1.08] text-[#0e1d35]">{judulLaporan(d)}</h1>
          <span className="text-[34px] font-bold text-[#0e1d35]">{LABEL.instansi}</span>
          <span className="text-[18px] text-[#404040]">{d.cakupan.nama ? `Cakupan: ${d.cakupan.nama}` : "Cakupan: Depo Pusat dan 34 BPBPK"}</span>
        </div>
        <div className="absolute right-0 bottom-[46px] left-0 flex h-[30px] items-center" aria-hidden="true">
          <i className="block h-full w-[46px] bg-[#f5a623]" />
          <span className="flex h-full flex-1 items-center bg-[linear-gradient(90deg,#13235a_0%,#2c4a8a_55%,#c7d6ee_100%)] pl-6 text-[13px] font-bold uppercase tracking-[0.45em] text-[#f5b800]">{LABEL.instansi}</span>
        </div>
        <Status d={d} final={final} />
      </section>
    );
  }
  const foto = d.posko.map((p) => p.foto[0]).filter((f) => f && urlFoto[f]).slice(0, 2);
  const mudik = isMudik(d);
  return (
    <section className="hal hal-gelap hal-sampul-keg">
      <span className="pil-logo absolute top-[34px] right-0"><Logo mudik={mudik} /></span>
      {/* eslint-disable-next-line @next/next/no-img-element -- tautan bertanda tangan sementara dari Storage */}
      {foto[0] ? <img src={urlFoto[foto[0]]} alt="Dokumentasi posko" className="absolute top-[110px] left-[70px] h-[360px] w-[360px] rounded-br-[200px] object-cover" />
        : <i className="absolute top-[110px] left-[70px] h-[360px] w-[360px] rounded-br-[200px] bg-[#2c4380]" aria-hidden="true" />}
      <i className="absolute top-[520px] left-[150px] block h-[8px] w-[230px] bg-[#e97132]" aria-hidden="true" />
      <div className="absolute top-[170px] right-[70px] left-[480px] grid justify-items-center gap-3 text-center text-white">
        <h1 className="m-0 text-[46px] font-extrabold uppercase leading-[1.15]">Laporan Akhir Dukungan {d.kegiatan.nama}</h1>
        {d.cakupan.nama && <span className="text-[26px] font-bold">{d.cakupan.nama}</span>}
        <span className="text-[26px] underline underline-offset-4">{LABEL.instansi}</span>
        <b className="mt-3 text-[28px] font-bold">{rentangTgl(d.kegiatan.mulai, d.kegiatan.selesai)}</b>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- tautan bertanda tangan sementara dari Storage */}
      {foto[1] ? <img src={urlFoto[foto[1]]} alt="Dokumentasi posko" className="absolute right-[70px] bottom-[90px] left-[480px] h-[250px] w-[calc(100%-550px)] rounded-tl-[130px] object-cover" />
        : <i className="absolute right-[70px] bottom-[90px] left-[480px] h-[250px] rounded-tl-[130px] bg-[#2c4380]" aria-hidden="true" />}
      {mudik && <span className="ornamen" aria-hidden="true" />}
      <Status d={d} final={final} terang />
    </section>
  );
}

// Penutup (PDF sumber hal. 21)
export function Penutup({ mudik }: { mudik?: boolean }) {
  return (
    <section className="hal hal-penutup grid place-content-center justify-items-center">
      <h2 className="m-0 text-[88px] font-extrabold tracking-wide text-white">TERIMA KASIH</h2>
      <span className="pil-logo absolute bottom-[170px] left-1/2 -translate-x-1/2 rounded-full"><Logo mudik={mudik} /></span>
    </section>
  );
}
