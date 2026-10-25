import Link from "next/link";
import { Suspense } from "react";
import { GrafikHarian, GrafikTren } from "@/components/beranda/grafik";
import { PetaBeranda, type RingkasUnit } from "@/components/beranda/peta-beranda";
import { JudulHalaman, Memuat } from "@/components/halaman";
import { IkonSarpras } from "@/components/ikon-sarpras";
import { muatHarian, muatKegiatanBeranda, muatPoskoKegiatan, muatTrenMudik, type Kegiatan } from "@/lib/data/beranda";
import { muatInventaris } from "@/lib/data/depo";
import { angka, hariMenuju, tanggal } from "@/lib/format";
import { alasanUnik, namaUnit, perJenis, ringkas, WARNA_KATEGORI } from "@/lib/inventaris";
import { LABEL } from "@/lib/label";
import { sesiSaya } from "@/lib/sesi";

type Param = { c?: string };

export default function Beranda(props: PageProps<"/">) {
  return (
    <>
      <JudulHalaman id="beranda" sub={LABEL.produkResmi} />
      <Suspense fallback={<Memuat />}>
        <IsiBeranda searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}

const hariIni = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
const tambahHari = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const selisihHari = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const labelH = (h: number) => (h === 0 ? "H" : h > 0 ? `H+${h}` : `H${h}`);

function pilihKegiatan(semua: Kegiatan[]) {
  const t = hariIni();
  const berikut = semua
    .filter((k) => k.status !== "Selesai" && k.selesai >= t)
    .sort((a, b) => a.mulai.localeCompare(b.mulai))[0] ?? null;
  const terakhir = semua.filter((k) => k.status === "Selesai").sort((a, b) => b.selesai.localeCompare(a.selesai))[0] ?? null;
  return { berikut, terakhir };
}

async function IsiBeranda({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const sp = (await searchParams) as Param;
  const sesi = await sesiSaya();
  const [data, semuaKegiatan] = await Promise.all([muatInventaris(sesi), muatKegiatanBeranda()]);
  const { berikut, terakhir } = pilihKegiatan(semuaKegiatan);
  const [poskoTerakhir, poskoBerikut, harian, tren] = await Promise.all([
    terakhir ? muatPoskoKegiatan(sesi, terakhir.id) : Promise.resolve([]),
    berikut ? muatPoskoKegiatan(sesi, berikut.id) : Promise.resolve([]),
    terakhir ? muatHarian(terakhir.id) : Promise.resolve([]),
    terakhir?.jenis === "Mudik Lebaran" ? muatTrenMudik() : Promise.resolve([]),
  ]);

  const rinci = data.rinci;
  const depoHidup = data.depo.filter((d) => !d.dihapus_pada);
  const unitAda = new Set(depoHidup.map((d) => d.unit_id));
  const nasional = unitAda.size > 1;
  const cakupan = nasional ? "nasional" : sesi.unit?.nama ?? "unit kerja Anda";
  const semuaDepo = new Set(depoHidup.map((d) => d.id));
  const depoAktif = new Set(depoHidup.filter((d) => d.aktif).map((d) => d.id));
  const N = ringkas(perJenis(data.jenis, data.baris, semuaDepo, depoAktif));
  const terdata = N.baik + N.rr + N.rb;
  const hari = berikut ? hariMenuju(berikut.mulai) : null;

  // Ringkasan per unit kerja untuk panel peta
  const ringkasUnit: Record<string, RingkasUnit> = {};
  for (const u of data.unitKerja.filter((x) => unitAda.has(x.id))) {
    const ids = new Set(depoHidup.filter((d) => d.unit_id === u.id).map((d) => d.id));
    const aktif = new Set(depoHidup.filter((d) => d.unit_id === u.id && d.aktif).map((d) => d.id));
    const rows = perJenis(data.jenis, data.baris, ids, aktif);
    const r = ringkas(rows);
    ringkasUnit[u.id] = {
      id: u.id, nama: namaUnit(u), wilayah: u.tipe === "pusat" ? "Tanggap Darurat Pusat" : `Wilayah: ${u.provinsi.join(", ")}`,
      stok: r.stok, depoAktif: aktif.size,
      kondisi: rinci ? { baik: r.baik, rr: r.rr, rb: r.rb, belum: r.belum, dipinjam: r.dipinjam } : undefined,
      cek: rinci ? rows.filter((x) => x.flags.length).map((x) => ({ jenis: x.jenis.nama, ikon: x.jenis.ikon, alasan: alasanUnik(x.flags) })) : undefined,
      posko: poskoTerakhir.filter((p) => p.unit_id === u.id).map((p) => ({ nama: p.nama, orang: p.pria + p.wanita })),
      jenis: rows.filter((x) => x.stok > 0).sort((a, b) => b.stok - a.stok).map((x) => ({ nama: x.jenis.nama, ikon: x.jenis.ikon, stok: x.stok })),
    };
  }
  const tipeUnit = new Map(data.unitKerja.map((u) => [u.id, u]));
  const titikDepo = depoHidup
    .filter((d) => d.aktif && d.lat !== null && d.lng !== null)
    .map((d) => ({
      id: d.id, unitId: d.unit_id, nama: d.nama,
      sub: tipeUnit.get(d.unit_id)?.tipe === "pusat" ? undefined : tipeUnit.get(d.unit_id)?.nama,
      lat: d.lat!, lng: d.lng!, satuan: "unit", warna: "#f39c12", jari: 4.5, ikutSkala: false,
      nilai: data.baris.filter((b) => b.depo_id === d.id).reduce((a, b) => a + b.stok, 0),
    }))
    .filter((t) => t.nilai > 0); // depo tanpa unit tidak ditampilkan
  const titikPosko = poskoTerakhir
    .filter((p) => p.lat !== null && p.lng !== null)
    .map((p) => ({ id: `posko-${p.id}`, nama: p.nama, sub: p.provinsi ?? undefined, lat: p.lat!, lng: p.lng!, nilai: p.pria + p.wanita, satuan: "orang pemanfaat", warna: "#c8452f", jari: 4.5, ikutSkala: false }));

  // Panel jumlah per jenis dengan pilihan cakupan
  const c = sp.c === "bpbpk" || sp.c === "pusat" ? sp.c : "semua";
  const depoCakupan = new Set(depoHidup.filter((d) => c === "semua" || (c === "pusat") === (tipeUnit.get(d.unit_id)?.tipe === "pusat")).map((d) => d.id));
  const perJenisCakupan = perJenis(data.jenis, data.baris, depoCakupan, depoAktif);
  const totalCakupan = perJenisCakupan.reduce((a, x) => a + x.stok, 0);

  // Kegiatan terakhir
  const st = {
    posko: poskoTerakhir.length,
    provinsi: new Set(poskoTerakhir.map((p) => p.provinsi).filter(Boolean)).size,
    unit: poskoTerakhir.reduce((a, p) => a + Object.values(p.armada).reduce((x, y) => x + y, 0), 0),
    personil: poskoTerakhir.reduce((a, p) => a + p.personil, 0),
    pemanfaat: poskoTerakhir.reduce((a, p) => a + p.pria + p.wanita, 0),
  };
  const mulaiHarian = terakhir?.harian_mulai ?? harian[0]?.tanggal;
  const hariH = terakhir?.hari_h ?? null;
  const deretHarian = mulaiHarian && terakhir
    ? Array.from({ length: Math.max(0, selisihHari(mulaiHarian, terakhir.selesai) + 1) }, (_, i) => {
        const tgl = tambahHari(mulaiHarian, i);
        return { tgl, jumlah: harian.find((h) => h.tanggal === tgl)?.jumlah ?? 0, h: hariH ? selisihHari(hariH, tgl) : i };
      })
    : [];
  const puncak = deretHarian.reduce((a, d) => (d.jumlah > a.jumlah ? d : a), { tgl: "", jumlah: 0, h: 0 });
  const maksHarian = Math.max(1, puncak.jumlah);

  const linkDetail = (href: string) => <Link href={href} className="btn btn-link mt-auto justify-self-start px-0">Lihat detail →</Link>;
  const kartuKegiatan = (
    <Kartu judul={berikut ? (hari !== null && hari > 0 ? "Kegiatan berikutnya" : "Kegiatan berjalan") : "Kegiatan"} sorot={Boolean(berikut)}
      nilai={berikut ? (hari !== null && hari > 0 ? `H-${angka(hari)}` : "Berlangsung") : "–"} satuan={berikut && hari !== null && hari > 0 ? "hari" : ""}
      sub={berikut ? <><b>{berikut.nama}</b> · {tanggal(berikut.mulai)}{rinci && ` · ${angka(poskoBerikut.length)} posko terdaftar`}</> : "Belum ada kegiatan terjadwal"}>
      {rinci && linkDetail("/kegiatan")}
    </Kartu>
  );

  return (
    <div className="grid gap-4">
      {rinci ? (
        <section className="grid gap-3 min-[521px]:grid-cols-2 min-[1001px]:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))]">
          <Kartu utama judul={`Kondisi unit ${cakupan}`} nilai={angka(terdata)} satuan="unit" sub="sudah terdata kondisinya">
            <div className="flex flex-wrap gap-1 tnum">
              <span className="pil pil-g">{angka(N.baik)} baik</span><span className="pil pil-y">{angka(N.rr)} RR</span>
              <span className="pil pil-r">{angka(N.rb)} RB</span><span className="pil pil-n">{angka(N.belum)} belum</span>
            </div>
            <span className="text-xs text-muted tnum">{angka(N.dipinjam)} unit sedang dipinjam-pakaikan</span>
            {linkDetail("/sarpras")}
          </Kartu>
          <Kartu judul={`Total ${LABEL.sarpras.toLowerCase()}`} nilai={angka(N.stok)} satuan="unit" sub={`di ${angka(unitAda.size)} unit kerja · ${angka(N.belum)} unit belum terdata kondisinya`}>
            {linkDetail("/depo")}
          </Kartu>
          {kartuKegiatan}
          <Kartu judul="Perlu perbaikan" nilai={angka(N.rr + N.rb)} satuan="unit" sub={<>{angka(N.rr)} rusak ringan · {angka(N.rb)} rusak berat<br />{angka(N.barisPerluCek)} baris data perlu verifikasi</>}>
            {linkDetail(sesi.peran === "operator" ? "/sarpras" : "/cek-data")}
          </Kartu>
        </section>
      ) : (
        <section className="grid gap-3 min-[521px]:grid-cols-2 min-[1001px]:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,1fr))]">
          <Kartu utama judul={`Total ${LABEL.sarpras.toLowerCase()} nasional`} nilai={angka(N.stok)} satuan="unit" sub={`peralatan & kendaraan tanggap darurat di ${angka(unitAda.size)} unit kerja`} />
          <Kartu judul="Jenis" nilai={angka(data.jenis.length)} satuan="jenis" sub={`dalam ${angka(data.kategori.length)} kategori: ${data.kategori.map((k) => k.label.toLowerCase()).join(", ")}`} />
          {kartuKegiatan}
          <Kartu judul="Depo aktif" nilai={angka(depoAktif.size)} satuan="depo" sub="tempat penyimpanan di seluruh Indonesia" />
        </section>
      )}

      <div className="grid items-start gap-3 min-[1281px]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <PetaBeranda
          depo={titikDepo} posko={titikPosko} ringkas={ringkasUnit}
          labelPosko={terakhir && titikPosko.length ? terakhir.nama.replace("Idul Fitri ", "").replace("Mudik ", "") : null}
        />

        <section className="panel grid gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="eyebrow">{rinci ? "Kondisi per jenis" : "Jumlah per jenis"} · {c === "semua" ? "Depo Pusat + 34 BPBPK" : c === "pusat" ? "Depo Pusat saja" : "34 BPBPK saja"}</span>
              <h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">{angka(data.jenis.length)} jenis · {angka(totalCakupan)} unit</h2>
            </div>
            {nasional && (
              <nav className="seg" aria-label="Cakupan">
                {([["semua", "Semua"], ["bpbpk", "BPBPK"], ["pusat", "Depo Pusat"]] as const).map(([k, l]) => (
                  <Link key={k} href={k === "semua" ? "/" : `/?c=${k}`} scroll={false} className={c === k ? "on" : ""}>{l}</Link>
                ))}
              </nav>
            )}
          </div>
          <div className="grid gap-2.5 min-[641px]:grid-cols-2">
            {data.kategori.map((kat) => {
              const isi = perJenisCakupan.filter((x) => x.jenis.kategori_id === kat.id).sort((a, b) => b.stok - a.stok);
              if (!isi.length) return null;
              const tot = isi.reduce((a, x) => a + x.stok, 0);
              return (
                <div key={kat.id} className="relative grid content-start gap-1 overflow-hidden rounded-xl border border-[#e6eaf0] bg-[#f4f6f9] px-3 pt-3.5 pb-2">
                  <span className="absolute inset-x-0 top-0 h-1" style={{ background: WARNA_KATEGORI[kat.id] }} />
                  <div className="flex items-center justify-between gap-2 border-b border-[#dfe4ec] pb-1.5">
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: WARNA_KATEGORI[kat.id] }}>{kat.label}</span>
                    <span className="text-[12px] tnum"><b>{angka(tot)}</b> unit</span>
                  </div>
                  {isi.map((x) => (
                    <Link key={x.jenis.id} href={`/sarpras?j=${x.jenis.id}`} className="grid gap-1 rounded-lg px-1.5 py-1.5 text-fg no-underline hover:bg-white">
                      <span className="flex items-center gap-2">
                        <IkonSarpras ikon={x.jenis.ikon} />
                        <span className="min-w-0 flex-1 text-[12.5px] leading-tight">{x.jenis.nama}</span>
                        <span className="text-[12px] tnum"><b className="text-[14px] text-navy">{angka(x.stok)}</b> unit</span>
                      </span>
                      {rinci && x.stok > 0 && (
                        <span className="flex flex-wrap gap-1 pl-10 tnum">
                          <span className="pil pil-g">{angka(x.baik)} baik</span><span className="pil pil-y">{angka(x.rr)} RR</span><span className="pil pil-r">{angka(x.rb)} RB</span>
                          {x.belum > 0 && <span className="pil pil-n">{angka(x.belum)} belum</span>}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
          <p className="m-0 text-[11.5px] text-muted">
            {rinci ? "RR = rusak ringan · RB = rusak berat · belum = kondisi belum terdata. " : ""}Klik satu jenis untuk melihat sebarannya; klik titik depo di peta untuk ringkasan per unit kerja.
          </p>
        </section>
      </div>

      {terakhir && (
        <section className="panel grid gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <span className="eyebrow">Kegiatan terakhir</span>
              <h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">{terakhir.nama}</h2>
              <span className="text-xs text-muted">{tanggal(terakhir.mulai)} – {tanggal(terakhir.selesai)}{hariH && ` · Hari-H ${tanggal(hariH)}`}</span>
            </div>
            {rinci && <Link href="/kegiatan" className="btn btn-link">Buka posko & kegiatan →</Link>}
          </div>
          <div className="grid grid-cols-2 overflow-hidden rounded-[10px] border border-line min-[701px]:grid-cols-5">
            {[
              [angka(st.posko), `posko di ${angka(st.provinsi)} provinsi`],
              [angka(st.unit), "unit diturunkan"],
              [angka(st.personil), "orang personil"],
              [angka(st.pemanfaat), "orang pemanfaat"],
              [angka(puncak.jumlah), `orang, puncak harian (${labelH(puncak.h)})`],
            ].map(([n, l]) => (
              <div key={l} className="grid gap-0.5 border-line px-3 py-2.5 [&:not(:first-child)]:border-l">
                <b className="text-[22px] font-bold leading-none text-navy tnum">{n}</b>
                <span className="text-[11.5px] text-muted">{l}</span>
              </div>
            ))}
          </div>

          {deretHarian.length > 0 && (
            <div className="grid gap-1">
              <span className="text-[11.5px] text-muted">Pemanfaat per hari (orang) · rb = ribu</span>
              <div className="overflow-x-auto">
                <div className="grid min-w-[640px] gap-1" style={{ gridTemplateColumns: `repeat(${deretHarian.length}, minmax(34px, 1fr))` }}>
                  {deretHarian.map((d) => {
                    const a = d.jumlah / maksHarian;
                    return (
                      <div key={d.tgl} className="grid justify-items-center gap-0.5 text-center" title={`${tanggal(d.tgl)}: ${angka(d.jumlah)} orang`}>
                        <span className={`text-[10px] font-semibold ${d.h === 0 ? "text-[#b36b00]" : "text-muted"}`}>{labelH(d.h)}</span>
                        <span className="w-full rounded-md py-1 text-[11px] font-semibold tnum" style={{ background: `rgba(47,111,228,${(0.08 + a * 0.85).toFixed(2)})`, color: a > 0.55 ? "#fff" : "var(--fg)" }}>
                          {d.jumlah >= 1000 ? `${(d.jumlah / 1000).toFixed(1).replace(".", ",")}rb` : d.jumlah}
                        </span>
                        <span className="text-[10px] text-muted">{Number(d.tgl.slice(8))}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-3 min-[901px]:grid-cols-2">
            <div className="grid gap-1 rounded-[10px] border border-line p-3">
              <h3 className="m-0 text-[13px] font-semibold text-navy">Pemanfaat harian (orang)</h3>
              <GrafikHarian
                data={deretHarian.map((d) => ({ label: labelH(d.h), tgl: tanggal(d.tgl), jumlah: d.jumlah }))}
                labelHariH={hariH ? "H" : undefined}
              />
            </div>
            {tren.length > 0 && (
              <div className="grid gap-1 rounded-[10px] border border-line p-3">
                <h3 className="m-0 text-[13px] font-semibold text-navy">Tren Mudik Lebaran {tren[0].tahun}–{tren[tren.length - 1].tahun}</h3>
                <GrafikTren data={tren.map((t) => ({ tahun: t.tahun, pemanfaat: t.pemanfaat, lokasi: t.lokasi }))} />
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function Kartu({
  judul, nilai, satuan, sub, utama, sorot, children,
}: { judul: string; nilai: string; satuan: string; sub?: React.ReactNode; utama?: boolean; sorot?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 rounded-xl border px-[18px] py-4 ${sorot ? "border-[#f1d39a] bg-yellow-soft" : "border-line bg-card"}`}>
      <span className="eyebrow">{judul}</span>
      <b className={`font-bold leading-none tracking-tight tnum ${sorot ? "text-[#b36b00]" : "text-navy"} ${utama ? "text-[40px]" : "text-[30px]"}`}>
        {nilai} <small className="text-[0.45em] font-medium tracking-normal text-muted">{satuan}</small>
      </b>
      {sub && <span className="text-xs text-muted">{sub}</span>}
      {children}
    </div>
  );
}
