import Link from "next/link";
import { IkonSarpras } from "@/components/ikon-sarpras";
import { PilihTampilan, type Tampilan } from "@/components/pilih-tampilan";
import { EditInventaris } from "./edit-inventaris";
import { HapusPersonil, TambahPersonil } from "./tim-td";
import { angka } from "@/lib/format";
import {
  alasanUnik, namaDepoPendek, WARNA_KATEGORI,
  type BarisInventaris, type Depo, type Kategori, type PerJenis,
} from "@/lib/inventaris";
import type { Personil } from "@/lib/data/depo";
import { DaftarPeminjaman, type KonteksDaftar } from "@/components/peminjaman/daftar-peminjaman";
import { FormPeminjaman, type DataFormPinjam } from "@/components/peminjaman/form-peminjaman";
import { rinciAktif, type Peminjaman } from "@/lib/peminjaman";

export const COOKIE_PANEL = "avera_tampilan_panel";

export type KonteksPanel = {
  namaUnit: string;
  tampilan: Tampilan;
  tutupHref: string;
  kategori: Kategori[];
  rows: PerJenis[];
  depo: Depo[];
  baris: BarisInventaris[];
  bolehUbah: boolean;
  rinci: boolean;
};

function Cangkang({
  k, eyebrow, judul, cap, tombol, children,
}: { k: KonteksPanel; eyebrow: string; judul: string; cap?: React.ReactNode; tombol?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="panel grid gap-3" aria-label={judul}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="eyebrow">{eyebrow} · {k.namaUnit}</span>
          <h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">{judul}</h2>
          {cap && <span className="text-xs text-muted">{cap}</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PilihTampilan nama={COOKIE_PANEL} nilai={k.tampilan} />
          {tombol}
          <Link href={k.tutupHref} scroll={false} className="btn btn-sm" aria-label="Tutup panel">✕</Link>
        </div>
      </div>
      {children}
    </section>
  );
}

// Kartu dikelompokkan per kategori
function PerKategori({ k, rows, kartu }: { k: KonteksPanel; rows: PerJenis[]; kartu: (x: PerJenis) => React.ReactNode }) {
  return (
    <div className="grid gap-3">
      {k.kategori.map((kat) => {
        const isi = rows.filter((x) => x.jenis.kategori_id === kat.id);
        if (!isi.length) return null;
        return (
          <div key={kat.id} className="grid gap-2">
            <h3 className="m-0 flex items-center gap-2 text-[13px] font-semibold text-navy">
              <span className="size-2.5 rounded-full" style={{ background: WARNA_KATEGORI[kat.id] }} />
              {kat.label}
            </h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-2">{isi.map((x) => <div key={x.jenis.id}>{kartu(x)}</div>)}</div>
          </div>
        );
      })}
    </div>
  );
}

function Kartu({ x, children }: { x: PerJenis; children: React.ReactNode }) {
  return (
    <article className="flex h-full gap-2.5 rounded-[10px] border border-line bg-[#fbfcfe] p-2.5">
      <IkonSarpras ikon={x.jenis.ikon} />
      <div className="grid min-w-0 flex-1 content-start gap-1">
        <b className="text-[12.5px] leading-tight">{x.jenis.nama}</b>
        {children}
      </div>
    </article>
  );
}

const Satuan = ({ children }: { children: React.ReactNode }) => <small className="text-[11px] font-medium text-muted">{children}</small>;

export function PanelUnit({ k }: { k: KonteksPanel }) {
  const rs = k.rows.filter((x) => x.stok > 0);
  const T = (f: (x: PerJenis) => number) => rs.reduce((a, x) => a + f(x), 0);
  return (
    <Cangkang
      k={k} eyebrow="Jumlah unit" judul={`${angka(T((x) => x.stok))} unit dari ${rs.length} jenis`}
      cap={k.rinci ? `${angka(T((x) => x.diDepo))} unit ada di depo · ${angka(T((x) => x.dipinjam))} unit dipinjam` : undefined}
    >
      {!rs.length ? <div className="kosong">Belum ada peralatan atau kendaraan.</div> : k.tampilan === "kartu" ? (
        <PerKategori k={k} rows={rs} kartu={(x) => (
          <Kartu x={x}>
            <div className="text-lg font-bold leading-none text-navy tnum">{angka(x.stok)} <Satuan>unit</Satuan></div>
            {k.rinci && <div className="text-[11.5px] text-muted tnum">di depo {angka(x.diDepo)} · dipinjam {angka(x.dipinjam)}</div>}
          </Kartu>
        )} />
      ) : (
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead><tr>
              <th className="angka">No.</th><th>Jenis</th><th>Kategori</th><th className="angka">Jumlah (unit)</th>
              {k.rinci && <><th className="angka">Di depo (unit)</th><th className="angka">Dipinjam (unit)</th></>}
            </tr></thead>
            <tbody>{rs.map((x, i) => (
              <tr key={x.jenis.id}>
                <td className="angka">{i + 1}</td>
                <td><span className="inline-flex items-center gap-2"><IkonSarpras ikon={x.jenis.ikon} ukuran="xs" />{x.jenis.nama}</span></td>
                <td>{k.kategori.find((c) => c.id === x.jenis.kategori_id)?.label}</td>
                <td className="angka"><b>{angka(x.stok)}</b></td>
                {k.rinci && <><td className="angka">{angka(x.diDepo)}</td><td className="angka">{angka(x.dipinjam)}</td></>}
              </tr>
            ))}</tbody>
            <tfoot><tr>
              <td /><td>Total</td><td /><td className="angka">{angka(T((x) => x.stok))}</td>
              {k.rinci && <><td className="angka">{angka(T((x) => x.diDepo))}</td><td className="angka">{angka(T((x) => x.dipinjam))}</td></>}
            </tr></tfoot>
          </table>
        </div>
      )}
    </Cangkang>
  );
}

export function PanelBaik({ k }: { k: KonteksPanel }) {
  const rs = k.rows.filter((x) => x.stok > 0);
  const T = (f: (x: PerJenis) => number) => rs.reduce((a, x) => a + f(x), 0);
  return (
    <Cangkang
      k={k} eyebrow="Kondisi baik" judul={`${angka(T((x) => x.baik))} unit berkondisi baik`}
      cap={`${T((x) => x.belum) ? `${angka(T((x) => x.belum))} unit belum terdata kondisinya · ` : ""}siap pakai = baik dan sedang ada di depo aktif`}
    >
      {!rs.length ? <div className="kosong">Belum ada peralatan atau kendaraan.</div> : k.tampilan === "kartu" ? (
        <PerKategori k={k} rows={rs} kartu={(x) => (
          <Kartu x={x}>
            <div className="text-lg font-bold leading-none text-[#17703f] tnum">{angka(x.baik)} <Satuan>baik dari {angka(x.stok)} unit</Satuan></div>
            <div className="text-[11.5px] text-muted tnum">siap pakai {angka(x.siapPakai)} unit{x.belum ? ` · ${angka(x.belum)} unit belum terdata` : ""}</div>
          </Kartu>
        )} />
      ) : (
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead><tr><th className="angka">No.</th><th>Jenis</th><th className="angka">Jumlah (unit)</th><th className="angka">Baik (unit)</th><th className="angka">Siap pakai (unit)</th><th className="angka">Belum terdata (unit)</th></tr></thead>
            <tbody>{rs.map((x, i) => (
              <tr key={x.jenis.id}>
                <td className="angka">{i + 1}</td>
                <td><span className="inline-flex items-center gap-2"><IkonSarpras ikon={x.jenis.ikon} ukuran="xs" />{x.jenis.nama}</span></td>
                <td className="angka">{angka(x.stok)}</td><td className="angka"><b>{angka(x.baik)}</b></td>
                <td className="angka">{angka(x.siapPakai)}</td><td className="angka">{x.belum ? angka(x.belum) : "–"}</td>
              </tr>
            ))}</tbody>
            <tfoot><tr><td /><td>Total</td><td className="angka">{angka(T((x) => x.stok))}</td><td className="angka">{angka(T((x) => x.baik))}</td><td className="angka">{angka(T((x) => x.siapPakai))}</td><td className="angka">{angka(T((x) => x.belum))}</td></tr></tfoot>
          </table>
        </div>
      )}
    </Cangkang>
  );
}

function tombolEdit(k: KonteksPanel, x: PerJenis, depoAwal?: string) {
  if (!k.bolehUbah) return null;
  return <EditInventaris jenis={x.jenis} depo={k.depo} baris={x.baris} depoAwal={depoAwal} />;
}

export function PanelRusak({ k }: { k: KonteksPanel }) {
  const rs = k.rows.filter((x) => x.rr + x.rb > 0);
  const rr = rs.reduce((a, x) => a + x.rr, 0);
  const rb = rs.reduce((a, x) => a + x.rb, 0);
  return (
    <Cangkang k={k} eyebrow="Kondisi rusak" judul={`${angka(rr + rb)} unit rusak`} cap={`${angka(rr)} unit rusak ringan · ${angka(rb)} unit rusak berat`}>
      {!rs.length ? <div className="kosong">Tidak ada unit yang tercatat rusak.</div> : k.tampilan === "kartu" ? (
        <PerKategori k={k} rows={rs} kartu={(x) => (
          <Kartu x={x}>
            <div className="text-lg font-bold leading-none text-[#b33030] tnum">{angka(x.rr + x.rb)} <Satuan>rusak dari {angka(x.stok)} unit</Satuan></div>
            <div className="flex flex-wrap gap-1 tnum"><span className="pil pil-y">{x.rr} RR</span><span className="pil pil-r">{x.rb} RB</span></div>
            {x.keterangan.length > 0 && <Keterangan teks={x.keterangan.join("\n")} />}
            {tombolEdit(k, x) && <div>{tombolEdit(k, x)}</div>}
          </Kartu>
        )} />
      ) : (
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead><tr><th className="angka">No.</th><th>Jenis</th><th className="angka">Jumlah (unit)</th><th className="angka">Rusak ringan (unit)</th><th className="angka">Rusak berat (unit)</th><th>Keterangan</th>{k.bolehUbah && <th />}</tr></thead>
            <tbody>{rs.map((x, i) => (
              <tr key={x.jenis.id}>
                <td className="angka">{i + 1}</td>
                <td><span className="inline-flex items-center gap-2"><IkonSarpras ikon={x.jenis.ikon} ukuran="xs" />{x.jenis.nama}</span></td>
                <td className="angka">{angka(x.stok)}</td><td className="angka">{angka(x.rr)}</td><td className="angka">{angka(x.rb)}</td>
                <td className="whitespace-pre-line">{x.keterangan.join("\n") || "–"}</td>
                {k.bolehUbah && <td>{tombolEdit(k, x)}</td>}
              </tr>
            ))}</tbody>
            <tfoot><tr><td /><td>Total</td><td /><td className="angka">{angka(rr)}</td><td className="angka">{angka(rb)}</td><td />{k.bolehUbah && <td />}</tr></tfoot>
          </table>
        </div>
      )}
    </Cangkang>
  );
}

export function Keterangan({ teks }: { teks: string }) {
  return (
    <details className="text-[11.5px]">
      <summary className="cursor-pointer text-blue">Keterangan</summary>
      <p className="m-0 mt-1 whitespace-pre-line text-[#3a4458]">{teks}</p>
    </details>
  );
}

export function PanelCek({ k }: { k: KonteksPanel }) {
  const bs = k.baris.filter((b) => b.flags.length > 0);
  const jenisOf = (id: number) => k.rows.find((x) => x.jenis.id === id)!;
  const depoOf = (id: string) => namaDepoPendek(k.depo.find((d) => d.id === id)?.nama ?? id);
  return (
    <Cangkang
      k={k} eyebrow="Perlu dicek" judul={bs.length ? `${bs.length} baris data perlu dicek` : "Tidak ada data yang perlu dicek"}
      cap={`Data yang angkanya belum cocok satu sama lain.${k.bolehUbah ? " Perbaiki lewat tombol Edit." : ""}`}
    >
      {!bs.length ? <div className="kosong">Semua data unit kerja ini sudah konsisten.</div> : k.tampilan === "kartu" ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-2">
          {bs.map((b) => {
            const x = jenisOf(b.jenis_id);
            return (
              <article key={b.depo_id + b.jenis_id} className="flex gap-2.5 rounded-[10px] border border-[#f1d39a] bg-[#fffaf0] p-2.5">
                <IkonSarpras ikon={x.jenis.ikon} />
                <div className="grid min-w-0 flex-1 content-start gap-1">
                  <b className="text-[12.5px]">{x.jenis.nama}</b>
                  <span className="text-[11.5px] text-muted">{depoOf(b.depo_id)}</span>
                  <span className="text-[11.5px] text-muted tnum">stok {b.stok} · di depo {b.di_depo} · dipinjam {b.dipinjam} · baik {b.baik} · RR {b.rusak_ringan} · RB {b.rusak_berat} (unit)</span>
                  <ul className="m-0 pl-4 text-[11.5px] text-[#7a4500]">{alasanUnik(b.flags).map((f) => <li key={f}>{f}</li>)}</ul>
                  {k.bolehUbah && <div>{tombolEdit(k, x, b.depo_id)}</div>}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead><tr><th>Jenis</th><th>Depo</th><th className="angka">Stok (unit)</th><th className="angka">Di depo (unit)</th><th className="angka">Dipinjam (unit)</th><th>Yang perlu dicek</th>{k.bolehUbah && <th />}</tr></thead>
            <tbody>{bs.map((b) => {
              const x = jenisOf(b.jenis_id);
              return (
                <tr key={b.depo_id + b.jenis_id}>
                  <td><span className="inline-flex items-center gap-2"><IkonSarpras ikon={x.jenis.ikon} ukuran="xs" /><b>{x.jenis.nama}</b></span></td>
                  <td>{depoOf(b.depo_id)}</td>
                  <td className="angka">{angka(b.stok)}</td><td className="angka">{angka(b.di_depo)}</td><td className="angka">{angka(b.dipinjam)}</td>
                  <td><ul className="m-0 pl-4">{alasanUnik(b.flags).map((f) => <li key={f}>{f}</li>)}</ul></td>
                  {k.bolehUbah && <td>{tombolEdit(k, x, b.depo_id)}</td>}
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      )}
    </Cangkang>
  );
}

export function PanelDipinjam({
  k, pinjam, form, daftar,
}: { k: KonteksPanel; pinjam: Peminjaman[]; form?: DataFormPinjam; daftar: KonteksDaftar }) {
  const tercatat = pinjam.filter((p) => p.status !== "perlu_dilengkapi");
  const draf = pinjam.filter((p) => p.status === "perlu_dilengkapi");
  const totalDipinjam = k.rows.reduce((a, x) => a + x.dipinjam, 0);
  // Belum dirinci = angka dipinjam di inventaris − unit pada peminjaman aktif
  const sudah = rinciAktif(pinjam);
  const belum = k.baris
    .filter((b) => (b.dipinjam ?? 0) > 0)
    .map((b) => ({ b, n: (b.dipinjam ?? 0) - (sudah.get(`${b.depo_id}|${b.jenis_id}`) ?? 0), x: k.rows.find((r) => r.jenis.id === b.jenis_id)! }))
    .filter((r) => r.n > 0);
  const belumN = belum.reduce((a, r) => a + r.n, 0);
  const drafUntuk = (depo: string, jenis: number) => draf.filter((p) => p.items.some((i) => i.depo_id === depo && i.jenis_id === jenis));

  return (
    <Cangkang
      k={k} eyebrow="Peminjaman" judul={`${angka(totalDipinjam)} unit sedang dipinjam`}
      cap={`${angka(totalDipinjam - belumN)} unit tercatat rinci${belumN ? ` · ${angka(belumN)} unit belum dirinci (dari data impor PDF)` : ""}`}
      tombol={<>
        {form && <FormPeminjaman data={form} mode="baru" label="+ Catat peminjaman" />}
        <Link href={`/peminjaman?st=semua${form ? `&u=${form.unitId}` : ""}`} className="btn btn-sm">Rekap →</Link>
      </>}
    >
      {tercatat.length ? <DaftarPeminjaman pinjam={tercatat} k={daftar} /> : (
        <div className="kosong">Belum ada peminjaman yang dirinci.{form ? " Catat peminjaman baru, atau lengkapi/rinci angka dari PDF di bawah." : ""}</div>
      )}
      {belum.length > 0 && (
        <details open={!tercatat.length} className="grid gap-2">
          <summary className="cursor-pointer text-[13px] font-semibold text-navy">
            Belum dirinci: {angka(belumN)} unit di {belum.length} baris <small className="font-normal text-muted">(angka dari PDF, keterangan asli ditampilkan)</small>
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="tabel">
              <thead><tr><th>Jenis</th><th>Depo</th><th className="angka">Belum dirinci (unit)</th><th>Keterangan dari PDF</th><th>Draf dari PDF</th>{form && <th />}</tr></thead>
              <tbody>{belum.map(({ b, n, x }) => {
                const ds = drafUntuk(b.depo_id, b.jenis_id);
                return (
                  <tr key={b.depo_id + b.jenis_id}>
                    <td><span className="inline-flex items-center gap-2"><IkonSarpras ikon={x.jenis.ikon} ukuran="xs" />{x.jenis.nama}</span></td>
                    <td>{namaDepoPendek(k.depo.find((d) => d.id === b.depo_id)?.nama ?? b.depo_id)}</td>
                    <td className="angka">{angka(n)}</td>
                    <td className="whitespace-pre-line text-[11.5px]">{b.keterangan ?? "–"}</td>
                    <td className="text-[11.5px]">
                      {ds.length ? ds.map((p) => (
                        <div key={p.id} className="flex flex-wrap items-center gap-1.5 py-0.5">
                          <span>{p.peminjam} · {angka(p.items.reduce((a, i) => a + i.jumlah, 0))} unit</span>
                          {form && (
                            <FormPeminjaman
                              data={form} mode="rinci" label="Lengkapi" kelasTombol="btn btn-sm"
                              draf={{ id: p.id, peminjam: p.peminjam, keterangan_asli: p.keterangan_asli, catatan: p.catatan, items: p.items.map((i) => ({ depo_id: i.depo_id, jenis_id: i.jenis_id, jumlah: i.jumlah })) }}
                            />
                          )}
                        </div>
                      )) : <span className="text-muted">–</span>}
                    </td>
                    {form && (
                      <td>
                        <FormPeminjaman data={form} mode="rinci" label="Rinci" kelasTombol="btn btn-sm" awal={{ depo_id: b.depo_id, jenis_id: b.jenis_id, jumlah: n }} />
                      </td>
                    )}
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
          <p className="m-0 mt-2 text-xs text-muted">
            <b>Lengkapi</b> = isi data peminjaman dari draf yang sudah dibaca dari keterangan PDF. <b>Rinci</b> = buat catatan peminjaman baru dari angka PDF. Keduanya tidak mengurangi stok lagi.
          </p>
        </details>
      )}
    </Cangkang>
  );
}

export function PanelTim({
  k, unitId, tim, posko,
}: { k: KonteksPanel; unitId: string; tim: Personil[]; posko: { kegiatan: string; posko: number; orang: number } | null }) {
  return (
    <section className="panel grid gap-3" aria-label="Tim tanggap darurat">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="eyebrow">Tim tanggap darurat · {k.namaUnit}</span>
          <h2 className="m-0 mt-0.5 text-[17px] font-semibold text-navy">{tim.length ? `${tim.length} orang dalam tim` : "Daftar tim belum diisi"}</h2>
          <span className="text-xs text-muted">
            {posko ? `Saat ${posko.kegiatan}: ${angka(posko.orang)} orang bertugas di ${angka(posko.posko)} posko (dari laporan PDF).` : "Belum ada posko kegiatan untuk unit kerja ini."}
          </span>
        </div>
        <Link href={k.tutupHref} scroll={false} className="btn btn-sm" aria-label="Tutup panel">✕</Link>
      </div>
      {tim.length ? (
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead><tr><th className="angka">No.</th><th>Nama</th><th>Jabatan / peran</th><th>Keahlian</th><th>No. HP</th>{k.bolehUbah && <th />}</tr></thead>
            <tbody>{tim.map((p, i) => (
              <tr key={p.id}>
                <td className="angka">{i + 1}</td><td><b>{p.nama}</b></td><td>{p.peran ?? "–"}</td><td>{p.keahlian ?? "–"}</td>
                <td className="tnum">{p.no_hp ?? "–"}</td>
                {k.bolehUbah && <td><HapusPersonil id={p.id} nama={p.nama} /></td>}
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <div className="kosong">Belum ada anggota tim yang dicatat.</div>
      )}
      {k.bolehUbah && <TambahPersonil unitId={unitId} />}
    </section>
  );
}
