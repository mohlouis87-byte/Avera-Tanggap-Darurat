import type { Metadata } from "next";
import Link from "next/link";
import { HalamanMenu } from "@/components/halaman";
import { IkonSarpras } from "@/components/ikon-sarpras";
import { PetaTitik, type Titik } from "@/components/peta-titik";
import { TambahJenis } from "@/components/sarpras/tambah-jenis";
import { muatInventaris, poskoBertugas } from "@/lib/data/depo";
import { angka } from "@/lib/format";
import { alasanUnik, namaUnit, perJenis, WARNA_KATEGORI } from "@/lib/inventaris";
import type { Sesi } from "@/lib/sesi";

export const metadata: Metadata = { title: "Sarpras" };

export default function Halaman(props: PageProps<"/sarpras">) {
  return (
    <HalamanMenu id="sarpras">
      {(sesi) => <Sarpras sesi={sesi} searchParams={props.searchParams} />}
    </HalamanMenu>
  );
}

async function Sarpras({ sesi, searchParams }: { sesi: Sesi; searchParams: PageProps<"/sarpras">["searchParams"] }) {
  const sp = (await searchParams) as { j?: string };
  const data = await muatInventaris(sesi);
  if (!data.jenis.length) return <div className="kosong">Belum ada jenis peralatan & kendaraan.</div>;
  const jenis = data.jenis.find((j) => String(j.id) === sp.j) ?? data.jenis.find((j) => j.id === 3) ?? data.jenis[0];
  const kat = data.kategori.find((k) => k.id === jenis.kategori_id);
  const rinci = data.rinci;
  const admin = sesi.peran === "admin";

  const depoHidup = data.depo.filter((d) => !d.dihapus_pada);
  const unitTerlihat = new Set(depoHidup.map((d) => d.unit_id));
  const nasional = unitTerlihat.size > 1;
  const cakupan = nasional ? "nasional" : sesi.unit?.nama ?? "unit kerja Anda";

  // Per unit kerja untuk jenis terpilih
  const per = data.unitKerja
    .filter((u) => unitTerlihat.has(u.id))
    .map((u) => {
      const ids = new Set(depoHidup.filter((d) => d.unit_id === u.id).map((d) => d.id));
      const aktif = new Set(depoHidup.filter((d) => d.unit_id === u.id && d.aktif).map((d) => d.id));
      return { u, r: perJenis([jenis], data.baris, ids, aktif)[0] };
    })
    .filter((x) => x.r.stok > 0)
    .sort((a, b) => b.r.stok - a.r.stok);
  const T = (f: (x: (typeof per)[number]) => number) => per.reduce((a, x) => a + f(x), 0);
  const stok = T((x) => x.r.stok);
  const baik = T((x) => x.r.baik), rr = T((x) => x.r.rr), rb = T((x) => x.r.rb);
  const belum = Math.max(0, stok - baik - rr - rb);
  const barisCek = data.baris.filter((b) => b.jenis_id === jenis.id && b.flags.length > 0 && depoHidup.some((d) => d.id === b.depo_id)).length;
  const maks = Math.max(1, ...per.map((x) => x.r.stok));

  // Peta: satu titik per depo aktif berkoordinat
  const namaUnitMap = new Map(data.unitKerja.map((u) => [u.id, u]));
  const titik: Titik[] = depoHidup
    .filter((d) => d.aktif && d.lat !== null && d.lng !== null)
    .map((d) => {
      const u = namaUnitMap.get(d.unit_id);
      return {
        id: d.id, nama: d.nama, sub: u && u.tipe !== "pusat" ? u.nama : undefined, lat: d.lat!, lng: d.lng!,
        nilai: data.baris.find((b) => b.depo_id === d.id && b.jenis_id === jenis.id)?.stok ?? 0,
        satuan: "unit", warna: u?.tipe === "pusat" ? "#f39c12" : undefined, jari: 4.5, ikutSkala: false, ikon: jenis.ikon,
      };
    })
    .filter((t) => t.nilai > 0); // depo tanpa unit jenis ini tidak ditampilkan

  const ket = rinci ? per.filter((x) => x.r.keterangan.length) : [];
  const tugas = await poskoBertugas(sesi, jenis.id);

  return (
    <div className="grid gap-3">
      {/* Pemilih jenis */}
      <section className="panel grid gap-3 py-3">
        {data.kategori.map((k) => {
          const js = data.jenis.filter((j) => j.kategori_id === k.id);
          if (!js.length) return null;
          return (
            <div key={k.id} className="grid gap-1.5 min-[901px]:grid-cols-[150px_1fr] min-[901px]:items-center">
              <span className="eyebrow flex items-center gap-1.5"><i className="size-2 rounded-full" style={{ background: WARNA_KATEGORI[k.id] }} />{k.label}</span>
              <div className="flex flex-wrap gap-1.5">
                {js.map((j) => (
                  <Link key={j.id} href={`/sarpras?j=${j.id}`} scroll={false} aria-current={j.id === jenis.id ? "page" : undefined} className={`chip ${j.id === jenis.id ? "on" : ""}`}>
                    <IkonSarpras ikon={j.ikon} ukuran="xs" />{j.nama}
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
        {admin && (
          <div className="grid gap-1.5 min-[901px]:grid-cols-[150px_1fr] min-[901px]:items-center">
            <span className="eyebrow">Daftar jenis</span>
            <div><TambahJenis kategori={data.kategori} /></div>
          </div>
        )}
      </section>

      {/* Hero */}
      <section className="panel flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1.5">
          <span className="eyebrow">{kat?.label} · {cakupan}</span>
          <h1 className="m-0 flex items-center gap-3 text-[22px] font-semibold leading-tight text-navy">
            <IkonSarpras ikon={jenis.ikon} ukuran="lg" />{jenis.nama}
          </h1>
          {rinci && stok > 0 && (
            <div className="flex flex-wrap gap-1 tnum">
              <span className="pil pil-g">{angka(baik)} baik</span>
              <span className="pil pil-y">{angka(rr)} RR</span>
              <span className="pil pil-r">{angka(rb)} RB</span>
              {belum > 0 && <span className="pil pil-n">{angka(belum)} belum terdata</span>}
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Angka nilai={angka(stok)} label="unit" />
          {rinci && <Angka nilai={angka(T((x) => x.r.siapPakai))} label="siap pakai*" />}
          {rinci && <Angka nilai={angka(T((x) => x.r.dipinjam))} label="dipinjam" />}
          <Angka nilai={angka(per.length)} label="unit kerja" />
          {rinci && <Angka nilai={angka(barisCek)} label="perlu cek" warn={barisCek > 0} />}
        </div>
      </section>

      <div className="grid items-start gap-3 min-[1101px]:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="grid gap-3">
          <section className="panel grid gap-2">
            <div>
              <span className="eyebrow">Sebaran</span>
              <h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">Di mana saja {jenis.nama}?</h2>
            </div>
            <PetaTitik
              titik={titik}
              judulSkala={`Sebaran ${jenis.nama}`}
              catatan={
                <>
                  {jenis.ikon ? (
                    <span className="inline-flex items-center gap-1.5"><IkonSarpras ikon={jenis.ikon} ukuran="xs" />Depo yang memiliki {jenis.nama}</span>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-blue" />Depo BPBPK</span>
                      {titik.some((t) => t.warna) && <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-orange" />Depo Pusat Bekasi</span>}
                    </>
                  )}                </>
              }
            />
            <p className="m-0 text-[11.5px] text-muted">
              Satu tanda = satu depo yang memiliki {jenis.nama}; arahkan kursor ke tanda untuk melihat nama depo dan jumlah unit. Pewarnaan provinsi menyusul setelah data batas wilayah tersedia.
            </p>
          </section>

          {rinci && (
            <section className="panel grid gap-2">
              <div>
                <span className="eyebrow">Pinjam-pakai & catatan</span>
                <h2 className="m-0 mt-0.5 text-[15px] font-semibold text-navy">Keterangan dari unit kerja</h2>
              </div>
              {ket.length ? (() => {
                const daftar = (xs: typeof ket) => (
                  <div className="grid gap-2">
                    {xs.map((x) => (
                      <div key={x.u.id} className="border-t border-dashed border-line pt-2 text-[12px]">
                        <b>{namaUnit(x.u)}</b>
                        <p className="m-0 whitespace-pre-line text-[#3a4458]">{x.r.keterangan.join("\n")}</p>
                      </div>
                    ))}
                  </div>
                );
                return ket.length <= 2 ? daftar(ket) : (
                  <>
                    {daftar(ket.slice(0, 2))}
                    <details>
                      <summary className="cursor-pointer text-xs text-blue">Tampilkan {ket.length - 2} unit kerja lainnya</summary>
                      <div className="mt-2">{daftar(ket.slice(2))}</div>
                    </details>
                  </>
                );
              })() : <div className="kosong">Belum ada keterangan untuk jenis ini.</div>}
            </section>
          )}

          <section className="panel grid gap-2">
            <div>
              <span className="eyebrow">Bertugas di kegiatan</span>
              <h2 className="m-0 mt-0.5 text-[15px] font-semibold text-navy">Dipakai di posko</h2>
            </div>
            {tugas.length ? (
              <div className="grid gap-1.5">
                {tugas.map((t) => (
                  <div key={t.id} className="flex justify-between gap-2 border-t border-dashed border-line pt-1.5 text-[12px]">
                    <span><b>{t.nama}</b> · <span className="text-muted">{t.kegiatan} · {namaUnitMap.get(t.unit_id)?.nama}</span></span>
                    <span className="tnum font-semibold">{angka(t.jumlah)} unit</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="kosong">Belum ada {jenis.nama} yang ditugaskan ke posko kegiatan yang sedang berjalan atau disiapkan.</div>
            )}
            {rinci && <p className="m-0 text-[11.5px] text-muted">*Siap pakai = unit berkondisi baik yang sedang ada di depo aktif (tidak dipinjam).</p>}
          </section>
        </div>

        {/* Peringkat */}
        <section className="panel grid gap-2">
          <div>
            <span className="eyebrow">Per unit kerja</span>
            <h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">{angka(per.length)} unit kerja memiliki</h2>
          </div>
          {!per.length ? <div className="kosong">Belum ada unit kerja yang memiliki {jenis.nama}.</div> : (
            <ol className="m-0 grid list-none gap-1 p-0">
              {per.map((x, i) => {
                const nama = x.u.tipe === "pusat" ? "Depo Pusat Bekasi" : x.u.nama.replace(/^BPBPK /, "");
                const cek = x.r.flags.length > 0;
                const baris = (
                  <>
                    <span className="w-5 text-right text-[11px] text-muted tnum">{i + 1}</span>
                    <span className="grid min-w-0 flex-1 gap-1">
                      <span className="flex items-center gap-2">
                        <b className="truncate text-[12.5px] font-medium">{nama}</b>
                        {rinci && cek && <span className="pil pil-y">Cek</span>}
                      </span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-[#eef1f5]">
                        <i className="block h-full rounded-full bg-blue" style={{ width: `${(x.r.stok / maks) * 100}%` }} />
                      </span>
                    </span>
                    <span className="text-[13px] font-semibold tnum">{angka(x.r.stok)} <small className="font-normal text-muted">unit</small></span>
                  </>
                );
                if (!rinci) {
                  return (
                    <li key={x.u.id}>
                      <Link href={`/depo?u=${x.u.id}`} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-fg no-underline hover:bg-[#f6f8fb]">{baris}</Link>
                    </li>
                  );
                }
                return (
                  <li key={x.u.id}>
                    <details className={`rounded-lg ${cek ? "bg-[#fffaf0]" : ""} open:bg-[#f6f8fb]`}>
                      <summary className="flex cursor-pointer list-none items-center gap-2.5 px-2 py-1.5 [&::-webkit-details-marker]:hidden">
                        {baris}<span className="text-xs text-muted" aria-hidden="true">▾</span>
                      </summary>
                      <div className="grid gap-1.5 px-2 pb-2.5 pl-9 text-[12px]">
                        <div className="flex flex-wrap gap-1 tnum">
                          <span className="pil pil-g">{x.r.baik} baik</span><span className="pil pil-y">{x.r.rr} RR</span><span className="pil pil-r">{x.r.rb} RB</span>
                          {x.r.belum > 0 && <span className="pil pil-n">{x.r.belum} belum terdata</span>}
                        </div>
                        <div className="flex flex-wrap gap-x-4 text-muted tnum">
                          <span>Siap pakai <b className="text-fg">{x.r.siapPakai}</b> unit</span>
                          <span>Di depo <b className="text-fg">{x.r.diDepo}</b> unit</span>
                          <span>Dipinjam <b className="text-fg">{x.r.dipinjam}</b> unit</span>
                        </div>
                        {cek && <div className="text-[#7a4500]"><b>Perlu dicek:</b> {alasanUnik(x.r.flags).join(" · ")}</div>}
                        <Link href={`/depo?u=${x.u.id}`} className="btn btn-link justify-self-start px-0">Lihat detail di Depo →</Link>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          )}
          {!rinci && <p className="m-0 text-[11.5px] text-muted">Tampilan publik: jumlah unit saja.</p>}
        </section>
      </div>
    </div>
  );
}

function Angka({ nilai, label, warn }: { nilai: string; label: string; warn?: boolean }) {
  return (
    <div className="grid min-w-[86px] gap-0.5 rounded-[10px] border border-line bg-card px-3 py-2">
      <b className={`text-[22px] font-bold leading-none tnum ${warn ? "text-[#b36b00]" : "text-navy"}`}>{nilai}</b>
      <span className="text-[11.5px] text-muted">{label}</span>
    </div>
  );
}
