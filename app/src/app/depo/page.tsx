import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { HalamanMenu } from "@/components/halaman";
import { DaftarUnit } from "@/components/depo/daftar-unit";
import { IsiDepo, COOKIE_ISI } from "@/components/depo/isi-depo";
import { AksiDepo, FormDepo } from "@/components/depo/kelola-depo";
import {
  COOKIE_PANEL, PanelBaik, PanelCek, PanelDipinjam, PanelRusak, PanelTim, PanelUnit, type KonteksPanel,
} from "@/components/depo/panel";
import { DaftarLog } from "@/components/log-list";
import type { Tampilan } from "@/components/pilih-tampilan";
import {
  muatInventaris, muatKegiatan, muatLog, muatPeminjamanLengkap, muatPersonil, personilPoskoTerakhir, terakhirDiubah,
} from "@/lib/data/depo";
import { bentukDataForm } from "@/components/peminjaman/data-form";
import { angka } from "@/lib/format";
import { namaDepoPendek, namaUnit, perJenis, ringkas } from "@/lib/inventaris";
import { LABEL_SUMBER_KOORDINAT } from "@/lib/koordinat";
import type { Sesi } from "@/lib/sesi";

export const metadata: Metadata = { title: "Depo" };

type Param = { u?: string; d?: string; p?: string; t?: string; buka?: string };
const PANEL = ["unit", "baik", "rusak", "dipinjam", "cek", "tim"] as const;
type Panel = (typeof PANEL)[number];

const WAKTU = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

export default function Halaman(props: PageProps<"/depo">) {
  return (
    <HalamanMenu id="depo">
      {(sesi) => <Depo sesi={sesi} searchParams={props.searchParams} />}
    </HalamanMenu>
  );
}

async function Depo({ sesi, searchParams }: { sesi: Sesi; searchParams: PageProps<"/depo">["searchParams"] }) {
  const sp = (await searchParams) as Param;
  const [data, kue] = await Promise.all([muatInventaris(sesi), cookies()]);
  const tampilanPanel: Tampilan = kue.get(COOKIE_PANEL)?.value === "tabel" ? "tabel" : "kartu";
  const tampilanIsi: Tampilan = kue.get(COOKIE_ISI)?.value === "tabel" ? "tabel" : "kartu";

  const operator = sesi.peran === "operator";
  const unitTerlihat = operator
    ? data.unitKerja.filter((u) => u.id === sesi.unit?.id)
    : data.unitKerja;
  const unit = unitTerlihat.find((u) => u.id === sp.u) ?? unitTerlihat[0];
  if (!unit) return <div className="kosong">Belum ada data unit kerja.</div>;

  const depoHidup = (uid: string) => data.depo.filter((d) => d.unit_id === uid && !d.dihapus_pada);
  const depoUnit = depoHidup(unit.id);
  const idsUnit = new Set(depoUnit.map((d) => d.id));
  const aktifUnit = new Set(depoUnit.filter((d) => d.aktif).map((d) => d.id));
  const depoPilih = sp.d && idsUnit.has(sp.d) ? sp.d : "semua";
  const panel: Panel | null = PANEL.includes(sp.p as Panel) ? (sp.p as Panel) : null;
  const rinci = data.rinci;
  const admin = sesi.peran === "admin";
  const bisaLog = admin || sesi.peran === "pimpinan";
  const tab = sp.t === "kelola" && rinci ? "kelola" : sp.t === "riwayat" && bisaLog ? "riwayat" : "isi";
  const bolehUbah = admin || (operator && sesi.unit?.id === unit.id);

  const url = (ubah: Partial<Param>) => {
    const q = new URLSearchParams();
    const v = { u: unit.id, d: depoPilih, p: panel ?? undefined, t: tab, buka: sp.buka, ...ubah };
    if (v.u && !operator) q.set("u", v.u);
    if (v.d && v.d !== "semua") q.set("d", v.d);
    if (v.p) q.set("p", v.p);
    if (v.t && v.t !== "isi") q.set("t", v.t);
    if (v.buka) q.set("buka", v.buka);
    const s = q.toString();
    return `/depo${s ? `?${s}` : ""}`;
  };

  const barisUnit = data.baris.filter((b) => idsUnit.has(b.depo_id));
  const rowsUnit = perJenis(data.jenis, data.baris, idsUnit, aktifUnit);
  const ringUnit = ringkas(rowsUnit);
  const rowsIsi = depoPilih === "semua" ? rowsUnit : perJenis(data.jenis, data.baris, new Set([depoPilih]), aktifUnit);

  // Data tambahan hanya untuk pengguna login
  const [tim, poskoTim, pinjam, kegiatan, ubahTerakhir, riwayat] = await Promise.all([
    rinci ? muatPersonil(unit.id) : Promise.resolve([]),
    rinci && panel === "tim" ? personilPoskoTerakhir(unit.id) : Promise.resolve(null),
    rinci && panel === "dipinjam" ? muatPeminjamanLengkap({ unit: unit.id }) : Promise.resolve([]),
    rinci && panel === "dipinjam" && bolehUbah ? muatKegiatan() : Promise.resolve([]),
    rinci ? terakhirDiubah(unit.id) : Promise.resolve(null),
    tab === "riwayat" ? muatLog({ unit: unit.id, batas: 100 }) : Promise.resolve([]),
  ]);

  const k: KonteksPanel = {
    namaUnit: namaUnit(unit), tampilan: tampilanPanel, tutupHref: url({ p: undefined }),
    kategori: data.kategori, rows: rowsUnit, depo: depoUnit, baris: barisUnit, bolehUbah, rinci,
  };

  const daftar = unitTerlihat.map((u) => {
    const ids = new Set(depoHidup(u.id).map((d) => d.id));
    const bs = data.baris.filter((b) => ids.has(b.depo_id));
    return { id: u.id, nama: u.tipe === "pusat" ? "Depo Pusat Bekasi" : u.nama.replace(/^BPBPK /, ""), unit: bs.reduce((a, b) => a + b.stok, 0), perluCek: bs.filter((b) => b.flags.length).length };
  });

  const tombol = (kunci: Panel, nilai: string, label: string, warn = false) => {
    const on = panel === kunci;
    return (
      <Link
        key={kunci}
        href={url({ p: on ? undefined : kunci })}
        scroll={false}
        aria-expanded={on}
        className={`grid min-w-[92px] justify-items-start gap-0.5 rounded-[10px] border px-3 py-2 no-underline ${on ? "border-navy bg-navy text-white" : "border-line bg-card text-fg hover:border-[#c9d1de]"}`}
      >
        <b className={`text-[22px] font-bold leading-none tnum ${on ? "" : warn ? "text-[#b36b00]" : "text-navy"}`}>{nilai}</b>
        <span className={`text-[11.5px] ${on ? "text-white/85" : "text-muted"}`}>{label} ▾</span>
      </Link>
    );
  };

  const depoTerpilih = depoUnit.find((d) => d.id === depoPilih);
  const stokDepo = (id: string) => data.baris.filter((b) => b.depo_id === id).reduce((a, b) => a + b.stok, 0);
  const depoTerhapus = admin ? data.depo.filter((d) => d.unit_id === unit.id && d.dihapus_pada) : [];

  return (
    <div className={`grid items-start gap-4 ${operator ? "" : "min-[1101px]:grid-cols-[260px_minmax(0,1fr)]"}`}>
      {!operator && <DaftarUnit items={daftar} aktif={unit.id} href={Object.fromEntries(unitTerlihat.map((u) => [u.id, url({ u: u.id, d: "semua", p: undefined, t: tab })]))} />}

      <div className="grid min-w-0 gap-3">
        {/* Hero */}
        <section className="panel flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <span className="eyebrow">{unit.tipe === "pusat" ? "Tanggap Darurat Pusat" : `BPBPK · ${unit.provinsi.join(", ")}`}</span>
            <h1 className="m-0 mt-0.5 text-[22px] font-semibold leading-tight text-navy">{namaUnit(unit)}</h1>
            {rinci && (
              <div className="text-xs text-muted">
                {ubahTerakhir ? `Terakhir diubah ${WAKTU.format(new Date(ubahTerakhir.waktu))} oleh ${ubahTerakhir.aktor}` : "Data awal dari impor PDF · belum ada perubahan"}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {tombol("unit", angka(ringUnit.stok), "unit")}
            {rinci && (
              <>
                {tombol("baik", angka(ringUnit.baik), "baik")}
                {tombol("rusak", angka(ringUnit.rr + ringUnit.rb), "rusak")}
                {tombol("dipinjam", angka(ringUnit.dipinjam), "dipinjam")}
                {tombol("cek", angka(ringUnit.barisPerluCek), "perlu cek", ringUnit.barisPerluCek > 0)}
                {tombol("tim", tim.length ? angka(tim.length) : "–", "tim TD")}
              </>
            )}
          </div>
        </section>

        {panel === "unit" && <PanelUnit k={k} />}
        {rinci && panel === "baik" && <PanelBaik k={k} />}
        {rinci && panel === "rusak" && <PanelRusak k={k} />}
        {rinci && panel === "dipinjam" && (
          <PanelDipinjam
            k={k}
            pinjam={pinjam}
            form={bolehUbah ? bentukDataForm(data, unit.id, pinjam, tim, kegiatan) : undefined}
            daftar={{
              tampilan: tampilanPanel,
              namaJenis: Object.fromEntries(data.jenis.map((j) => [j.id, j.nama])),
              namaDepo: Object.fromEntries(data.depo.map((d) => [d.id, d.nama])),
              bolehUbah: () => bolehUbah,
              dataForm: () => (bolehUbah ? bentukDataForm(data, unit.id, pinjam, tim, kegiatan) : undefined),
              bukaId: sp.buka,
              hrefBuka: (id) => url({ buka: id ?? undefined }),
            }}
          />
        )}
        {rinci && panel === "cek" && <PanelCek k={k} />}
        {rinci && panel === "tim" && <PanelTim k={k} unitId={unit.id} tim={tim} posko={poskoTim} />}

        {/* Pilihan depo */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">Depo</span>
          <Link href={url({ d: "semua" })} scroll={false} className={`chip ${depoPilih === "semua" ? "on" : ""}`}>Semua ({depoUnit.length} depo)</Link>
          {depoUnit.map((d) => (
            <Link key={d.id} href={url({ d: d.id })} scroll={false} className={`chip ${depoPilih === d.id ? "on" : ""}`}>
              {namaDepoPendek(d.nama)}{d.aktif ? "" : " · nonaktif"}
            </Link>
          ))}
        </div>

        {/* Tab */}
        <nav className="flex gap-1 border-b border-line" aria-label="Bagian halaman depo">
          {([["isi", "Isi Depo"], ...(rinci ? [["kelola", "Kelola Depo"]] : []), ...(bisaLog ? [["riwayat", "Riwayat"]] : [])] as [string, string][]).map(([id, label]) => (
            <Link
              key={id} href={url({ t: id })} scroll={false} aria-current={tab === id ? "page" : undefined}
              className={`-mb-px border-b-2 px-3 py-2 text-[13px] font-medium no-underline ${tab === id ? "border-orange text-navy" : "border-transparent text-muted hover:text-navy"}`}
            >
              {label}
            </Link>
          ))}
        </nav>

        {tab === "isi" && (
          <IsiDepo
            rows={rowsIsi} kategori={data.kategori} jenis={data.jenis} depoUnit={depoUnit} barisUnit={barisUnit}
            depoPilih={depoPilih} judulDepo={depoTerpilih ? depoTerpilih.nama : `${namaUnit(unit)} · semua depo`}
            tampilan={tampilanIsi} bolehUbah={bolehUbah} rinci={rinci}
          />
        )}

        {tab === "kelola" && (
          <section className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="ttl">Kelola Depo</h2>
              {bolehUbah && <FormDepo unitId={unit.id} />}
            </div>
            <p className="catatan m-0">
              Depo bisa ditambah, dinonaktifkan, atau dihapus. Depo yang masih menyimpan unit tidak bisa dinonaktifkan atau dihapus; pindahkan unitnya dulu lewat Mutasi antar depo. Depo yang dihapus tetap tercatat di Log Aktivitas dan bisa dipulihkan Admin Pusat.
            </p>
            <div className="overflow-x-auto">
              <table className="tabel">
                <thead><tr><th>Depo</th><th>Alamat</th><th>PIC</th><th>Koordinat</th><th className="angka">Unit tersimpan</th><th>Status</th>{bolehUbah && <th />}</tr></thead>
                <tbody>
                  {depoUnit.map((d) => (
                    <tr key={d.id}>
                      <td><b>{d.nama}</b></td>
                      <td>{d.alamat ?? <span className="text-muted">belum diisi</span>}</td>
                      <td>{d.pic ?? <span className="text-muted">–</span>}</td>
                      <td className="tnum">
                        {d.lat !== null && d.lng !== null ? `${d.lat.toFixed(5)}, ${d.lng.toFixed(5)}` : <span className="text-muted">belum diisi</span>}
                        {d.sumber_koordinat && <div className="text-[10.5px] text-muted">sumber: {LABEL_SUMBER_KOORDINAT[d.sumber_koordinat] ?? d.sumber_koordinat}</div>}
                      </td>
                      <td className="angka">{angka(stokDepo(d.id))} unit</td>
                      <td><span className={`pil ${d.aktif ? "pil-g" : "pil-n"}`}>{d.aktif ? "Aktif" : "Nonaktif"}</span></td>
                      {bolehUbah && (
                        <td>
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <FormDepo unitId={unit.id} depo={d} />
                            <AksiDepo depo={d} stok={stokDepo(d.id)} admin={admin} />
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {depoTerhapus.length > 0 && (
              <div className="overflow-x-auto">
                <table className="tabel">
                  <caption className="caption-top py-1 text-left text-xs text-muted">Depo terhapus (hanya terlihat Admin Pusat)</caption>
                  <thead><tr><th>Depo</th><th>Dihapus</th><th /></tr></thead>
                  <tbody>{depoTerhapus.map((d) => (
                    <tr key={d.id}><td>{d.nama}</td><td>{WAKTU.format(new Date(d.dihapus_pada!))}</td><td><AksiDepo depo={d} stok={0} admin={admin} /></td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {tab === "riwayat" && (
          <section className="grid gap-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="ttl">Riwayat</h2>
              <span className="text-xs text-muted">Hanya terlihat oleh Admin Pusat & Pimpinan · {angka(riwayat.length)} aktivitas terakhir</span>
            </div>
            <DaftarLog
              log={riwayat}
              namaJenis={Object.fromEntries(data.jenis.map((j) => [j.id, j.nama]))}
              namaDepo={Object.fromEntries(data.depo.map((d) => [d.id, d.nama]))}
            />
          </section>
        )}
      </div>
    </div>
  );
}
