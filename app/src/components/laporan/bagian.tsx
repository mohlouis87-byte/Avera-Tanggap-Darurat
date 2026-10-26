import { labelH, susunDeret } from "@/components/deret-harian";
import { IkonSarpras } from "@/components/ikon-sarpras";
import { PetaTitik } from "@/components/peta-titik";
import { GrafikBatang, GrafikGarisHarian, GrafikPriaWanita, GrafikTumpukTahun } from "./grafik-laporan";
import { TabelUnduh, type Sel } from "./tombol";
import { angka } from "@/lib/format";
import {
  WARNA_GRAFIK as WARNA, catatanTren, poinBrief, statistik, tglPanjang, totalPosko, unitPosko,
  type DataLaporan, type DataLaporanInventaris, type DataLaporanKegiatan, type PoskoLaporan,
} from "@/lib/laporan";

// Tata letak halaman mengikuti PDF sumber (data/sumber/…Tanggap_Darurat.pdf): satu <section class="hal"> = satu halaman 16:9.
// Logo diambil dari PDF sumber (app/public/laporan/). Warna: lihat .hal-pdf di globals.css.

export const isMudik = (d: DataLaporan) => d.jenis === "kegiatan" && d.kegiatan.jenis === "Mudik Lebaran";
const judulKeg = (d: DataLaporanKegiatan) => d.kegiatan.nama.toUpperCase();
const namaBerkas = (d: { cakupan: { nama: string | null } }, bagian: string) => `${bagian}${d.cakupan.nama ? ` - ${d.cakupan.nama}` : ""}`;
const nomor = (judul: string, i: number, n: number) => (n > 1 ? `${judul} [${i + 1}]` : judul);

export function Logo({ mudik }: { mudik?: boolean }) {
  return (
    <span className="flex flex-none items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- berkas statis lokal */}
      {mudik && <img src="/laporan/logo-mudik.png" alt="Logo Mudik Nyaman Bersama" className="h-[62px] w-auto" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- berkas statis lokal */}
      <img src="/laporan/logo-kemenpu.png" alt="Logo Kementerian Pekerjaan Umum" className="h-[38px] w-auto" />
    </span>
  );
}

// Satu halaman laporan: judul kapital tebal + garis biru, logo di kanan atas, nomor halaman di kanan bawah.
// Tombol Salin/Unduh Excel (aksi) tampil di atas halaman, hanya di layar.
export function Halaman({ judul, mudik, aksi, children, kelas = "" }: { judul: string; mudik?: boolean; aksi?: React.ReactNode; children: React.ReactNode; kelas?: string }) {
  return (
    <>
      {aksi && <div className="aksi-laporan flex justify-end">{aksi}</div>}
      <section className={`hal hal-pdf ${kelas}`}>
        <div className="flex items-start justify-between gap-6">
          <div className="grid gap-3 pt-5">
            <h2 className="judul-pdf">{judul}</h2>
            <i className="garis-pdf" aria-hidden="true" />
          </div>
          <Logo mudik={mudik} />
        </div>
        <div className="min-h-0">{children}</div>
        <span className="nomor-hal" aria-hidden="true" />
      </section>
    </>
  );
}

// Teks bertanda **…** ditebalkan (warna biru tua seperti PDF sumber)
function Tebal({ teks }: { teks: string }) {
  return <>{teks.split(/\*\*(.+?)\*\*/g).map((s, i) => (i % 2 ? <b key={i} className="font-bold text-[#203369]">{s}</b> : s))}</>;
}

// Bagi daftar ke halaman-halaman berdasarkan perkiraan tinggi tiap butir
function bagiHalaman<T>(xs: T[], tinggi: (x: T) => number, anggaran: number) {
  const hal: T[][] = [];
  let kini: T[] = [], isi = 0;
  for (const x of xs) {
    const t = tinggi(x);
    if (kini.length && isi + t > anggaran) { hal.push(kini); kini = []; isi = 0; }
    kini.push(x); isi += t;
  }
  if (kini.length) hal.push(kini);
  return hal;
}

// ===== Laporan akhir kegiatan =====

export function BriefNotes({ d }: { d: DataLaporanKegiatan }) {
  const poin = poinBrief(d);
  const st = statistik(d);
  const pdf = d.kegiatan.ringkasan_pdf;
  const mudik = isMudik(d);
  if (!poin.length) return <Halaman judul="Brief Notes" mudik={mudik}><div className="kosong">Belum ada data posko untuk kegiatan ini.</div></Halaman>;
  const halaman = bagiHalaman(poin, (p) => Math.ceil(p.teks.length / 150) + (p.daftar?.length ?? 0) + 0.6, 28);
  // nomor poin pertama tiap halaman (penomoran berlanjut ke halaman berikutnya)
  const awalan = halaman.map((_, i) => 1 + halaman.slice(0, i).reduce((a, ps) => a + ps.length, 0));
  return (
    <>
      {!d.cakupan.unit_id && pdf?.brief_unit && pdf.brief_unit !== st.unit && (
        <p className="aksi-laporan catatan catatan-warn m-0">
          Dihitung dari data posko: {angka(st.unit)} unit & {angka(st.personil)} orang personil. Ringkasan PDF menyebut {angka(pdf.brief_unit)} unit & {angka(pdf.brief_personil ?? 0)} orang personil. Selisih ini berasal dari halaman dokumentasi vs tabel rekap di PDF dan perlu dicek PPK.
        </p>
      )}
      {halaman.map((ps, i) => {
        return (
          <Halaman key={i} judul={nomor("Brief Notes", i, halaman.length)} mudik={mudik}>
            <ol start={awalan[i]} className="brief-pdf">
              {ps.map((p) => (
                <li key={p.teks}>
                  <Tebal teks={p.teks} />
                  {p.daftar && (
                    <ol type="a" className="brief-sub">
                      {p.daftar.map((x) => <li key={x.label}><span>{x.label}</span><span className="tnum">: {x.nilai}</span></li>)}
                    </ol>
                  )}
                </li>
              ))}
            </ol>
          </Halaman>
        );
      })}
    </>
  );
}

export function RekapHarian({ d }: { d: DataLaporanKegiatan }) {
  if (!d.harian.length) return null;
  const deret = susunDeret(d.harian, d.kegiatan.harian_mulai, d.kegiatan.selesai, d.kegiatan.hari_h);
  const puncak = deret.reduce((a, x) => (x.jumlah > a.jumlah ? x : a), deret[0]);
  const hariH = d.kegiatan.jenis === "Mudik Lebaran" ? "Idul Fitri" : "Hari-H";
  const data = deret.map((x) => ({
    tgl: tglPanjang(x.tgl), jumlah: x.jumlah,
    sorot: d.kegiatan.hari_h && x.h === 0 ? hariH : x.tgl === puncak.tgl && d.kegiatan.hari_h ? labelH(x.h) : undefined,
  }));
  const total = deret.reduce((a, x) => a + x.jumlah, 0);
  return (
    <Halaman judul={`Rekapitulasi Jumlah Pemanfaat ${judulKeg(d)}`} mudik={isMudik(d)}
      aksi={<TabelUnduh kolom={["Tanggal", "Hari", "Pemanfaat (orang)"]} baris={deret.map((x) => [x.tgl, labelH(x.h), x.jumlah])} namaBerkas={namaBerkas(d, "Pemanfaat harian")} />}>
      <div className="grid gap-2">
        <GrafikGarisHarian data={data} tinggi={470} />
        <div className="grid justify-items-center leading-tight text-[#156082]">
          <span className="text-[22px] font-bold">Total Pemanfaat:</span>
          <b className="text-[40px] font-extrabold">{angka(total)} orang</b>
          <span className="text-[17px]">Periode {tglPanjang(deret[0].tgl)} – {tglPanjang(deret[deret.length - 1].tgl)}</span>
        </div>
      </div>
    </Halaman>
  );
}

// Tren (khusus Mudik): [1] tahunan, [2] posko yang sama dari tahun ke tahun, [3] 5 posko terendah & tertinggi
export function Tren({ d }: { d: DataLaporanKegiatan }) {
  const mudik = isMudik(d);
  const t = d.tren;
  const titik = d.trenTitik ?? [];
  const tahunTitik = [...new Set(titik.map((x) => x.tahun))].sort();
  const dataTitik = [...new Set(titik.map((x) => x.nama))].map((nama) => ({
    nama, ...Object.fromEntries(tahunTitik.map((th) => [String(th), titik.find((x) => x.nama === nama && x.tahun === th)?.pemanfaat ?? 0])),
  })) as Record<string, string | number>[];
  const urut = d.posko.filter((p) => totalPosko(p) > 0).sort((a, b) => totalPosko(a) - totalPosko(b));
  const ujung = urut.length >= 10;
  const n = (t.length ? 1 : 0) + (dataTitik.length ? 1 : 0) + (ujung ? 1 : 0);
  if (!n) return null;
  const judul = t.length ? `Tren Jumlah Pemanfaat Dukungan ${d.kegiatan.jenis} Tahun ${t[0].tahun}–${t[t.length - 1].tahun}` : "Posko dengan Jumlah Pemanfaat Terendah dan Tertinggi";
  let i = 0;
  const kolom = ["Keterangan", ...t.map((x) => String(x.tahun))];
  const baris: [string, (x: (typeof t)[number]) => string][] = [
    ["Jumlah Lokasi Dukungan", (x) => `${angka(x.lokasi)} titik`],
    ["Jumlah Provinsi Lokasi Dukungan", (x) => `${angka(x.provinsi)} provinsi`],
    ["Durasi Dukungan", (x) => x.durasi],
    ["Jumlah Pemanfaat", (x) => `${angka(x.pemanfaat)} orang`],
    ["Jumlah Dukungan Sarana", (x) => `${angka(x.unit)} unit`],
    ["Jumlah Personil", (x) => `${angka(x.personil)} orang`],
  ];
  const tahunAkhir = tahunTitik[tahunTitik.length - 1];
  const naik = dataTitik.filter((r) => tahunTitik.length > 1 && Number(r[String(tahunAkhir)]) > Number(r[String(tahunTitik[tahunTitik.length - 2])])).length;
  const item = (p: PoskoLaporan) => ({ nama: `${p.nama}, ${p.provinsi}`, nilai: totalPosko(p) });

  return (
    <>
      {t.length > 0 && (
        <Halaman judul={nomor(judul, i++, n)} mudik={mudik}
          aksi={<TabelUnduh kolom={kolom} baris={baris.map(([l, f]) => [l, ...t.map(f)] as Sel[])} namaBerkas={namaBerkas(d, "Tren")} />}>
          <div className="grid gap-4">
            <div className="grid grid-cols-[0.82fr_1fr] items-start gap-5">
              <GrafikBatang judul={`Jumlah Pemanfaat Tahun ${t[0].tahun}–${t[t.length - 1].tahun}`} data={t.map((x) => ({ nama: String(x.tahun), nilai: x.pemanfaat }))} warna={WARNA.biru} satuan="orang" tinggi={330} lebarLabel={140} />
              <table className="tabel-pdf">
                <thead>
                  <tr><th rowSpan={2} className="w-12">No.</th><th rowSpan={2}>Keterangan</th><th colSpan={t.length}>Tahun</th></tr>
                  <tr>{t.map((x) => <th key={x.tahun}>{x.tahun}</th>)}</tr>
                </thead>
                <tbody>{baris.map(([l, f], k) => (
                  <tr key={l}><td className="angka">{k + 1}</td><td>{l}</td>{t.map((x) => <td key={x.tahun} className="angka">{f(x)}</td>)}</tr>
                ))}</tbody>
              </table>
            </div>
            <ul className="poin-pdf">{catatanTren(d).map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
        </Halaman>
      )}

      {dataTitik.length > 0 && (
        <Halaman judul={nomor(judul.replace("Tren Jumlah Pemanfaat", "Tren Lokasi dan Pemanfaat"), i++, n)} mudik={mudik}
          aksi={<TabelUnduh kolom={["No", "Posko", ...tahunTitik.map((th) => `${th} (orang)`)]} baris={dataTitik.map((r, k) => [k + 1, String(r.nama), ...tahunTitik.map((th) => Number(r[String(th)]))])} namaBerkas={namaBerkas(d, "Tren per posko")} />}>
          <div className="grid gap-3">
            <div className="grid grid-cols-[1fr_1fr] items-start gap-5">
              <table className="tabel-pdf tabel-pdf-rapat">
                <thead>
                  <tr><th rowSpan={2} className="w-10">No.</th><th rowSpan={2}>Posko</th><th colSpan={tahunTitik.length}>Jumlah Pemanfaat (orang)</th></tr>
                  <tr>{tahunTitik.map((th) => <th key={th}>{th}</th>)}</tr>
                </thead>
                <tbody>{dataTitik.map((r, k) => (
                  <tr key={String(r.nama)}><td className="angka">{k + 1}</td><td>{r.nama}</td>{tahunTitik.map((th) => <td key={th} className="angka">{angka(Number(r[String(th)]))}</td>)}</tr>
                ))}</tbody>
              </table>
              <GrafikTumpukTahun judul={`Jumlah Pemanfaat di ${angka(dataTitik.length)} Posko pada Tahun ${tahunTitik[0]}–${tahunAkhir}`} data={dataTitik} tahun={tahunTitik} tinggi={420} />
            </div>
            <ul className="poin-pdf">
              <li>Dari tahun {tahunTitik[0]} sampai dengan {tahunAkhir} sebanyak {angka(dataTitik.length)} titik lokasi merupakan lokasi dukungan yang sama{tahunTitik.length > 1 ? ` dan ${angka(naik)} titik lokasi mengalami kenaikan jumlah pemanfaat dari tahun ${tahunTitik[tahunTitik.length - 2]}` : ""}.</li>
              <li>Tren jumlah pemanfaat setiap tahunnya perlu dijadikan evaluasi dalam penempatan titik lokasi dukungan pada tahun berikutnya.</li>
            </ul>
          </div>
        </Halaman>
      )}

      {ujung && (
        <Halaman judul={nomor(judul.replace("Tren Jumlah Pemanfaat", "Tren Lokasi dan Pemanfaat"), i++, n)} mudik={mudik}>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-5">
              <GrafikBatang judul="5 Posko dengan Jumlah Pemanfaat Terendah" data={urut.slice(0, 5).map(item).map((x) => ({ nama: x.nama, nilai: x.nilai }))} warna={WARNA.oranye} satuan="orang" legenda="Jumlah Pemanfaat (orang)" tinggi={285} lebarLabel={112} />
              <GrafikBatang judul="5 Posko dengan Jumlah Pemanfaat Tertinggi" data={urut.slice(-5).map(item).map((x) => ({ nama: x.nama, nilai: x.nilai }))} warna={WARNA.hijau} satuan="orang" legenda="Jumlah Pemanfaat (orang)" tinggi={285} lebarLabel={112} />
            </div>
            <ul className="poin-pdf">
              {([["5 Posko dengan jumlah pemanfaat terendah", urut.slice(0, 5)], ["5 Posko dengan jumlah pemanfaat tertinggi", urut.slice(-5)]] as const).map(([l, ps]) => (
                <li key={l}>
                  <b className="text-[#203369]">{l}</b> antara lain sebagai berikut:
                  <ol type="a" className="brief-sub">{ps.map((p) => <li key={p.id}><span>Provinsi {p.provinsi} di {p.nama}</span><span className="tnum">: {angka(totalPosko(p))} orang</span></li>)}</ol>
                </li>
              ))}
            </ul>
          </div>
        </Halaman>
      )}
    </>
  );
}

// Urutan provinsi mengikuti urutan posko (barat ke timur seperti PDF sumber), bukan abjad
const urutanProvinsi = (d: DataLaporanKegiatan) => [...new Set(d.posko.map((p) => p.provinsi))];

export function PetaLokasi({ d }: { d: DataLaporanKegiatan }) {
  const jenis = new Map(d.jenisSarpras.map((j) => [String(j.id), j]));
  // Ikon titik = jenis armada terbanyak di posko itu (di PDF sumber: ikon mobil toilet)
  const ikonPosko = (p: PoskoLaporan) => jenis.get(Object.entries(p.armada).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "")?.ikon ?? null;
  const titik = d.posko.filter((p) => p.lat !== null && p.lng !== null).map((p) => ({
    id: p.id, nama: p.nama, sub: p.provinsi, lat: p.lat!, lng: p.lng!, nilai: totalPosko(p), satuan: "orang pemanfaat",
    warna: "#c8452f", jari: 5, ikutSkala: false, ikon: ikonPosko(p),
  }));
  if (!titik.length) return null;
  const prov = urutanProvinsi(d).map((pv) => ({ pv, n: d.posko.filter((p) => p.provinsi === pv).length }));
  return (
    <Halaman judul={`Titik Lokasi Dukungan ${judulKeg(d)}`} mudik={isMudik(d)}>
      <div className="grid grid-cols-[minmax(0,1fr)_430px] items-start gap-4">
        <PetaTitik titik={titik} tinggi={610} judulSkala={`${angka(titik.length)} posko berkoordinat`} catatan={<span>Arahkan kursor ke titik untuk nama posko dan jumlah pemanfaat (orang).</span>} />
        <div className="grid gap-3">
          <div className="grid grid-cols-2 gap-1.5">
            {prov.map(({ pv, n }) => (
              <span key={pv} className="rounded-[4px] border border-[#595959] bg-white px-2 py-[3px] text-center text-[11.5px] leading-tight">
                {angka(n)} Titik di Provinsi {pv}
              </span>
            ))}
          </div>
          <div className="bg-[#518a05] px-4 py-3 text-center text-[22px] leading-snug text-white">
            <b className="text-[34px] font-bold">{angka(d.posko.length)}</b> titik lokasi dukungan di <b className="text-[34px] font-bold">{angka(prov.length)}</b> Provinsi
          </div>
        </div>
      </div>
    </Halaman>
  );
}

const IkonPin = () => (
  <svg width="14" height="18" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 0a10 10 0 0 0-10 10c0 7.5 10 20 10 20s10-12.5 10-20A10 10 0 0 0 12 0z" fill="#c62828" /><circle cx="12" cy="10" r="4" fill="#fff" /></svg>
);
const IkonOrang = () => (
  <svg width="20" height="16" viewBox="0 0 30 24" aria-hidden="true" fill="#5b7fa8"><circle cx="15" cy="6" r="4.5" /><circle cx="6" cy="8" r="3.5" /><circle cx="24" cy="8" r="3.5" /><path d="M7 22c0-5 3.6-8.5 8-8.5s8 3.5 8 8.5zM0 21c0-3.8 2.4-6.6 6-6.6 1.4 0 2.6.4 3.6 1.1A10 10 0 0 0 6.5 21zm30 0c0-3.8-2.4-6.6-6-6.6-1.4 0-2.6.4-3.6 1.1A10 10 0 0 1 23.5 21z" /></svg>
);

// Kartu per provinsi: jumlah lokasi, personil, dan armada (PDF sumber "Dukungan Sarpras … [1]/[2]")
export function DukunganProvinsi({ d }: { d: DataLaporanKegiatan }) {
  const prov = urutanProvinsi(d);
  if (!prov.length) return null;
  const jenisDipakai = d.jenisSarpras.filter((j) => d.posko.some((p) => p.armada[j.id]));
  const data = prov.map((pv, i) => {
    const ps = d.posko.filter((p) => p.provinsi === pv);
    return { no: i + 1, pv, lokasi: ps.length, personil: ps.reduce((a, p) => a + p.personil, 0), armada: jenisDipakai.map((j) => ({ j, n: ps.reduce((a, p) => a + (p.armada[j.id] ?? 0), 0) })).filter((x) => x.n > 0) };
  });
  const kolom = ["No", "Provinsi", "Lokasi (titik)", "Personil (orang)", ...jenisDipakai.map((j) => `${j.nama} (unit)`), "Total (unit)"];
  const barisXls: Sel[][] = data.map((x) => [x.no, x.pv, x.lokasi, x.personil, ...jenisDipakai.map((j) => x.armada.find((a) => a.j.id === j.id)?.n ?? null), x.armada.reduce((a, b) => a + b.n, 0)]);
  const halaman = bagiHalaman(data, () => 1, 20);
  return (
    <>
      {halaman.map((xs, i) => (
        <Halaman key={i} judul={nomor(`Dukungan Sarpras ${judulKeg(d)}`, i, halaman.length)} mudik={isMudik(d)}
          aksi={i === 0 ? <TabelUnduh kolom={kolom} baris={barisXls} namaBerkas={namaBerkas(d, "Dukungan per provinsi")} /> : undefined}>
          <div className="grid grid-cols-4 items-start gap-3">
            {xs.map((x) => (
              <div key={x.pv} className="grid grid-cols-[34px_minmax(0,1fr)] border border-[#262626] bg-white">
                <b className="grid place-items-center bg-[#518a05] text-[19px] text-white">{x.no}</b>
                <div className="grid">
                  <div className="border-b border-[#262626] px-2 py-1 text-center text-[14px] font-bold uppercase">{x.pv}</div>
                  <div className="grid gap-1.5 px-2 py-1.5">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px]">
                      <span className="inline-flex items-center gap-1"><IkonPin />{angka(x.lokasi)} Lokasi</span>
                      <span className="inline-flex items-center gap-1"><IkonOrang />{angka(x.personil)} orang</span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                      {x.armada.map(({ j, n }) => (
                        <span key={j.id} title={j.nama} className="grid justify-items-center gap-0.5 text-[12px] leading-none">
                          <IkonSarpras ikon={j.ikon} ukuran="lg" />{angka(n)} Unit
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {i === halaman.length - 1 && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#404040]">
              {jenisDipakai.map((j) => <span key={j.id} className="inline-flex items-center gap-1"><IkonSarpras ikon={j.ikon} ukuran="xs" />{j.nama}</span>)}
            </div>
          )}
        </Halaman>
      ))}
    </>
  );
}

export function RekapTitik({ d }: { d: DataLaporanKegiatan }) {
  if (!d.posko.length) return null;
  const jenisDipakai = d.jenisSarpras.filter((j) => d.posko.some((p) => p.armada[j.id]));
  const kolom = ["No", "Provinsi", "Titik Penempatan", ...jenisDipakai.map((j) => `${j.nama} (unit)`), "Jumlah Personil (orang)", "Pria (orang)", "Wanita (orang)", "Pemanfaat (orang)", "Keterangan"];
  const barisXls: Sel[][] = d.posko.map((p, i) => [i + 1, p.provinsi, p.nama, ...jenisDipakai.map((j) => p.armada[j.id] ?? null), p.personil, p.pria, p.wanita, totalPosko(p), p.unit_nama]);
  const baris = d.posko.map((p, i) => ({ p, no: i + 1 }));
  const garis = (s: string, lebar: number) => Math.ceil(s.length / lebar);
  const halaman = bagiHalaman(baris, ({ p }) => 10 + 19 * Math.max(1, garis(p.nama, 34), garis(p.provinsi, 16), garis(p.unit_nama, 24)), 600);
  return (
    <>
      {halaman.map((xs, i) => (
        <Halaman key={i} judul={nomor(`Rekapitulasi Titik Dukungan ${judulKeg(d)}`, i, halaman.length)} mudik={isMudik(d)}
          aksi={i === 0 ? <TabelUnduh kolom={kolom} baris={barisXls} namaBerkas={namaBerkas(d, "Rekap titik dukungan")} /> : undefined}>
          <table className="tabel-pdf">
            <thead>
              <tr>
                <th className="w-11">No.</th><th className="w-[150px]">Provinsi</th><th className="w-[300px]">Titik Penempatan</th>
                {jenisDipakai.map((j) => <th key={j.id}>{j.nama}<small>(unit)</small></th>)}
                <th className="w-[84px]">Jumlah Personil<small>(orang)</small></th><th className="w-[200px]">Keterangan</th>
              </tr>
            </thead>
            <tbody>{xs.map(({ p, no }) => (
              <tr key={p.id}>
                <td className="angka">{no}</td><td className="text-center">{p.provinsi}</td><td>{p.nama}</td>
                {jenisDipakai.map((j) => <td key={j.id} className="angka">{p.armada[j.id] ? angka(p.armada[j.id]) : ""}</td>)}
                <td className="angka">{angka(p.personil)}</td><td className="text-center">{p.unit_nama}</td>
              </tr>
            ))}</tbody>
            {i === halaman.length - 1 && (
              <tbody><tr className="total">
                <td /><td /><td>Total</td>
                {jenisDipakai.map((j) => <td key={j.id} className="angka">{angka(d.posko.reduce((a, p) => a + (p.armada[j.id] ?? 0), 0))}</td>)}
                <td className="angka">{angka(d.posko.reduce((a, p) => a + p.personil, 0))}</td><td className="text-center">{angka(d.posko.reduce((a, p) => a + unitPosko(p), 0))} unit</td>
              </tr></tbody>
            )}
          </table>
        </Halaman>
      ))}
    </>
  );
}

// Halaman pembatas biru + satu halaman per posko (docs/03 §B.8)
export function DokumentasiPosko({ d, urlFoto }: { d: DataLaporanKegiatan; urlFoto: Record<string, string> }) {
  if (!d.posko.length) return null;
  const jenis = new Map(d.jenisSarpras.map((j) => [String(j.id), j]));
  const mudik = isMudik(d);
  return (
    <>
      <section className="hal hal-gelap grid place-content-center justify-items-center gap-8 text-center">
        <span className="pil-logo"><Logo mudik={mudik} /></span>
        <h2 className="m-0 max-w-[30ch] text-[46px] font-extrabold uppercase leading-[1.2] text-white">Dokumentasi Posko Dukungan<br />{d.kegiatan.nama}</h2>
        <i className="block h-[7px] w-[220px] bg-[#e97132]" aria-hidden="true" />
        {mudik && <span className="ornamen" aria-hidden="true" />}
        <span className="nomor-hal" aria-hidden="true" />
      </section>
      {d.posko.map((p) => <HalamanPosko key={p.id} p={p} jenis={jenis} urlFoto={urlFoto} mudik={mudik} />)}
    </>
  );
}

function HalamanPosko({ p, jenis, urlFoto, mudik }: { p: PoskoLaporan; jenis: Map<string, DataLaporanKegiatan["jenisSarpras"][number]>; urlFoto: Record<string, string>; mudik: boolean }) {
  const foto = p.foto.slice(0, 4);
  const armada = Object.entries(p.armada);
  return (
    <Halaman judul={`Provinsi ${p.provinsi} – ${p.unit_nama}`} mudik={mudik}>
      <div className="grid grid-cols-[1.08fr_1fr] items-start gap-6">
        <div className="grid content-start gap-3">
          <span className="w-fit max-w-full rounded-lg bg-[#518a05] px-4 py-1.5 text-[19px] font-bold uppercase leading-tight text-white">{p.nama}</span>
          <div className="grid grid-cols-2 gap-2.5">
            {foto.length ? foto.map((f) => (
              // eslint-disable-next-line @next/next/no-img-element -- tautan bertanda tangan sementara dari Storage
              <img key={f} src={urlFoto[f]} alt={`Dokumentasi ${p.nama}`} className="aspect-[4/3] w-full object-cover" />
            )) : <div className="kosong col-span-2">Belum ada foto dokumentasi.</div>}
          </div>
        </div>
        <div className="grid content-start gap-2 text-[14.5px] leading-snug">
          <GrafikPriaWanita pria={p.pria} wanita={p.wanita} tinggi={235} />
          <p className="m-0 text-center text-[18px] font-extrabold italic uppercase">Jumlah Pemanfaat : {angka(totalPosko(p))} orang</p>
          {p.periode && <p className="m-0 text-center text-[15px] italic">(Periode : {p.periode})</p>}
          <b className="mt-2 text-[15px] uppercase">Dukungan Sarana Prasarana</b>
          <ul className="poin-pdf">
            <li><b>Alamat lokasi posko :</b> {p.alamat ?? "–"}</li>
            <li><b>Koordinat lokasi posko :</b> <span className="tnum">{p.lat !== null && p.lng !== null ? `${p.lat}, ${p.lng}` : "–"}</span></li>
            <li><b>Jumlah personel :</b> {angka(p.personil)} orang</li>
            <li>
              <b>Jenis dan jumlah armada yang digunakan :</b>
              {armada.length
                ? <ol type="a" className="m-0 list-[lower-alpha] pl-5">{armada.map(([j, n]) => <li key={j}>{angka(n)} unit {jenis.get(j)?.nama ?? j}</li>)}</ol>
                : " –"}
            </li>
          </ul>
        </div>
      </div>
    </Halaman>
  );
}

// ===== Laporan inventaris (PDF sumber hal. 1–20) =====

const tanpaBpbpk = (nama: string) => nama.replace(/^BPBPK\s+/, "");

export function RekapInventarisNasional({ d }: { d: DataLaporanInventaris }) {
  const kolom = ["No", "Balai PBPK", ...d.jenisSarpras.map((j) => `${j.nama} (unit)`)];
  const baris: Sel[][] = d.unit.map((u, i) => [i + 1, tanpaBpbpk(u.nama), ...d.jenisSarpras.map((j) => u.baris.find((b) => b.jenis_id === j.id)?.stok ?? 0)]);
  const total = d.jenisSarpras.map((_, k) => baris.reduce((a, r) => a + Number(r[k + 2] ?? 0), 0));
  return (
    <>
      <div className="aksi-laporan flex justify-end"><TabelUnduh kolom={kolom} baris={baris} namaBerkas={namaBerkas(d, "Rekap inventaris")} /></div>
      <section className="hal hal-pdf hal-inv">
        <div className="relative">
          <h2 className="judul-inv">Rekapitulasi Sarana dan Prasarana Tanggap Darurat<br />di Lingkungan Balai PBPK Provinsi</h2>
          <span className="absolute top-1 right-0"><Logo /></span>
        </div>
        <table className="tabel-rekap-inv">
          <thead><tr><th className="w-10">No</th><th className="w-[190px]">Balai PBPK</th>{d.jenisSarpras.map((j) => <th key={j.id}>{j.nama}</th>)}</tr></thead>
          <tbody>{baris.map((r) => (
            <tr key={String(r[0])}>{r.map((c, i) => <td key={i} className={i === 1 ? "" : "angka"}>{typeof c === "number" && i > 1 ? (c ? angka(c) : "-") : c}</td>)}</tr>
          ))}</tbody>
          {d.unit.length > 1 && <tbody><tr className="total"><td colSpan={2}>TOTAL</td>{total.map((t, k) => <td key={k} className="angka">{angka(t)}</td>)}</tr></tbody>}
        </table>
        <span className="text-[11px] text-[#404040]">Semua angka dalam satuan unit.</span>
        <span className="nomor-hal" aria-hidden="true" />
      </section>
    </>
  );
}

type UnitInv = DataLaporanInventaris["unit"][number];

// Depo Pusat sendiri satu halaman, unit kerja lain dua per halaman (seperti PDF sumber)
export function InventarisUnit({ d }: { d: DataLaporanInventaris }) {
  const pusat = d.unit.filter((u) => u.wilayah === "Tanggap Darurat Pusat");
  const lain = d.unit.filter((u) => u.wilayah !== "Tanggap Darurat Pusat");
  const halaman: UnitInv[][] = [...pusat.map((u) => [u]), ...Array.from({ length: Math.ceil(lain.length / 2) }, (_, i) => lain.slice(i * 2, i * 2 + 2))];
  const jenis = new Map(d.jenisSarpras.map((j) => [j.id, j]));
  const kolom = ["No", "Sarpras", "Stok (unit)", "Kantor (unit)", "Pinjam-Pakai (unit)", "Baik (unit)", "Rusak Ringan (unit)", "Rusak Berat (unit)", "Keterangan"];
  return (
    <>
      {halaman.map((us, i) => (
        <div key={us[0].unit_id} className="contents">
          <div className="aksi-laporan flex flex-wrap justify-end gap-3">
            {us.map((u) => (
              <span key={u.unit_id} className="inline-flex items-center gap-2 text-xs text-muted">{u.nama}
                <TabelUnduh kolom={kolom} baris={u.baris.map((b, k) => [k + 1, jenis.get(b.jenis_id)?.nama ?? b.jenis_id, b.stok, b.di_depo, b.dipinjam, b.baik, b.rr, b.rb, b.keterangan])} namaBerkas={`Inventaris ${u.nama}`} />
              </span>
            ))}
          </div>
          <section className="hal hal-pdf hal-inv">
            <div className="flex items-start justify-between gap-6">
              <span className="pil-eksisting">Sarana Prasarana Tanggap Darurat Eksisting<b>BPBPK [{i + 1}]</b></span>
              <span className="grid justify-items-end gap-1"><Logo /><i className="block h-px w-[260px] bg-[#203369]" aria-hidden="true" /></span>
            </div>
            <div className={`grid h-full min-h-0 items-stretch gap-4 ${us.length > 1 ? "grid-cols-2" : ""}`}>
              {us.map((u) => <TabelUnit key={u.unit_id} u={u} jenis={jenis} lebar={us.length === 1} />)}
            </div>
            <span className="text-[10.5px] text-[#404040]">Kolom Stok, Lokasi, dan Kondisi dalam satuan unit.</span>
            <span className="nomor-hal" aria-hidden="true" />
          </section>
        </div>
      ))}
    </>
  );
}

function TabelUnit({ u, jenis, lebar }: { u: UnitInv; jenis: Map<number, DataLaporanInventaris["jenisSarpras"][number]>; lebar: boolean }) {
  const n = (v: number) => (v ? angka(v) : "-");
  return (
    <table className={`tabel-inv ${lebar ? "tabel-inv-lebar" : ""}`}>
      <thead>
        <tr><th colSpan={9} className="judul-unit">{u.wilayah === "Tanggap Darurat Pusat" ? u.nama : tanpaBpbpk(u.nama)}</th></tr>
        <tr><th rowSpan={2} className="w-8">No</th><th rowSpan={2}>Sarpras</th><th rowSpan={2} className="w-11">Stok</th><th colSpan={2}>Lokasi Sarpras</th><th colSpan={3}>Kondisi Sarpras</th><th rowSpan={2} className={lebar ? "w-[38%]" : "w-[30%]"}>Keterangan</th></tr>
        <tr><th className="w-12">Kantor</th><th className="w-12">Pinjam-Pakai</th><th className="w-11">Baik</th><th className="w-12">Rusak Ringan</th><th className="w-12">Rusak Berat</th></tr>
      </thead>
      <tbody>{u.baris.map((b, k) => (
        <tr key={b.jenis_id}>
          <td className="angka">{k + 1}</td><td>{jenis.get(b.jenis_id)?.nama ?? b.jenis_id}</td>
          <td className="angka">{n(b.stok)}</td><td className="angka">{n(b.di_depo)}</td><td className="angka">{n(b.dipinjam)}</td>
          <td className="angka">{n(b.baik)}</td><td className="angka">{n(b.rr)}</td><td className="angka">{n(b.rb)}</td>
          <td className="ket">{b.keterangan ?? "-"}</td>
        </tr>
      ))}</tbody>
    </table>
  );
}
