import type { Metadata } from "next";
import Link from "next/link";
import { HalamanMenu, JudulHalaman } from "@/components/halaman";
import { IkonSarpras } from "@/components/ikon-sarpras";
import { muatInventaris } from "@/lib/data/depo";
import { angka } from "@/lib/format";
import { alasanUnik, namaDepoPendek, namaUnit } from "@/lib/inventaris";
import { LABEL_SUMBER_KOORDINAT } from "@/lib/koordinat";
import { createClient } from "@/lib/supabase/server";
import type { Sesi } from "@/lib/sesi";

export const metadata: Metadata = { title: "Cek Data" };

type Param = { u?: string };
// Batas kasar wilayah Indonesia (sama dengan validasi form)
const diIndonesia = (lat: number, lng: number) => lat >= -11.5 && lat <= 6.5 && lng >= 94 && lng <= 141.5;

export default function Halaman(props: PageProps<"/cek-data">) {
  return (
    <HalamanMenu id="cek">
      {(sesi) => <CekData sesi={sesi} searchParams={props.searchParams} />}
    </HalamanMenu>
  );
}

async function CekData({ sesi, searchParams }: { sesi: Sesi; searchParams: PageProps<"/cek-data">["searchParams"] }) {
  const sp = (await searchParams) as Param;
  const db = await createClient();
  const [data, { data: poskoRaw }, { data: drafRaw }] = await Promise.all([
    muatInventaris(sesi),
    db.from("posko").select("id, nama, unit_id, provinsi, lat, lng, sumber_koordinat, flags, kegiatan:kegiatan_id(nama)"),
    db.from("peminjaman").select("unit_id, items:peminjaman_item(jumlah)").eq("status", "perlu_dilengkapi"),
  ]);
  const unitFilter = data.unitKerja.some((u) => u.id === sp.u) ? sp.u : undefined;
  const unitMap = new Map(data.unitKerja.map((u) => [u.id, u]));
  const depoMap = new Map(data.depo.map((d) => [d.id, d]));
  const jenisMap = new Map(data.jenis.map((j) => [j.id, j]));
  const nUnit = (id: string) => (unitMap.get(id) ? namaUnit(unitMap.get(id)!) : id);
  const cocok = (unit: string) => !unitFilter || unit === unitFilter;

  // 1. Inventaris bertanda
  const inv = data.baris
    .filter((b) => b.flags.length && depoMap.get(b.depo_id) && !depoMap.get(b.depo_id)!.dihapus_pada)
    .map((b) => ({ b, unit: depoMap.get(b.depo_id)!.unit_id }))
    .sort((a, b) => nUnit(a.unit).localeCompare(nUnit(b.unit)) || a.b.jenis_id - b.b.jenis_id);
  const unitTerdampak = new Set(inv.map((x) => x.unit));

  // 2. Posko: tanda PDF + pemeriksaan otomatis koordinat
  type P = { id: string; nama: string; unit_id: string; provinsi: string | null; lat: number | null; lng: number | null; sumber_koordinat: string | null; flags: string[]; kegiatan: { nama: string } | null };
  const posko = (poskoRaw ?? []) as unknown as P[];
  const kunci = (p: P) => (p.lat !== null && p.lng !== null ? `${p.lat.toFixed(5)},${p.lng.toFixed(5)}` : "");
  const kembar = new Map<string, P[]>();
  posko.forEach((p) => { const k = kunci(p); if (k) kembar.set(k, [...(kembar.get(k) ?? []), p]); });
  const poskoCek = posko.map((p) => {
    const alasan = [...p.flags];
    if (p.lat === null || p.lng === null) alasan.push("Koordinat belum diisi");
    else {
      if (!diIndonesia(p.lat, p.lng)) alasan.push("Koordinat di luar wilayah Indonesia");
      const sama = (kembar.get(kunci(p)) ?? []).filter((x) => x.id !== p.id);
      if (sama.length && !p.flags.some((f) => /sama persis/i.test(f))) alasan.push(`Koordinat sama persis dengan ${sama.map((x) => x.nama).join(", ")}`);
      if (p.sumber_koordinat === "perkiraan_desa") alasan.push("Koordinat masih perkiraan (titik tengah desa)");
    }
    return { p, alasan };
  }).filter((x) => x.alasan.length);

  // 3. Depo: koordinat kosong / perkiraan
  const depoCek = data.depo.filter((d) => !d.dihapus_pada && (d.lat === null || d.lng === null || d.sumber_koordinat === "perkiraan_desa"));

  // 4. Draf peminjaman per unit
  const draf = new Map<string, { catatan: number; unit: number }>();
  for (const r of (drafRaw ?? []) as unknown as { unit_id: string; items: { jumlah: number }[] }[]) {
    const x = draf.get(r.unit_id) ?? { catatan: 0, unit: 0 };
    x.catatan++; x.unit += r.items.reduce((a, i) => a + i.jumlah, 0);
    draf.set(r.unit_id, x);
  }
  const drafTotal = [...draf.values()].reduce((a, x) => a + x.catatan, 0);

  const invT = inv.filter((x) => cocok(x.unit));
  const poskoT = poskoCek.filter((x) => cocok(x.p.unit_id));
  const depoT = depoCek.filter((d) => cocok(d.unit_id));
  const drafT = [...draf.entries()].filter(([u]) => cocok(u)).sort((a, b) => b[1].catatan - a[1].catatan);

  return (
    <>
      <JudulHalaman id="cek" sub="Data yang perlu diverifikasi. Data impor PDF yang tidak konsisten disimpan apa adanya dan diberi tanda di sini, tidak dibetulkan diam-diam." />
      <div className="grid gap-3">
        <section className="grid gap-3 min-[521px]:grid-cols-2 min-[1001px]:grid-cols-5">
          <Angka n={inv.length} label="baris inventaris perlu cek" sub={`dari ${angka(data.baris.length)} baris`} warn={inv.length > 0} />
          <Angka n={unitTerdampak.size} label="unit kerja terdampak" sub={`dari ${angka(data.unitKerja.length)} unit kerja`} />
          <Angka n={poskoCek.length} label="posko perlu verifikasi" sub="koordinat / data" warn={poskoCek.length > 0} />
          <Angka n={depoCek.length} label="depo tanpa koordinat pasti" sub="kosong / perkiraan" />
          <Angka n={drafTotal} label="draf peminjaman" sub="dari PDF, perlu dilengkapi" />
        </section>

        <form method="get" className="flex flex-wrap items-end gap-2">
          <label className="fg">Saring unit kerja
            <select name="u" defaultValue={unitFilter ?? ""}>
              <option value="">Semua unit kerja</option>
              {data.unitKerja.map((u) => <option key={u.id} value={u.id}>{namaUnit(u)}</option>)}
            </select>
          </label>
          <button type="submit" className="btn">Terapkan</button>
        </form>

        <Bagian judul="Inventaris perlu dicek" n={invT.length} satuan="baris" sub="Perbaiki lewat tombol Edit di halaman Depo; tanda hilang setelah operator menyimpan.">
          {invT.length ? (
            <div className="overflow-x-auto">
              <table className="tabel">
                <thead><tr><th>Unit kerja</th><th>Depo</th><th>Jenis</th><th className="angka">Stok (unit)</th><th className="angka">Di depo (unit)</th><th className="angka">Dipinjam (unit)</th><th className="angka">Baik + RR + RB (unit)</th><th>Yang perlu dicek</th><th /></tr></thead>
                <tbody>{invT.map(({ b, unit }) => (
                  <tr key={b.depo_id + b.jenis_id}>
                    <td>{nUnit(unit)}</td>
                    <td>{namaDepoPendek(depoMap.get(b.depo_id)?.nama ?? b.depo_id)}</td>
                    <td><span className="inline-flex items-center gap-1.5"><IkonSarpras ikon={jenisMap.get(b.jenis_id)?.ikon ?? null} ukuran="xs" />{jenisMap.get(b.jenis_id)?.nama}</span></td>
                    <td className="angka">{angka(b.stok)}</td><td className="angka">{angka(b.di_depo)}</td><td className="angka">{angka(b.dipinjam)}</td>
                    <td className="angka">{angka((b.baik ?? 0) + (b.rusak_ringan ?? 0) + (b.rusak_berat ?? 0))}</td>
                    <td><ul className="m-0 pl-4 text-[12px]">{alasanUnik(b.flags).map((f) => <li key={f}>{f}</li>)}</ul></td>
                    <td><Link href={`/depo?u=${unit}&p=cek`} className="btn btn-sm">Buka</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="kosong">Tidak ada baris inventaris yang perlu dicek.</div>}
        </Bagian>

        <Bagian judul="Posko perlu verifikasi" n={poskoT.length} satuan="posko" sub="Tanda dari PDF ditambah pemeriksaan otomatis koordinat (kosong, kembar, di luar Indonesia, perkiraan).">
          {poskoT.length ? (
            <div className="overflow-x-auto">
              <table className="tabel">
                <thead><tr><th>Unit kerja</th><th>Kegiatan</th><th>Posko</th><th>Koordinat</th><th>Yang perlu dicek</th><th /></tr></thead>
                <tbody>{poskoT.map(({ p, alasan }) => (
                  <tr key={p.id}>
                    <td>{nUnit(p.unit_id)}</td><td>{p.kegiatan?.nama}</td><td><b>{p.nama}</b><div className="text-[11px] text-muted">{p.provinsi}</div></td>
                    <td className="tnum">{p.lat !== null && p.lng !== null ? `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` : "–"}{p.sumber_koordinat && <div className="text-[11px] text-muted">{LABEL_SUMBER_KOORDINAT[p.sumber_koordinat] ?? p.sumber_koordinat}</div>}</td>
                    <td><ul className="m-0 pl-4 text-[12px]">{alasan.map((a) => <li key={a}>{a}</li>)}</ul></td>
                    <td><Link href={`/kegiatan/posko/${p.id}`} className="btn btn-sm">Buka</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="kosong">Tidak ada posko yang perlu diverifikasi.</div>}
        </Bagian>

        <Bagian judul="Depo tanpa koordinat pasti" n={depoT.length} satuan="depo" sub="Koordinat kosong atau masih perkiraan (titik tengah desa). Perbaiki di Depo → Kelola Depo.">
          {depoT.length ? (
            <div className="overflow-x-auto">
              <table className="tabel">
                <thead><tr><th>Unit kerja</th><th>Depo</th><th>Masalah</th><th /></tr></thead>
                <tbody>{depoT.map((d) => (
                  <tr key={d.id}>
                    <td>{nUnit(d.unit_id)}</td><td>{d.nama}</td>
                    <td>{d.lat === null ? "Koordinat belum diisi" : "Koordinat masih perkiraan (titik tengah desa)"}</td>
                    <td><Link href={`/depo?u=${d.unit_id}&t=kelola`} className="btn btn-sm">Buka</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <div className="kosong">Semua depo aktif sudah berkoordinat pasti.</div>}
        </Bagian>

        <Bagian judul="Draf peminjaman belum dilengkapi" n={drafT.reduce((a, [, x]) => a + x.catatan, 0)} satuan="catatan" sub="Dibuat dari keterangan pinjam-pakai di PDF. Lengkapi peminjam, kegiatan, tanggal, dan dokumen lewat menu Peminjaman.">
          {drafT.length ? (
            <div className="overflow-x-auto">
              <table className="tabel">
                <thead><tr><th>Unit kerja</th><th className="angka">Draf (catatan)</th><th className="angka">Unit (unit)</th><th /></tr></thead>
                <tbody>{drafT.map(([u, x]) => (
                  <tr key={u}>
                    <td>{nUnit(u)}</td><td className="angka">{angka(x.catatan)}</td><td className="angka">{angka(x.unit)}</td>
                    <td><Link href={`/peminjaman?st=perlu_dilengkapi&u=${u}`} className="btn btn-sm">Buka</Link></td>
                  </tr>
                ))}</tbody>
                <tbody><tr className="total"><td>Total</td><td className="angka">{angka(drafT.reduce((a, [, x]) => a + x.catatan, 0))}</td><td className="angka">{angka(drafT.reduce((a, [, x]) => a + x.unit, 0))}</td><td /></tr></tbody>
              </table>
            </div>
          ) : <div className="kosong">Tidak ada draf peminjaman yang perlu dilengkapi.</div>}
        </Bagian>
      </div>
    </>
  );
}

function Angka({ n, label, sub, warn }: { n: number; label: string; sub?: string; warn?: boolean }) {
  return (
    <div className="grid gap-0.5 rounded-xl border border-line bg-card px-4 py-3">
      <b className={`text-[28px] font-bold leading-none tnum ${warn ? "text-[#b36b00]" : "text-navy"}`}>{angka(n)}</b>
      <span className="text-[12px] font-medium">{label}</span>
      {sub && <span className="text-[11px] text-muted">{sub}</span>}
    </div>
  );
}

function Bagian({ judul, n, satuan, sub, children }: { judul: string; n: number; satuan: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="panel grid gap-2">
      <div>
        <h2 className="m-0 text-[17px] font-semibold text-navy">{judul} <small className="font-normal text-muted">· {angka(n)} {satuan}</small></h2>
        <span className="text-xs text-muted">{sub}</span>
      </div>
      {children}
    </section>
  );
}
