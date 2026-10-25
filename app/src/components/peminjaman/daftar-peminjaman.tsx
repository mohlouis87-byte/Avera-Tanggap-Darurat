import Link from "next/link";
import { BukaDokumen, FormKembali } from "./form-kembali";
import { FormPeminjaman, type DataFormPinjam } from "./form-peminjaman";
import { angka } from "@/lib/format";
import {
  namaKegiatan, STATUS_LABEL, statusTampil, tglPendek, unitPinjam, type Peminjaman,
} from "@/lib/peminjaman";

export type KonteksDaftar = {
  tampilan: "kartu" | "tabel";
  namaJenis: Record<number, string>;
  namaDepo: Record<string, string>;
  namaUnit?: Record<string, string>; // diisi bila daftar lintas unit kerja
  bolehUbah: (unitId: string) => boolean;
  dataForm?: (unitId: string) => DataFormPinjam | undefined; // untuk tombol "Lengkapi" draf
  bukaId?: string;
  hrefBuka: (id: string | null) => string;
};

function Status({ p }: { p: Peminjaman }) {
  const [label, kelas] = STATUS_LABEL[statusTampil(p)];
  return <span className={`pil ${kelas}`}>{label}</span>;
}

function DaftarUnit({ p, k }: { p: Peminjaman; k: KonteksDaftar }) {
  return (
    <div className="flex flex-wrap gap-1">
      {p.items.map((i) => (
        <span key={`${i.depo_id}-${i.jenis_id}`} className="pil pil-b">{k.namaJenis[i.jenis_id] ?? i.jenis_id} · {angka(i.jumlah)} unit</span>
      ))}
    </div>
  );
}

function Detail({ p, k }: { p: Peminjaman; k: KonteksDaftar }) {
  const st = statusTampil(p);
  const edit = k.bolehUbah(p.unit_id);
  const form = edit && k.dataForm ? k.dataForm(p.unit_id) : undefined;
  const baris = (label: string, nilai: React.ReactNode) =>
    nilai ? <div className="grid grid-cols-[150px_1fr] gap-2 border-b border-dashed border-line py-1"><dt className="text-muted">{label}</dt><dd className="m-0">{nilai}</dd></div> : null;
  const pers = p.personil.map((x) => x.personil).filter(Boolean);
  return (
    <div className="grid gap-3 text-[12.5px]">
      <dl className="m-0 grid">
        {k.namaUnit && baris("Dipinjamkan oleh", k.namaUnit[p.unit_id])}
        {baris("Peminjam", p.peminjam)}
        {baris("PIC peminjam", [p.pic, p.no_hp_pic].filter(Boolean).join(" · "))}
        {baris("Untuk kegiatan", namaKegiatan(p) !== "–" ? namaKegiatan(p) : null)}
        {baris("Rujukan kejadian", p.rujukan_kejadian)}
        {baris("Lokasi pemakaian", p.lokasi)}
        {baris("Tanggal pinjam", p.tgl_pinjam && tglPendek(p.tgl_pinjam))}
        {baris("Rencana kembali", p.rencana_kembali && tglPendek(p.rencana_kembali))}
        {baris("Tanggal kembali", p.tgl_kembali && tglPendek(p.tgl_kembali))}
        {baris("No. surat / BAST", p.no_surat)}
        {baris("Dokumen", p.dokumen_path && <BukaDokumen path={p.dokumen_path} />)}
        {baris("Kondisi saat dipinjam", p.kondisi_pinjam)}
        {baris("Kondisi saat kembali", p.kondisi_kembali)}
        {baris("Catatan", p.catatan)}
        {baris("Keterangan asli PDF", p.keterangan_asli && <span className="whitespace-pre-line">{p.keterangan_asli}</span>)}
      </dl>
      <div className="grid gap-1">
        <b className="text-navy">Unit yang dipinjam ({angka(unitPinjam(p))} unit)</b>
        <div className="overflow-x-auto">
          <table className="tabel">
            <thead><tr><th>Jenis</th><th>Dari depo</th><th className="angka">Jumlah (unit)</th>{st === "kembali" && <th className="angka">Kembali rusak (unit)</th>}</tr></thead>
            <tbody>{p.items.map((i) => (
              <tr key={`${i.depo_id}-${i.jenis_id}`}>
                <td>{k.namaJenis[i.jenis_id]}</td><td>{k.namaDepo[i.depo_id] ?? i.depo_id}</td><td className="angka">{angka(i.jumlah)}</td>
                {st === "kembali" && <td className="angka">{(i.kembali_rusak_ringan ?? 0) + (i.kembali_rusak_berat ?? 0) || "–"}</td>}
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
      {p.status !== "perlu_dilengkapi" && (
        <div className="grid gap-1">
          <b className="text-navy">Personil yang ikut ({angka(pers.length)} orang)</b>
          {pers.length ? (
            <ul className="m-0 pl-4">{pers.map((x) => <li key={x!.id}><b>{x!.nama}</b>{x!.peran && ` · ${x!.peran}`}{x!.no_hp && <span className="tnum"> · {x!.no_hp}</span>}</li>)}</ul>
          ) : <span className="text-muted">Tidak ada personil Tim TD yang ikut.</span>}
        </div>
      )}
      {edit && (
        <div className="flex flex-wrap gap-2">
          {(st === "aktif" || st === "telat") && (
            <FormKembali id={p.id} peminjam={p.peminjam} tglPinjam={p.tgl_pinjam} items={p.items} namaJenis={k.namaJenis} namaDepo={k.namaDepo} />
          )}
          {p.status === "perlu_dilengkapi" && (form ? (
            <FormPeminjaman
              data={form} mode="rinci" label="Lengkapi data peminjaman"
              draf={{ id: p.id, peminjam: p.peminjam, keterangan_asli: p.keterangan_asli, catatan: p.catatan, items: p.items.map((i) => ({ depo_id: i.depo_id, jenis_id: i.jenis_id, jumlah: i.jumlah })) }}
            />
          ) : (
            <Link href={`/depo?u=${p.unit_id}&p=dipinjam`} className="btn btn-sm">Lengkapi di halaman Depo →</Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function DaftarPeminjaman({ pinjam, k }: { pinjam: Peminjaman[]; k: KonteksDaftar }) {
  if (!pinjam.length) return <div className="kosong">Tidak ada peminjaman dengan pilihan ini.</div>;

  if (k.tampilan === "kartu") {
    return (
      <div className="grid gap-2">
        {pinjam.map((p) => {
          const buka = k.bukaId === p.id;
          return (
            <article key={p.id} className={`rounded-[10px] border bg-card ${buka ? "border-blue" : "border-line"}`}>
              <Link href={k.hrefBuka(buka ? null : p.id)} scroll={false} aria-expanded={buka} className="grid gap-2 p-3 text-fg no-underline min-[701px]:grid-cols-[1fr_auto_auto_auto] min-[701px]:items-center">
                <span className="grid min-w-0 gap-0.5">
                  <b className="text-[13px]">{p.peminjam}</b>
                  <span className="text-xs text-muted">
                    {namaKegiatan(p)} · {p.lokasi ?? "lokasi belum diisi"}{k.namaUnit && ` · dari ${k.namaUnit[p.unit_id]}`}
                  </span>
                </span>
                <span className="text-right text-[12px] tnum">
                  <b className="text-[14px]">{angka(unitPinjam(p))}</b> unit
                  <small className="block text-muted">{tglPendek(p.tgl_pinjam)}{(p.tgl_kembali ?? p.rencana_kembali) && ` → ${tglPendek(p.tgl_kembali ?? p.rencana_kembali)}`}</small>
                </span>
                <Status p={p} />
                <span className="text-muted" aria-hidden="true">{buka ? "▴" : "▾"}</span>
              </Link>
              <div className="border-t border-line px-3 py-2.5">{buka ? <Detail p={p} k={k} /> : <DaftarUnit p={p} k={k} />}</div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="tabel">
        <thead><tr>
          <th>Peminjam</th><th>Kegiatan</th><th>Lokasi</th>{k.namaUnit && <th>Dari</th>}
          <th>Unit</th><th>Tanggal</th><th>Status</th><th />
        </tr></thead>
        <tbody>
          {pinjam.map((p) => {
            const buka = k.bukaId === p.id;
            return [
              <tr key={p.id}>
                <td><b>{p.peminjam}</b></td><td>{namaKegiatan(p)}</td><td>{p.lokasi ?? "–"}</td>
                {k.namaUnit && <td>{k.namaUnit[p.unit_id]}</td>}
                <td><DaftarUnit p={p} k={k} /><div className="mt-0.5 text-[11px] text-muted tnum">total {angka(unitPinjam(p))} unit</div></td>
                <td className="whitespace-nowrap tnum">{tglPendek(p.tgl_pinjam)}<div className="text-[11px] text-muted">→ {tglPendek(p.tgl_kembali ?? p.rencana_kembali)}</div></td>
                <td><Status p={p} /></td>
                <td><Link href={k.hrefBuka(buka ? null : p.id)} scroll={false} className="btn btn-sm">{buka ? "Tutup" : "Detail"}</Link></td>
              </tr>,
              buka && (
                <tr key={`${p.id}-d`}><td colSpan={k.namaUnit ? 8 : 7} className="bg-[#fbfcfe]"><Detail p={p} k={k} /></td></tr>
              ),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
