import { IkonSarpras } from "@/components/ikon-sarpras";
import { PilihTampilan, type Tampilan } from "@/components/pilih-tampilan";
import { EditInventaris } from "./edit-inventaris";
import { FormMutasi } from "./form-mutasi";
import { Keterangan } from "./panel";
import { angka } from "@/lib/format";
import { alasanUnik, WARNA_KATEGORI, type BarisInventaris, type Depo, type Jenis, type Kategori, type PerJenis } from "@/lib/inventaris";

export const COOKIE_ISI = "avera_tampilan_isi";

type Props = {
  rows: PerJenis[];
  kategori: Kategori[];
  jenis: Jenis[];
  depoUnit: Depo[];
  barisUnit: BarisInventaris[];
  depoPilih: string;
  judulDepo: string;
  tampilan: Tampilan;
  bolehUbah: boolean;
  rinci: boolean;
};

export function IsiDepo(p: Props) {
  const T = (f: (x: PerJenis) => number) => p.rows.reduce((a, x) => a + f(x), 0);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PilihTampilan nama={COOKIE_ISI} nilai={p.tampilan} />
        <div className="flex items-center gap-2">
          {p.bolehUbah ? (
            <FormMutasi depo={p.depoUnit.filter((d) => !d.dihapus_pada)} jenis={p.jenis} baris={p.barisUnit} />
          ) : (
            <span className="pil pil-n">Hanya baca</span>
          )}
        </div>
      </div>

      {p.tampilan === "kartu" ? (
        <>
          {p.rinci && <p className="m-0 text-xs text-muted">RR = rusak ringan · RB = rusak berat · belum = kondisi belum terdata</p>}
          <div className="grid gap-3 min-[1281px]:grid-cols-4 min-[701px]:grid-cols-2">
            {p.kategori.map((kat) => {
              const isi = p.rows.filter((x) => x.jenis.kategori_id === kat.id);
              if (!isi.length) return null;
              return (
                <div key={kat.id} className="relative grid content-start gap-2 overflow-hidden rounded-xl border border-[#e6eaf0] bg-[#f4f6f9] px-3 pt-4 pb-3">
                  <span className="absolute inset-x-0 top-0 h-1" style={{ background: WARNA_KATEGORI[kat.id] }} />
                  <h3 className="m-0 flex items-baseline justify-between gap-2 border-b border-[#dfe4ec] pb-2 text-[13px] font-semibold text-navy">
                    {kat.label}
                    <small className="font-medium text-muted tnum">{angka(isi.reduce((a, x) => a + x.stok, 0))} unit</small>
                  </h3>
                  {isi.map((x) => <KartuJenis key={x.jenis.id} x={x} {...p} />)}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="overflow-x-auto">
          <table className="tabel">
            <caption className="caption-top bg-navy px-3 py-2 text-left text-[12.5px] font-semibold text-white">{p.judulDepo}</caption>
            {p.rinci ? (
              <thead>
                <tr>
                  <th rowSpan={2} className="angka">No</th><th rowSpan={2}>Jenis</th><th rowSpan={2} className="angka">Stok (unit)</th>
                  <th colSpan={2}>Lokasi (unit)</th><th colSpan={3}>Kondisi (unit)</th><th rowSpan={2}>Keterangan</th>
                  {p.bolehUbah && <th rowSpan={2} />}
                </tr>
                <tr><th className="angka">Kantor/Depo</th><th className="angka">Pinjam-Pakai</th><th className="angka">Baik</th><th className="angka">Rusak Ringan</th><th className="angka">Rusak Berat</th></tr>
              </thead>
            ) : (
              <thead><tr><th className="angka">No</th><th>Jenis</th><th className="angka">Jumlah (unit)</th></tr></thead>
            )}
            <tbody>
              {p.rows.map((x, i) => (
                <tr key={x.jenis.id} className={x.flags.length ? "perlu-cek" : ""}>
                  <td className="angka">{i + 1}</td>
                  <td>
                    <span className="inline-flex items-center gap-2"><IkonSarpras ikon={x.jenis.ikon} ukuran="xs" />{x.jenis.nama}</span>
                    {x.flags.length > 0 && <div className="mt-1 text-[11px] text-[#a65f00]">Perlu cek: {alasanUnik(x.flags).join(" · ")}</div>}
                  </td>
                  <td className="angka"><b>{angka(x.stok)}</b></td>
                  {p.rinci && (
                    <>
                      <td className="angka">{angka(x.diDepo)}</td><td className="angka">{angka(x.dipinjam)}</td>
                      <td className="angka">{angka(x.baik)}</td><td className="angka">{angka(x.rr)}</td>
                      <td className="angka">{angka(x.rb)}{x.belum > 0 && <div className="text-[10.5px] text-muted">{x.belum} belum terdata</div>}</td>
                      <td className="max-w-[260px] whitespace-pre-line text-[11.5px]">{x.keterangan.join("\n") || "–"}</td>
                      {p.bolehUbah && <td><EditInventaris jenis={x.jenis} depo={p.depoUnit.filter((d) => !d.dihapus_pada)} baris={p.barisUnit.filter((b) => b.jenis_id === x.jenis.id)} depoAwal={p.depoPilih !== "semua" ? p.depoPilih : undefined} /></td>}
                    </>
                  )}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td /><td>Total</td><td className="angka">{angka(T((x) => x.stok))}</td>
                {p.rinci && (
                  <>
                    <td className="angka">{angka(T((x) => x.diDepo))}</td><td className="angka">{angka(T((x) => x.dipinjam))}</td>
                    <td className="angka">{angka(T((x) => x.baik))}</td><td className="angka">{angka(T((x) => x.rr))}</td><td className="angka">{angka(T((x) => x.rb))}</td>
                    <td />{p.bolehUbah && <td />}
                  </>
                )}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {p.rinci && p.rows.some((x) => x.flags.length) && (
        <p className="catatan catatan-warn m-0">
          Baris bertanda <b>Cek</b> datanya belum konsisten (dari PDF sumber atau angka yang disimpan belum cocok). Tanda hilang setelah operator memeriksa dan menyimpan lewat tombol Edit.
        </p>
      )}
    </div>
  );
}

function KartuJenis({ x, depoUnit, barisUnit, depoPilih, bolehUbah, rinci }: { x: PerJenis } & Props) {
  const nol = x.stok === 0;
  return (
    <article className={`grid gap-1.5 rounded-[10px] border bg-card p-2.5 ${x.flags.length ? "border-[#f1d39a]" : "border-line"} ${nol ? "opacity-60" : ""}`}>
      <div className="flex items-center gap-2">
        <IkonSarpras ikon={x.jenis.ikon} />
        <span className="min-w-0 flex-1 text-[12.5px] font-medium leading-tight">{x.jenis.nama}</span>
      </div>
      <div className="text-[22px] font-extrabold leading-none text-fg tnum">
        {angka(x.stok)} <small className="text-[11.5px] font-medium text-muted">unit</small>
      </div>
      {rinci && (
        <>
          <div className="flex flex-wrap gap-1 tnum">
            <span className="pil pil-g">{x.baik} baik</span>
            <span className="pil pil-y">{x.rr} RR</span>
            <span className="pil pil-r">{x.rb} RB</span>
            {x.belum > 0 && <span className="pil pil-n">{x.belum} belum</span>}
          </div>
          {x.flags.length > 0 && (
            <details className="rounded-lg border border-[#f1d39a] bg-[#fff3dc] px-2 py-1 text-[11px] text-[#7a4500]">
              <summary className="cursor-pointer font-semibold">Cek ▾</summary>
              <ul className="m-0 mt-1 pl-4">{alasanUnik(x.flags).map((f) => <li key={f}>{f}</li>)}</ul>
              {bolehUbah && <span>Perbaiki lewat tombol Edit.</span>}
            </details>
          )}
          <div className="text-[11.5px] text-muted tnum">Di depo {x.diDepo} · Dipinjam {x.dipinjam} (unit)</div>
          {(x.keterangan.length > 0 || bolehUbah) && (
            <div className="flex items-end justify-between gap-2">
              {x.keterangan.length ? <Keterangan teks={x.keterangan.join("\n")} /> : <span />}
              {bolehUbah && (
                <EditInventaris
                  jenis={x.jenis}
                  depo={depoUnit.filter((d) => !d.dihapus_pada)}
                  baris={barisUnit.filter((b) => b.jenis_id === x.jenis.id)}
                  depoAwal={depoPilih !== "semua" ? depoPilih : undefined}
                />
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}
