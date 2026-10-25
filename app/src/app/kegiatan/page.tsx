import type { Metadata } from "next";
import Link from "next/link";
import { GrafikHarian } from "@/components/beranda/grafik";
import { DeretHarian, labelH, susunDeret } from "@/components/deret-harian";
import { HalamanMenu } from "@/components/halaman";
import { IkonSarpras } from "@/components/ikon-sarpras";
import { GrafikTitik, GrafikUjung } from "@/components/kegiatan/grafik";
import { BuatKegiatan, IsiAwalRencana, PilihKegiatan, UbahRencana, UbahStatus } from "@/components/kegiatan/kendali";
import { FormPosko } from "@/components/kegiatan/form-posko";
import { muatHarian, muatKegiatanBeranda, muatPoskoKegiatan, muatTrenMudik, type Kegiatan, type PoskoRingkas } from "@/lib/data/beranda";
import { muatInventaris, type DataInventaris } from "@/lib/data/depo";
import { jumlahPoskoPerKegiatan, muatRencana, muatTrenTitik } from "@/lib/data/kegiatan";
import { angka, hariMenuju, tanggal } from "@/lib/format";
import { namaUnit, perJenis } from "@/lib/inventaris";
import type { Sesi } from "@/lib/sesi";

export const metadata: Metadata = { title: "Mudik & Nataru" };

type Param = { k?: string; u?: string };
// Jenis yang lazim diturunkan ke posko (kolom papan rencana bila belum ada kebutuhan)
const JENIS_POSKO = [1, 3, 4, 7, 8, 9, 10];

export default function Halaman(props: PageProps<"/kegiatan">) {
  return (
    <HalamanMenu id="kegiatan">
      {(sesi) => <IsiKegiatan sesi={sesi} searchParams={props.searchParams} />}
    </HalamanMenu>
  );
}

function pilihAwal(semua: Kegiatan[]) {
  const hari = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  return semua.find((k) => k.status === "Berjalan")
    ?? semua.filter((k) => k.status === "Persiapan" && k.selesai >= hari).sort((a, b) => a.mulai.localeCompare(b.mulai))[0]
    ?? semua.filter((k) => k.status === "Selesai").sort((a, b) => b.selesai.localeCompare(a.selesai))[0]
    ?? semua[0];
}

async function IsiKegiatan({ sesi, searchParams }: { sesi: Sesi; searchParams: PageProps<"/kegiatan">["searchParams"] }) {
  const sp = (await searchParams) as Param;
  const [semua, data, jumlahPosko] = await Promise.all([muatKegiatanBeranda(), muatInventaris(sesi), jumlahPoskoPerKegiatan(sesi)]);
  if (!semua.length) {
    return (
      <div className="grid gap-3">
        {sesi.peran === "admin" && <div><BuatKegiatan /></div>}
        <div className="kosong">Belum ada kegiatan.</div>
      </div>
    );
  }
  const keg = semua.find((k) => k.id === sp.k) ?? pilihAwal(semua);
  const admin = sesi.peran === "admin";
  const operator = sesi.peran === "operator";
  const posko = await muatPoskoKegiatan(sesi, keg.id);

  return (
    <div className="grid gap-3">
      <section className="panel flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1.5">
          {/* Judul tampil berupa pilihan kegiatan; h1 untuk pembaca layar */}
          <h1 className="sr-only">{keg.nama}</h1>
          <span className="eyebrow">{keg.jenis} · {keg.status}</span>
          <PilihKegiatan
            nilai={keg.id}
            pilihan={semua.map((k) => ({ id: k.id, label: `${k.nama}${jumlahPosko.get(k.id) ? "" : " (belum ada data posko)"}` }))}
          />
          <span className="text-xs text-muted">{tanggal(keg.mulai)} – {tanggal(keg.selesai)}{keg.hari_h && ` · Hari-H ${tanggal(keg.hari_h)}`}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {admin && <UbahStatus id={keg.id} status={keg.status} />}
          {admin && <BuatKegiatan />}
        </div>
      </section>

      {keg.status === "Persiapan"
        ? <Persiapan sesi={sesi} keg={keg} semua={semua} data={data} posko={posko} admin={admin} operator={operator} />
        : <Berjalan sesi={sesi} keg={keg} data={data} posko={posko} admin={admin} operator={operator} unitFilter={sp.u} />}
    </div>
  );
}

function formPoskoProps(sesi: Sesi, data: DataInventaris, admin: boolean) {
  return {
    unit: sesi.peran === "operator" ? sesi.unit?.id : undefined,
    pilihanUnit: admin ? data.unitKerja.map((u) => ({ id: u.id, nama: namaUnit(u) })) : undefined,
    jenis: data.jenis.map((j) => ({ id: j.id, nama: j.nama, ikon: j.ikon })),
    provinsiUnit: Object.fromEntries(data.unitKerja.map((u) => [u.id, u.provinsi])),
  };
}

function DaftarPosko({ posko, data, tautan }: { posko: PoskoRingkas[]; data: DataInventaris; tautan: boolean }) {
  const maks = Math.max(1, ...posko.map((p) => p.pria + p.wanita));
  const namaU = new Map(data.unitKerja.map((u) => [u.id, namaUnit(u)]));
  const jenis = new Map(data.jenis.map((j) => [String(j.id), j]));
  return (
    <ol className="m-0 grid list-none gap-1 p-0">
      {posko.map((p, i) => {
        const isi = (
          <>
            <span className="w-6 text-right text-[11px] text-muted tnum">{i + 1}</span>
            <span className="grid min-w-0 flex-1 gap-1">
              <b className="text-[12.5px] font-medium">{p.nama}</b>
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted">
                {Object.entries(p.armada).map(([j, n]) => (
                  <span key={j} className="inline-flex items-center gap-1" title={jenis.get(j)?.nama}><IkonSarpras ikon={jenis.get(j)?.ikon ?? null} ukuran="xs" /><b className="text-fg">{n}</b></span>
                ))}
                <span>{p.provinsi} · {namaU.get(p.unit_id)} · {p.personil || "–"} personil</span>
              </span>
              <span className="h-1.5 overflow-hidden rounded-full bg-[#eef1f5]"><i className="block h-full rounded-full bg-blue" style={{ width: `${((p.pria + p.wanita) / maks) * 100}%` }} /></span>
            </span>
            <span className="text-[13px] font-semibold tnum">{angka(p.pria + p.wanita)} <small className="font-normal text-muted">orang</small></span>
          </>
        );
        return (
          <li key={p.id}>
            {tautan
              ? <Link href={`/kegiatan/posko/${p.id}`} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-fg no-underline hover:bg-[#f6f8fb]">{isi}</Link>
              : <div className="flex items-center gap-2.5 px-2 py-1.5">{isi}</div>}
          </li>
        );
      })}
    </ol>
  );
}

async function Persiapan({ sesi, keg, semua, data, posko, admin, operator }: {
  sesi: Sesi; keg: Kegiatan; semua: Kegiatan[]; data: DataInventaris; posko: PoskoRingkas[]; admin: boolean; operator: boolean;
}) {
  const rinci = data.rinci;
  const rencana = rinci ? await muatRencana(keg.id) : [];
  const hari = hariMenuju(keg.mulai);
  const depoHidup = data.depo.filter((d) => !d.dihapus_pada);

  // Kolom jenis: yang muncul di rencana, atau jenis lazim posko
  const kolomId = [...new Set(rencana.flatMap((r) => Object.keys(r.kebutuhan).map(Number)))];
  const kolom = data.jenis.filter((j) => (kolomId.length ? kolomId : JENIS_POSKO).includes(j.id));

  const siapUnit = (uid: string) => {
    const ids = new Set(depoHidup.filter((d) => d.unit_id === uid).map((d) => d.id));
    const aktif = new Set(depoHidup.filter((d) => d.unit_id === uid && d.aktif).map((d) => d.id));
    return new Map(perJenis(data.jenis, data.baris, ids, aktif).map((x) => [x.jenis.id, { siap: x.siapPakai, unk: x.stok > 0 && x.baik + x.rr + x.rb === 0 }]));
  };
  const baris = rencana.map((r) => {
    const s = siapUnit(r.unit_id);
    const sel = kolom.map((j) => {
      const butuh = r.kebutuhan[j.id] ?? 0;
      const x = s.get(j.id) ?? { siap: 0, unk: false };
      const unk = x.unk && x.siap < butuh;
      return { j, butuh, siap: x.siap, unk, kurang: butuh > 0 && !unk ? Math.max(0, butuh - x.siap) : 0 };
    });
    return { r, sel, kurang: sel.reduce((a, c) => a + c.kurang, 0), unk: sel.some((c) => c.unk && c.butuh > 0) };
  }).sort((a, b) => b.kurang - a.kurang || Number(b.unk) - Number(a.unk));

  const per = kolom.map((j) => {
    const cs = baris.map((b) => b.sel.find((c) => c.j.id === j.id)!);
    const butuh = cs.reduce((a, c) => a + c.butuh, 0);
    return { j, butuh, terpenuhi: cs.reduce((a, c) => a + Math.min(c.siap, c.butuh), 0), kurang: cs.reduce((a, c) => a + c.kurang, 0) };
  }).filter((x) => x.butuh > 0);
  const B = per.reduce((a, x) => a + x.butuh, 0), G = per.reduce((a, x) => a + x.kurang, 0);

  // Usulan dukungan dari Depo Pusat: unit siap pakai pusat dibagi ke kekurangan terbesar dulu
  const pusat = data.unitKerja.find((u) => u.tipe === "pusat");
  const stokPusat = pusat ? siapUnit(pusat.id) : new Map();
  const sisa = new Map(kolom.map((j) => [j.id, stokPusat.get(j.id)?.siap ?? 0]));
  const usulan = baris.filter((b) => b.r.unit_id !== pusat?.id).flatMap((b) => b.sel.filter((c) => c.kurang > 0).map((c) => {
    const beri = Math.min(c.kurang, sisa.get(c.j.id) ?? 0);
    sisa.set(c.j.id, (sisa.get(c.j.id) ?? 0) - beri);
    return { unit: b.r.unit_id, j: c.j, beri, sisa: c.kurang - beri };
  }));

  const namaU = new Map(data.unitKerja.map((u) => [u.id, namaUnit(u)]));
  const bolehUbah = (uid: string) => admin || (operator && sesi.unit?.id === uid);
  const sumberAwal = semua.filter((k) => k.status === "Selesai" && k.id !== keg.id).sort((a, b) => b.selesai.localeCompare(a.selesai))[0];
  const kolomRencana = (uid: string) => {
    const s = siapUnit(uid);
    return data.jenis.map((j) => ({ id: j.id, nama: j.nama, ikon: j.ikon, siap: s.get(j.id)?.siap ?? 0 }));
  };
  const rencanaSaya = operator && sesi.unit ? rencana.find((r) => r.unit_id === sesi.unit!.id) ?? null : null;

  return (
    <>
      <section className="grid gap-3 min-[521px]:grid-cols-2 min-[1001px]:grid-cols-4">
        <div className="grid gap-1 rounded-xl border border-[#f1d39a] bg-yellow-soft px-4 py-3">
          <span className="eyebrow">Menuju posko dibuka</span>
          <b className="text-[34px] font-bold leading-none text-[#b36b00] tnum">{hari > 0 ? `H-${angka(hari)}` : "Berlangsung"}</b>
          <span className="text-xs text-muted">{hari > 0 ? `hari lagi sampai ${tanggal(keg.mulai)}` : "kegiatan sudah dimulai"}</span>
        </div>
        {rinci && (
          <>
            <Angka judul="Unit dibutuhkan" n={B} satuan="unit" sub={`untuk ${angka(rencana.reduce((a, r) => a + r.jumlah_posko, 0))} rencana posko di ${angka(rencana.length)} unit kerja`} />
            <Angka judul="Terpenuhi dari depo sendiri" n={B - G} satuan="unit" sub={`dari ${angka(B)} unit yang dibutuhkan`} />
            <Angka judul="Kekurangan" n={G} satuan="unit" warn={G > 0} sub={`di ${angka(baris.filter((b) => b.kurang > 0).length)} unit kerja · ${angka(baris.filter((b) => b.unk).length)} belum bisa dihitung`} />
          </>
        )}
      </section>

      {rinci && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {rencanaSaya !== undefined && operator && sesi.unit && (
              <UbahRencana kegiatanId={keg.id} unitId={sesi.unit.id} unitNama={sesi.unit.nama} jenis={kolomRencana(sesi.unit.id)} awal={rencanaSaya} label={`Ubah rencana ${sesi.unit.nama.replace(/^BPBPK /, "")}`} />
            )}
            {admin && sumberAwal && <IsiAwalRencana kegiatanId={keg.id} dari={{ id: sumberAwal.id, nama: sumberAwal.nama }} />}
          </div>

          <section className="panel grid gap-2">
            <div><span className="eyebrow">Per jenis</span><h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">Kebutuhan vs siap pakai</h2></div>
            {per.length ? (
              <div className="grid gap-2 min-[901px]:grid-cols-2">
                {per.map((x) => (
                  <div key={x.j.id} className="grid grid-cols-[minmax(0,180px)_1fr_auto] items-center gap-2.5 text-[12.5px]">
                    <span className="inline-flex items-center gap-2"><IkonSarpras ikon={x.j.ikon} ukuran="xs" />{x.j.nama}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-[#fde8e8] shadow-[inset_0_0_0_1px_#f3c9c9]"><i className="block h-full bg-ok" style={{ width: `${(x.terpenuhi / x.butuh) * 100}%` }} /></span>
                    <span className="tnum"><b>{angka(x.terpenuhi)}</b><small className="text-muted">/{angka(x.butuh)} unit</small>{x.kurang > 0 && <b className="ml-1 text-[#b33030]">−{angka(x.kurang)}</b>}</span>
                  </div>
                ))}
              </div>
            ) : <div className="kosong">Belum ada rencana kebutuhan. Operator BPBPK mengisi rencana unitnya lewat tombol &quot;Ubah rencana&quot;.</div>}
          </section>

          <div className="grid items-start gap-3">
            <section className="panel grid min-w-0 gap-2">
              <div><span className="eyebrow">Papan persiapan</span><h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">Rencana per unit kerja</h2></div>
              {baris.length ? (
                <div className="overflow-x-auto">
                  <table className="tabel">
                    <thead><tr>
                      <th>Unit kerja</th><th className="angka">Posko</th>
                      {kolom.map((j) => <th key={j.id} className="text-center" title={j.nama}><span className="inline-flex flex-col items-center gap-0.5"><IkonSarpras ikon={j.ikon} ukuran="xs" /><span className="text-[10px] font-normal">{j.nama.split(/[ /]/)[0]}</span></span></th>)}
                      <th>Keterangan</th><th />
                    </tr></thead>
                    <tbody>{baris.map((b) => (
                      <tr key={b.r.unit_id}>
                        <td><b>{namaU.get(b.r.unit_id)?.replace(/^BPBPK /, "")}</b></td>
                        <td className="angka">{angka(b.r.jumlah_posko)}</td>
                        {b.sel.map((c) => (
                          <td key={c.j.id} className={`angka ${!c.butuh ? "text-[#c3cad6]" : c.unk ? "bg-[#eef1f5]" : c.kurang ? "bg-[#fde0e0] text-[#9b2525]" : "bg-[#dcf3e6] text-[#17663a]"}`} title={`Butuh ${c.butuh}, siap pakai ${c.unk ? "belum terdata" : c.siap} unit`}>
                            {c.butuh ? <>{c.butuh}<small className="opacity-70">/{c.unk ? "?" : c.siap}</small></> : "·"}
                          </td>
                        ))}
                        <td>{b.kurang ? <span className="pil pil-r">Kurang {b.kurang} unit</span> : b.unk ? <span className="pil pil-n">Belum terdata</span> : <span className="pil pil-g">Cukup</span>}</td>
                        <td>{bolehUbah(b.r.unit_id) && <UbahRencana kegiatanId={keg.id} unitId={b.r.unit_id} unitNama={namaU.get(b.r.unit_id) ?? b.r.unit_id} jenis={kolomRencana(b.r.unit_id)} awal={b.r} />}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              ) : <div className="kosong">Belum ada rencana unit kerja.{admin && sumberAwal ? ` Admin bisa mengisi awal dari ${sumberAwal.nama}, lalu operator menyesuaikan.` : ""}</div>}
              <p className="m-0 text-[11.5px] text-muted">Angka = butuh / siap pakai di depo sendiri (unit). Merah = kurang, abu = kondisi unit belum terdata sehingga belum bisa dihitung.</p>
            </section>

            <section className="panel grid gap-2">
              <div><span className="eyebrow">Usulan otomatis</span><h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">Dukungan dari Depo Pusat</h2></div>
              {usulan.length ? (
                <div className="grid gap-1.5">
                  {usulan.map((o, i) => (
                    <div key={i} className={`border-t border-dashed border-line pt-1.5 text-[12px] ${o.beri ? "" : "text-[#9b2525]"}`}>
                      <b>{o.beri ? `Kirim ${angka(o.beri)} unit ${o.j.nama}` : `${o.j.nama}: unit siap pakai di Depo Pusat habis`}</b>
                      <div className="text-muted">ke {namaU.get(o.unit)}{o.sisa ? ` · masih kurang ${angka(o.sisa)} unit, cari dari BPBPK tetangga` : ""}</div>
                    </div>
                  ))}
                </div>
              ) : <div className="kosong">Semua kebutuhan terpenuhi dari depo masing-masing.</div>}
              <p className="m-0 text-[11.5px] text-muted">Dihitung dari unit baik yang ada di Depo Pusat Bekasi, dibagi ke unit kerja dengan kekurangan terbesar dulu.</p>
            </section>
          </div>
        </>
      )}

      <section className="panel grid gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><span className="eyebrow">Posko terdaftar</span><h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">{angka(posko.length)} posko</h2></div>
          {(admin || operator) && <FormPosko kegiatanId={keg.id} {...formPoskoProps(sesi, data, admin)} label="+ Daftarkan posko" />}
        </div>
        {posko.length ? <DaftarPosko posko={posko} data={data} tautan={rinci} /> : <div className="kosong">Belum ada posko didaftarkan. Operator BPBPK mendaftarkan posko setelah lokasi disepakati.</div>}
      </section>
    </>
  );
}

async function Berjalan({ sesi, keg, data, posko, admin, operator, unitFilter }: {
  sesi: Sesi; keg: Kegiatan; data: DataInventaris; posko: PoskoRingkas[]; admin: boolean; operator: boolean; unitFilter?: string;
}) {
  const [harian, tren, titik] = await Promise.all([
    muatHarian(keg.id),
    keg.jenis === "Mudik Lebaran" ? muatTrenMudik() : Promise.resolve([]),
    keg.jenis === "Mudik Lebaran" ? muatTrenTitik() : Promise.resolve([]),
  ]);
  const st = {
    posko: posko.length,
    provinsi: new Set(posko.map((p) => p.provinsi).filter(Boolean)).size,
    unit: posko.reduce((a, p) => a + Object.values(p.armada).reduce((x, y) => x + y, 0), 0),
    personil: posko.reduce((a, p) => a + p.personil, 0),
    pemanfaat: posko.reduce((a, p) => a + p.pria + p.wanita, 0),
  };
  const pdf = keg.ringkasan_pdf;
  const deret = susunDeret(harian, keg.harian_mulai, keg.selesai, keg.hari_h);
  const puncak = deret.reduce((a, d) => (d.jumlah > a.jumlah ? d : a), { tgl: "", jumlah: 0, h: 0 });
  const urut = [...posko].sort((a, b) => b.pria + b.wanita - (a.pria + a.wanita));
  const ujung = urut.length > 10
    ? [...urut.slice(0, 5).map((p) => ({ nama: p.nama, jumlah: p.pria + p.wanita, kelompok: "tinggi" as const })),
       ...urut.slice(-5).map((p) => ({ nama: p.nama, jumlah: p.pria + p.wanita, kelompok: "rendah" as const }))]
    : [];
  const unitAda = data.unitKerja.filter((u) => posko.some((p) => p.unit_id === u.id));
  const daftar = urut.filter((p) => !unitFilter || p.unit_id === unitFilter);

  const tahunTitik = [...new Set(titik.map((t) => t.tahun))].sort();
  const dataTitik = [...new Set(titik.map((t) => t.nama))].map((nama) => ({
    nama, ...Object.fromEntries(tahunTitik.map((th) => [String(th), titik.find((t) => t.nama === nama && t.tahun === th)?.pemanfaat ?? 0])),
  }));

  return (
    <>
      <section className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-card min-[701px]:grid-cols-5">
        {[
          [angka(st.posko), `posko · ${angka(st.provinsi)} provinsi`],
          [angka(st.unit), `unit${pdf?.brief_unit ? ` (PDF: ${angka(pdf.brief_unit)} unit)` : ""}`],
          [angka(st.personil), `orang personil${pdf?.brief_personil ? ` (PDF: ${angka(pdf.brief_personil)} orang)` : ""}`],
          [angka(st.pemanfaat), "orang pemanfaat"],
          [angka(puncak.jumlah), puncak.jumlah ? `orang, puncak harian (${labelH(puncak.h)})` : "belum ada data harian"],
        ].map(([n, l]) => (
          <div key={l} className="grid gap-0.5 border-line px-4 py-3 [&:not(:first-child)]:border-l">
            <b className="text-[26px] font-bold leading-none text-navy tnum">{n}</b>
            <span className="text-[11.5px] text-muted">{l}</span>
          </div>
        ))}
      </section>
      {pdf?.brief_unit && pdf.brief_unit !== st.unit && (
        <p className="catatan m-0">Catatan: hitungan dari halaman posko ({angka(st.unit)} unit, {angka(st.personil)} orang personil) berbeda dengan ringkasan di PDF ({angka(pdf.brief_unit)} unit, {angka(pdf.brief_personil ?? 0)} orang). Kedua angka disimpan apa adanya.</p>
      )}

      {tren.length > 0 && (
        <section className="panel grid gap-3">
          <div><span className="eyebrow">Tren</span><h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">Mudik Lebaran {tren[0].tahun}–{tren[tren.length - 1].tahun}</h2></div>
          <div className="grid items-start gap-3 min-[1101px]:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
            {dataTitik.length > 0 && (
              <div className="grid gap-1 rounded-[10px] border border-line p-3">
                <h3 className="m-0 text-[13px] font-semibold text-navy">{angka(dataTitik.length)} posko yang sama sejak {tahunTitik[0]} · pemanfaat (orang)</h3>
                <GrafikTitik data={dataTitik} tahun={tahunTitik} />
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="tabel">
                <thead><tr><th>Keterangan</th>{tren.map((t) => <th key={t.tahun} className="angka">{t.tahun}</th>)}</tr></thead>
                <tbody>
                  {([["Lokasi (posko)", "lokasi"], ["Provinsi", "provinsi"], ["Durasi", "durasi"], ["Pemanfaat (orang)", "pemanfaat"], ["Unit sarana (unit)", "unit"], ["Personil (orang)", "personil"], ["Puncak harian", "puncak"]] as const).map(([l, k]) => (
                    <tr key={k}><td>{l}</td>{tren.map((t) => <td key={t.tahun} className={typeof t[k] === "number" ? "angka" : ""}>{typeof t[k] === "number" ? angka(t[k] as number) : t[k]}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {posko.length > 0 && (
        <section className="panel grid gap-3">
          <DeretHarian deret={deret} />
          <div className="grid gap-3 min-[1001px]:grid-cols-2">
            <div className="grid gap-1 rounded-[10px] border border-line p-3">
              <h3 className="m-0 text-[13px] font-semibold text-navy">Pemanfaat harian (orang)</h3>
              <GrafikHarian data={deret.map((d) => ({ label: labelH(d.h), tgl: tanggal(d.tgl), jumlah: d.jumlah }))} labelHariH={keg.hari_h ? "H" : undefined} />
            </div>
            {ujung.length > 0 && (
              <div className="grid gap-1 rounded-[10px] border border-line p-3">
                <h3 className="m-0 text-[13px] font-semibold text-navy">5 posko tertinggi & 5 terendah (orang)</h3>
                <GrafikUjung data={ujung} />
              </div>
            )}
          </div>
        </section>
      )}

      <section className="panel grid gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="eyebrow">Peringkat posko</span>
            <h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">Pemanfaat per titik <small className="font-normal text-muted">(orang)</small></h2>
            {data.rinci && <span className="text-xs text-muted">Klik posko untuk melihat{admin || operator ? " atau mengisi" : ""} log pemanfaat & dokumentasinya.</span>}
          </div>
          <div className="flex flex-wrap items-end gap-2">
            {unitAda.length > 1 && (
              <form method="get" className="flex items-end gap-2">
                <input type="hidden" name="k" value={keg.id} />
                <label className="fg"><span className="sr-only">Unit kerja</span>
                  <select name="u" defaultValue={unitFilter ?? ""}>
                    <option value="">Semua unit kerja</option>
                    {unitAda.map((u) => <option key={u.id} value={u.id}>{namaUnit(u)}</option>)}
                  </select>
                </label>
                <button type="submit" className="btn">Terapkan</button>
              </form>
            )}
            {keg.status === "Berjalan" && (admin || operator) && <FormPosko kegiatanId={keg.id} {...formPoskoProps(sesi, data, admin)} label="+ Daftarkan posko" />}
          </div>
        </div>
        {daftar.length ? <DaftarPosko posko={daftar} data={data} tautan={data.rinci} /> : <div className="kosong">Belum ada posko untuk kegiatan ini.</div>}
      </section>
    </>
  );
}

function Angka({ judul, n, satuan, sub, warn }: { judul: string; n: number; satuan: string; sub?: string; warn?: boolean }) {
  return (
    <div className="grid gap-1 rounded-xl border border-line bg-card px-4 py-3">
      <span className="eyebrow">{judul}</span>
      <b className={`text-[30px] font-bold leading-none tnum ${warn ? "text-[#b33030]" : "text-navy"}`}>{angka(n)} <small className="text-[0.45em] font-medium text-muted">{satuan}</small></b>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </div>
  );
}
