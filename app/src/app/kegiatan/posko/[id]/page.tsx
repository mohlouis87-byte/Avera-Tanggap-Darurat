import type { Metadata } from "next";
import Link from "next/link";
import { HalamanMenu } from "@/components/halaman";
import { IkonSarpras } from "@/components/ikon-sarpras";
import { FormPosko } from "@/components/kegiatan/form-posko";
import { FormLog, HapusLog, UnggahFoto } from "@/components/kegiatan/isian-posko";
import { PetaTitik } from "@/components/peta-titik";
import { muatInventaris } from "@/lib/data/depo";
import { muatPoskoDetail, tautanFoto } from "@/lib/data/kegiatan";
import { angka, tanggal } from "@/lib/format";
import { namaUnit } from "@/lib/inventaris";
import { LABEL_SUMBER_KOORDINAT } from "@/lib/koordinat";
import type { Sesi } from "@/lib/sesi";

export const metadata: Metadata = { title: "Posko" };

const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export default function Halaman(props: PageProps<"/kegiatan/posko/[id]">) {
  return (
    <HalamanMenu id="kegiatan">
      {(sesi) => <DetailPosko sesi={sesi} params={props.params} />}
    </HalamanMenu>
  );
}

async function DetailPosko({ sesi, params }: { sesi: Sesi; params: PageProps<"/kegiatan/posko/[id]">["params"] }) {
  const { id } = await params;
  if (sesi.peran === "publik") {
    return <div className="kosong">Detail posko (log harian & dokumentasi) hanya untuk pengguna dengan akun. Pilih akun di kanan atas.</div>;
  }
  const [p, data] = await Promise.all([muatPoskoDetail(id), muatInventaris(sesi)]);
  if (!p) return <div className="kosong">Posko tidak ditemukan atau tidak bisa dibuka dengan akun ini.</div>;

  const bolehUbah = sesi.peran === "admin" || (sesi.peran === "operator" && sesi.unit?.id === p.unit_id);
  const unit = data.unitKerja.find((u) => u.id === p.unit_id);
  const jenis = new Map(data.jenis.map((j) => [j.id, j]));
  const logUrut = [...p.log].sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  const pria = p.pria_awal + p.log.reduce((a, l) => a + l.pria, 0);
  const wanita = p.wanita_awal + p.log.reduce((a, l) => a + l.wanita, 0);
  const maks = Math.max(1, pria, wanita);
  const foto = [...p.foto].sort((a, b) => (a.urutan ?? 0) - (b.urutan ?? 0));
  const url = await tautanFoto(foto.flatMap((f) => [f.path, f.path_thumb].filter(Boolean) as string[]));
  const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  const minTgl = p.periode_mulai ?? p.kegiatan.mulai, maxTgl = p.periode_selesai ?? p.kegiatan.selesai;
  const tglAwal = hariIni < minTgl ? minTgl : hariIni > maxTgl ? maxTgl : hariIni;
  const armadaRec = Object.fromEntries(p.armada.map((a) => [String(a.jenis_id), a.jumlah]));
  const isian = {
    id: p.id, kegiatan_id: p.kegiatan_id, unit_id: p.unit_id, nama: p.nama, provinsi: p.provinsi ?? "", alamat: p.alamat ?? "",
    lat: p.lat, lng: p.lng, sumber_koordinat: p.sumber_koordinat, jumlah_personil: p.jumlah_personil,
    periode_mulai: p.periode_mulai ?? "", periode_selesai: p.periode_selesai ?? "", armada: armadaRec,
  };

  return (
    <div className="grid gap-3">
      <Link href={`/kegiatan?k=${p.kegiatan.id}`} className="btn btn-link justify-self-start px-0">← {p.kegiatan.nama}</Link>
      <section className="panel flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-0.5">
          <span className="eyebrow">{p.provinsi} · {unit ? namaUnit(unit) : p.unit_id}</span>
          <h1 className="m-0 text-[22px] font-semibold leading-tight text-navy">{p.nama}</h1>
          <span className="text-xs text-muted">
            Periode {p.periode_mulai ? `${tanggal(p.periode_mulai)} – ${tanggal(p.periode_selesai)}` : p.periode_teks ?? "belum diisi"}
            {p.sumber && ` · ${p.sumber}`}
          </span>
        </div>
        {bolehUbah && (
          <FormPosko
            kegiatanId={p.kegiatan_id} unit={p.unit_id} label="Ubah posko"
            jenis={data.jenis.map((j) => ({ id: j.id, nama: j.nama, ikon: j.ikon }))}
            provinsiUnit={Object.fromEntries(data.unitKerja.map((u) => [u.id, u.provinsi]))}
            awal={{ ...isian, provinsi: p.provinsi, alamat: p.alamat, periode_mulai: p.periode_mulai, periode_selesai: p.periode_selesai }}
          />
        )}
      </section>

      {p.flags.map((f) => <p key={f} className="catatan catatan-warn m-0">Perlu dicek: {f}</p>)}

      <div className="grid items-start gap-3 min-[1101px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="panel grid gap-3">
          <div className="grid grid-cols-2 gap-2 min-[521px]:grid-cols-4">
            {[[pria + wanita, "pemanfaat (orang)"], [pria, "pria (orang)"], [wanita, "wanita (orang)"], [p.jumlah_personil ?? 0, "personel (orang)"]].map(([n, l]) => (
              <div key={l as string} className="grid gap-0.5 rounded-[10px] border border-line px-3 py-2">
                <b className="text-[22px] font-bold leading-none text-navy tnum">{angka(n as number)}</b>
                <span className="text-[11px] text-muted">{l}</span>
              </div>
            ))}
          </div>
          {/* Pria vs wanita: batang tegak berdampingan (CLAUDE.md aturan 6) */}
          <figure className="m-0 grid gap-1" role="img" aria-label={`Pemanfaat: pria ${pria} orang, wanita ${wanita} orang`}>
            <figcaption className="text-[11.5px] text-muted">Jumlah pemanfaat (orang)</figcaption>
            <div className="flex h-40 items-end justify-center gap-10 border-b border-line px-6">
              {([["Pria", pria, "#2f6fe4"], ["Wanita", wanita, "#e0578f"]] as const).map(([l, v, w]) => (
                <div key={l} className="grid h-full w-20 grid-rows-[auto_1fr] justify-items-center gap-1">
                  <b className="text-[13px] tnum">{angka(v)}</b>
                  <div className="flex w-full items-end"><i className="block w-full rounded-t-md" style={{ height: `${Math.max(2, (v / maks) * 100)}%`, background: w }} /></div>
                </div>
              ))}
            </div>
            <div className="flex justify-center gap-10 px-6 text-[12px] text-muted">{["Pria", "Wanita"].map((l) => <span key={l} className="w-20 text-center">{l}</span>)}</div>
          </figure>
          <dl className="m-0 grid gap-1 text-[12.5px]">
            <Baris label="Alamat">{p.alamat ?? "–"}</Baris>
            <Baris label="Koordinat">
              {p.lat !== null && p.lng !== null ? <span className="tnum">{p.lat.toFixed(6)}, {p.lng.toFixed(6)}</span> : "belum diisi"}
              {p.sumber_koordinat && <span className="text-muted"> · {LABEL_SUMBER_KOORDINAT[p.sumber_koordinat] ?? p.sumber_koordinat}</span>}
            </Baris>
            <Baris label="Armada">
              {p.armada.length ? (
                <span className="flex flex-wrap gap-1.5">
                  {p.armada.map((a) => (
                    <span key={a.jenis_id} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#e3e8ef] bg-[#f4f6f9] pr-2.5 pl-1.5 text-[11.5px]">
                      <IkonSarpras ikon={jenis.get(a.jenis_id)?.ikon ?? null} ukuran="xs" />{jenis.get(a.jenis_id)?.nama} <b className="text-navy tnum">{a.jumlah} unit</b>
                    </span>
                  ))}
                </span>
              ) : "–"}
            </Baris>
          </dl>
        </section>
        {p.lat !== null && p.lng !== null ? (
          <section className="panel">
            <PetaTitik tinggi={300} judulSkala="Lokasi posko" titik={[{ id: p.id, nama: p.nama, sub: p.provinsi ?? undefined, lat: p.lat, lng: p.lng, nilai: pria + wanita, satuan: "orang pemanfaat", warna: "#c8452f", jari: 9, ikutSkala: false }]} />
          </section>
        ) : <div className="kosong">Koordinat posko belum diisi.</div>}
      </div>

      <section className="panel grid gap-3">
        <div><span className="eyebrow">Log pemanfaat</span><h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">Jumlah orang yang memakai unit di posko ini</h2></div>
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead><tr><th>Tanggal</th><th className="angka">Pria (orang)</th><th className="angka">Wanita (orang)</th><th className="angka">Total (orang)</th>{bolehUbah && <th />}</tr></thead>
            <tbody>
              {(p.pria_awal > 0 || p.wanita_awal > 0) && (
                <tr><td>Rekap dari PDF{p.periode_teks && ` (${p.periode_teks})`}</td><td className="angka">{angka(p.pria_awal)}</td><td className="angka">{angka(p.wanita_awal)}</td><td className="angka">{angka(p.pria_awal + p.wanita_awal)}</td>{bolehUbah && <td />}</tr>
              )}
              {logUrut.map((l) => (
                <tr key={l.id}><td>{tanggal(l.tanggal)}</td><td className="angka">{angka(l.pria)}</td><td className="angka">{angka(l.wanita)}</td><td className="angka">{angka(l.pria + l.wanita)}</td>{bolehUbah && <td><HapusLog id={l.id} /></td>}</tr>
              ))}
              {!logUrut.length && !(p.pria_awal || p.wanita_awal) && (
                <tr><td colSpan={bolehUbah ? 5 : 4} className="text-muted">Belum ada log pemanfaat.</td></tr>
              )}
            </tbody>
            <tfoot><tr><td>Total</td><td className="angka">{angka(pria)}</td><td className="angka">{angka(wanita)}</td><td className="angka">{angka(pria + wanita)}</td>{bolehUbah && <td />}</tr></tfoot>
          </table>
        </div>
        {(p.pria_awal > 0 || p.wanita_awal > 0) && <p className="m-0 text-xs text-muted">PDF hanya memuat total per posko. Angka per hari terisi dari input operator.</p>}
        {bolehUbah && <FormLog poskoId={p.id} minTgl={minTgl} maxTgl={maxTgl} tglAwal={tglAwal} />}
      </section>

      <section className="panel grid gap-3">
        <div><span className="eyebrow">Dokumentasi</span><h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">{angka(foto.length)} foto</h2></div>
        {foto.length ? (
          <div className="grid grid-cols-2 gap-2.5 min-[621px]:grid-cols-3 min-[1101px]:grid-cols-4">
            {foto.map((f) => {
              const kecil = url.get(f.path_thumb ?? "") ?? url.get(f.path);
              const besar = url.get(f.path);
              return (
                <figure key={f.id} className="m-0 grid gap-1">
                  <a href={besar} target="_blank" rel="noopener" className="block overflow-hidden rounded-[10px] border border-line bg-[#eef1f5]">
                    {/* eslint-disable-next-line @next/next/no-img-element -- tautan bertanda tangan sementara dari Storage */}
                    {kecil ? <img src={kecil} alt={f.keterangan ?? `Dokumentasi ${p.nama}`} loading="lazy" className="aspect-[4/3] w-full object-cover" /> : <span className="grid aspect-[4/3] place-items-center text-xs text-muted">tidak bisa dimuat</span>}
                  </a>
                  <figcaption className="text-[11px] leading-tight text-muted">
                    {f.halaman_pdf ? `Dokumentasi PDF hal. ${f.halaman_pdf}` : f.keterangan}
                    {f.diambil_pada && <> · {WAKTU.format(new Date(f.diambil_pada))}</>}
                    {f.lat !== null && f.lng !== null && <> · 📍 {f.lat.toFixed(4)}, {f.lng.toFixed(4)}</>}
                  </figcaption>
                </figure>
              );
            })}
          </div>
        ) : <div className="kosong">Belum ada foto dokumentasi.</div>}
        {bolehUbah && <UnggahFoto poskoId={p.id} unitId={p.unit_id} poskoTanpaKoordinat={p.lat === null} isianPosko={isian} />}
      </section>
    </div>
  );
}

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-2 border-b border-dashed border-line py-1">
      <dt className="text-muted">{label}</dt><dd className="m-0">{children}</dd>
    </div>
  );
}
