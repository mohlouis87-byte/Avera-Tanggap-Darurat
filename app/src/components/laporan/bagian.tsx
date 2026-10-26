import { GrafikHarian, GrafikTren } from "@/components/beranda/grafik";
import { DeretHarian, labelH, susunDeret } from "@/components/deret-harian";
import { IkonSarpras } from "@/components/ikon-sarpras";
import { PetaTitik } from "@/components/peta-titik";
import { TabelUnduh, type Sel } from "./tombol";
import { angka, tanggal } from "@/lib/format";
import {
  briefNotes, statistik, totalPosko, unitPosko, type DataLaporanInventaris, type DataLaporanKegiatan, type PoskoLaporan,
} from "@/lib/laporan";

// Satu "halaman" laporan: di layar tampil sebagai panel, saat dicetak menjadi halaman 16:9 sendiri.
export function Halaman({ judul, sub, aksi, children, padat }: { judul: string; sub?: string; aksi?: React.ReactNode; children: React.ReactNode; padat?: boolean }) {
  return (
    <section className={`hal panel grid content-start gap-3 ${padat ? "hal-padat" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-orange pb-2">
        <div>
          <h2 className="m-0 text-[18px] font-semibold text-navy">{judul}</h2>
          {sub && <span className="text-xs text-muted">{sub}</span>}
        </div>
        {aksi}
      </div>
      {children}
    </section>
  );
}

const namaBerkas = (d: { cakupan: { nama: string | null } }, bagian: string) => `${bagian}${d.cakupan.nama ? ` - ${d.cakupan.nama}` : ""}`;

// ===== Laporan akhir kegiatan =====

export function BriefNotes({ d }: { d: DataLaporanKegiatan }) {
  const notes = briefNotes(d);
  const st = statistik(d);
  const pdf = d.kegiatan.ringkasan_pdf;
  return (
    <Halaman judul="Brief Notes" sub={d.kegiatan.nama}>
      {notes.length ? (
        <ol className="m-0 grid gap-2 pl-5 text-[14px] leading-relaxed">{notes.map((n) => <li key={n}>{n}</li>)}</ol>
      ) : <div className="kosong">Belum ada data posko untuk kegiatan ini.</div>}
      {!d.cakupan.unit_id && pdf?.brief_unit && pdf.brief_unit !== st.unit && (
        <p className="catatan catatan-warn m-0">
          Dihitung dari data posko: {angka(st.unit)} unit & {angka(st.personil)} orang personil. Ringkasan PDF menyebut {angka(pdf.brief_unit)} unit & {angka(pdf.brief_personil ?? 0)} orang personil. Selisih ini berasal dari halaman dokumentasi vs tabel rekap di PDF dan perlu dicek PPK.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 min-[901px]:grid-cols-5 print:grid-cols-5">
        {[[st.posko, `posko di ${angka(st.provinsi.length)} provinsi`], [st.unit, "unit diturunkan"], [st.personil, "orang personil"], [st.pemanfaat, "orang pemanfaat"],
          [d.harian.length ? Math.max(...d.harian.map((h) => h.jumlah)) : 0, "orang, puncak harian"]].map(([n, l]) => (
          <div key={l as string} className="grid gap-0.5 rounded-[10px] border border-line px-3 py-2">
            <b className="text-[24px] font-bold leading-none text-navy tnum">{angka(n as number)}</b>
            <span className="text-[11.5px] text-muted">{l}</span>
          </div>
        ))}
      </div>
    </Halaman>
  );
}

export function RekapHarian({ d }: { d: DataLaporanKegiatan }) {
  if (!d.harian.length) return null;
  const deret = susunDeret(d.harian, d.kegiatan.harian_mulai, d.kegiatan.selesai, d.kegiatan.hari_h);
  return (
    <Halaman judul="Rekapitulasi Pengguna per Hari" sub="Jumlah pemanfaat per hari (orang)"
      aksi={<TabelUnduh kolom={["Tanggal", "Hari", "Pemanfaat (orang)"]} baris={deret.map((x) => [x.tgl, labelH(x.h), x.jumlah])} namaBerkas={namaBerkas(d, "Pemanfaat harian")} />}>
      <DeretHarian deret={deret} />
      <GrafikHarian data={deret.map((x) => ({ label: labelH(x.h), tgl: tanggal(x.tgl), jumlah: x.jumlah }))} labelHariH={d.kegiatan.hari_h ? "H" : undefined} />
    </Halaman>
  );
}

export function Tren({ d }: { d: DataLaporanKegiatan }) {
  if (!d.tren.length) return null;
  const kolom = ["Keterangan", ...d.tren.map((t) => String(t.tahun))];
  const baris: Sel[][] = ([["Lokasi (posko)", "lokasi"], ["Provinsi", "provinsi"], ["Durasi", "durasi"], ["Pemanfaat (orang)", "pemanfaat"], ["Unit sarana (unit)", "unit"], ["Personil (orang)", "personil"], ["Puncak harian", "puncak"]] as const)
    .map(([l, k]) => [l, ...d.tren.map((t) => t[k] as Sel)]);
  return (
    <Halaman judul={`Tren ${d.kegiatan.jenis} ${d.tren[0].tahun}–${d.tren[d.tren.length - 1].tahun}`} aksi={<TabelUnduh kolom={kolom} baris={baris} namaBerkas={namaBerkas(d, "Tren")} />}>
      <div className="grid items-start gap-3 min-[1001px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] print:grid-cols-2">
        <GrafikTren data={d.tren.map((t) => ({ tahun: t.tahun, pemanfaat: t.pemanfaat, lokasi: t.lokasi }))} />
        <table className="tabel">
          <thead><tr>{kolom.map((k, i) => <th key={k} className={i ? "angka" : ""}>{k}</th>)}</tr></thead>
          <tbody>{baris.map((r) => <tr key={String(r[0])}>{r.map((c, i) => <td key={i} className={typeof c === "number" ? "angka" : ""}>{typeof c === "number" ? angka(c) : c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </Halaman>
  );
}

export function PetaLokasi({ d }: { d: DataLaporanKegiatan }) {
  const titik = d.posko.filter((p) => p.lat !== null && p.lng !== null).map((p) => ({
    // titik ukuran tetap seperti di Beranda (tidak membesar menurut jumlah pemanfaat)
    id: p.id, nama: p.nama, sub: p.provinsi, lat: p.lat!, lng: p.lng!, nilai: totalPosko(p), satuan: "orang pemanfaat", warna: "#c8452f", jari: 4.5, ikutSkala: false,
  }));
  if (!titik.length) return null;
  return (
    <Halaman judul="Peta Titik Lokasi" sub={`${angka(titik.length)} posko berkoordinat`}>
      <PetaTitik titik={titik} tinggi={480} judulSkala="Lokasi posko"
        catatan={<span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-[#c8452f]" />Posko · arahkan kursor ke titik untuk jumlah pemanfaat (orang)</span>} />
    </Halaman>
  );
}

export function DukunganProvinsi({ d }: { d: DataLaporanKegiatan }) {
  const jenisDipakai = d.jenisSarpras.filter((j) => d.posko.some((p) => p.armada[j.id]));
  const prov = [...new Set(d.posko.map((p) => p.provinsi))].sort();
  const sel = (pv: string, j: number) => d.posko.filter((p) => p.provinsi === pv).reduce((a, p) => a + (p.armada[j] ?? 0), 0);
  const kolom = ["No", "Provinsi", "Posko", ...jenisDipakai.map((j) => `${j.nama} (unit)`), "Total (unit)"];
  const baris: Sel[][] = prov.map((pv, i) => {
    const ps = d.posko.filter((p) => p.provinsi === pv);
    return [i + 1, pv, ps.length, ...jenisDipakai.map((j) => sel(pv, j.id) || null), ps.reduce((a, p) => a + unitPosko(p), 0)];
  });
  if (!prov.length) return null;
  return (
    <Halaman judul="Dukungan Sarpras per Provinsi" sub="Satuan: unit (kecuali kolom Posko)" padat aksi={<TabelUnduh kolom={kolom} baris={baris} namaBerkas={namaBerkas(d, "Dukungan per provinsi")} />}>
      <div className="overflow-x-auto">
        <table className="tabel">
          <thead><tr>{kolom.map((k, i) => <th key={k} className={i > 1 ? "angka" : ""}>{i > 2 && i < kolom.length - 1 ? <span className="inline-flex items-center gap-1"><IkonSarpras ikon={jenisDipakai[i - 3].ikon} ukuran="xs" />{jenisDipakai[i - 3].nama}</span> : k}</th>)}</tr></thead>
          <tbody>{baris.map((r) => <tr key={String(r[1])}>{r.map((c, i) => <td key={i} className={i > 1 || i === 0 ? "angka" : ""}>{c === null ? "" : typeof c === "number" ? angka(c) : c}</td>)}</tr>)}</tbody>
          <tbody><tr className="total"><td /><td>Total</td><td className="angka">{angka(d.posko.length)}</td>{jenisDipakai.map((j) => <td key={j.id} className="angka">{angka(d.posko.reduce((a, p) => a + (p.armada[j.id] ?? 0), 0))}</td>)}<td className="angka">{angka(d.posko.reduce((a, p) => a + unitPosko(p), 0))}</td></tr></tbody>
        </table>
      </div>
    </Halaman>
  );
}

export function RekapTitik({ d }: { d: DataLaporanKegiatan }) {
  const jenisDipakai = d.jenisSarpras.filter((j) => d.posko.some((p) => p.armada[j.id]));
  const kolom = ["No", "Provinsi", "Titik", ...jenisDipakai.map((j) => `${j.nama} (unit)`), "Personil (orang)", "Pria (orang)", "Wanita (orang)", "Pemanfaat (orang)", "Unit kerja"];
  const baris: Sel[][] = d.posko.map((p, i) => [i + 1, p.provinsi, p.nama, ...jenisDipakai.map((j) => p.armada[j.id] ?? null), p.personil, p.pria, p.wanita, totalPosko(p), p.unit_nama]);
  if (!d.posko.length) return null;
  const st = statistik(d);
  return (
    <Halaman judul="Rekapitulasi Titik Dukungan" sub="Kolom jenis dalam satuan unit" padat aksi={<TabelUnduh kolom={kolom} baris={baris} namaBerkas={namaBerkas(d, "Rekap titik dukungan")} />}>
      <div className="overflow-x-auto">
        <table className="tabel tabel-rapat">
          <thead><tr>{kolom.map((k, i) => <th key={k} className={i > 2 && i < kolom.length - 1 || i === 0 ? "angka" : ""}>{k.replace(" (unit)", "")}</th>)}</tr></thead>
          <tbody>{baris.map((r) => <tr key={String(r[0])}>{r.map((c, i) => <td key={i} className={typeof c === "number" ? "angka" : ""}>{c === null ? "" : typeof c === "number" ? angka(c) : c}</td>)}</tr>)}</tbody>
          <tbody><tr className="total"><td /><td /><td>Total</td>{jenisDipakai.map((j) => <td key={j.id} className="angka">{angka(d.posko.reduce((a, p) => a + (p.armada[j.id] ?? 0), 0))}</td>)}
            <td className="angka">{angka(st.personil)}</td><td className="angka">{angka(d.posko.reduce((a, p) => a + p.pria, 0))}</td><td className="angka">{angka(d.posko.reduce((a, p) => a + p.wanita, 0))}</td><td className="angka">{angka(st.pemanfaat)}</td><td /></tr></tbody>
        </table>
      </div>
    </Halaman>
  );
}

export function RekapSarpras({ d }: { d: DataLaporanKegiatan }) {
  const kolom = ["No", "Unit kerja", ...d.jenisSarpras.map((j) => `${j.nama} (unit)`), "Total (unit)"];
  const baris: Sel[][] = d.rekapSarpras.map((u, i) => [i + 1, u.nama, ...d.jenisSarpras.map((j) => u.stok[j.id] ?? 0), Object.values(u.stok).reduce((a, b) => a + b, 0)]);
  return (
    <Halaman judul="Rekapitulasi Sarpras per Unit Kerja" sub="Jumlah peralatan & kendaraan (unit) saat laporan dibuat" padat aksi={<TabelUnduh kolom={kolom} baris={baris} namaBerkas={namaBerkas(d, "Rekap sarpras per unit kerja")} />}>
      <TabelUnitJenis kolom={kolom} baris={baris} jenis={d.jenisSarpras} total={!d.cakupan.unit_id} />
    </Halaman>
  );
}

function TabelUnitJenis({ kolom, baris, jenis, total }: { kolom: string[]; baris: Sel[][]; jenis: DataLaporanKegiatan["jenisSarpras"]; total: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="tabel tabel-rapat">
        <thead><tr>{kolom.map((k, i) => (
          <th key={k} className={i === 0 || i > 1 ? "angka" : ""} title={k}>
            {i > 1 && i < kolom.length - 1 ? <span className="inline-flex flex-col items-center gap-0.5"><IkonSarpras ikon={jenis[i - 2].ikon} ukuran="xs" /><span className="text-[9.5px] font-normal leading-tight">{jenis[i - 2].nama}</span></span> : k.replace(" (unit)", "")}
          </th>
        ))}</tr></thead>
        <tbody>{baris.map((r) => <tr key={String(r[0])}>{r.map((c, i) => <td key={i} className={typeof c === "number" ? "angka" : ""}>{typeof c === "number" ? (c || "–") : c}</td>)}</tr>)}</tbody>
        {total && baris.length > 1 && (
          <tbody><tr className="total"><td /><td>Total</td>{kolom.slice(2).map((_, j) => <td key={j} className="angka">{angka(baris.reduce((a, r) => a + Number(r[j + 2] ?? 0), 0))}</td>)}</tr></tbody>
        )}
      </table>
    </div>
  );
}

// Satu halaman per posko (docs/03 §B.8)
export function DokumentasiPosko({ d, urlFoto }: { d: DataLaporanKegiatan; urlFoto: Record<string, string> }) {
  if (!d.posko.length) return null;
  const jenis = new Map(d.jenisSarpras.map((j) => [String(j.id), j]));
  const adaFoto = d.posko.filter((p) => p.foto.length).length;
  return (
    <>
      <div className="hal-pemisah panel cetak-sembunyi">
        <h2 className="m-0 text-[18px] font-semibold text-navy">Dokumentasi Posko</h2>
        <span className="text-xs text-muted">{angka(adaFoto)} dari {angka(d.posko.length)} posko memiliki foto · saat dicetak, satu halaman per posko</span>
      </div>
      {d.posko.map((p) => <HalamanPosko key={p.id} p={p} jenis={jenis} urlFoto={urlFoto} />)}
    </>
  );
}

function HalamanPosko({ p, jenis, urlFoto }: { p: PoskoLaporan; jenis: Map<string, DataLaporanKegiatan["jenisSarpras"][number]>; urlFoto: Record<string, string> }) {
  const maks = Math.max(1, p.pria, p.wanita);
  const foto = p.foto.slice(0, 4);
  return (
    <section className="hal hal-posko panel grid content-start gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-orange pb-2">
        <div>
          <span className="eyebrow">{p.provinsi} · {p.unit_nama}</span>
          <h3 className="m-0 text-[17px] font-semibold text-navy">{p.nama}</h3>
        </div>
        {p.periode && <span className="rounded-full bg-navy px-3 py-1 text-[11.5px] font-semibold text-white">Periode {p.periode}</span>}
      </div>
      <div className="grid items-start gap-4 min-[901px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] print:grid-cols-[1.15fr_1fr]">
        <div className="grid grid-cols-2 gap-2">
          {foto.length ? foto.map((f) => (
            // eslint-disable-next-line @next/next/no-img-element -- tautan bertanda tangan sementara dari Storage
            <img key={f} src={urlFoto[f]} alt={`Dokumentasi ${p.nama}`} className="aspect-[4/3] w-full rounded-lg border border-line object-cover" />
          )) : <div className="kosong col-span-2">Belum ada foto dokumentasi.</div>}
        </div>
        <div className="grid gap-3">
          <div className="grid grid-cols-4 gap-2">
            {[[totalPosko(p), "pemanfaat (orang)"], [p.pria, "pria (orang)"], [p.wanita, "wanita (orang)"], [p.personil, "personel (orang)"]].map(([n, l]) => (
              <div key={l as string} className="grid gap-0.5 rounded-[10px] border border-line px-2 py-1.5">
                <b className="text-[20px] font-bold leading-none text-navy tnum">{angka(n as number)}</b>
                <span className="text-[10.5px] text-muted">{l}</span>
              </div>
            ))}
          </div>
          <figure className="m-0 grid gap-1" role="img" aria-label={`Pemanfaat: pria ${p.pria} orang, wanita ${p.wanita} orang`}>
            <figcaption className="text-[11px] text-muted">Jumlah pemanfaat (orang)</figcaption>
            <div className="flex h-28 items-end justify-center gap-8 border-b border-line">
              {([["Pria", p.pria, "#2f6fe4"], ["Wanita", p.wanita, "#e0578f"]] as const).map(([l, v, w]) => (
                <div key={l} className="grid h-full w-16 grid-rows-[auto_1fr] justify-items-center gap-1">
                  <b className="text-[12px] tnum">{angka(v)}</b>
                  <div className="flex w-full items-end"><i className="block w-full rounded-t" style={{ height: `${Math.max(2, (v / maks) * 100)}%`, background: w }} /></div>
                </div>
              ))}
            </div>
            <div className="flex justify-center gap-8 text-[11px] text-muted"><span className="w-16 text-center">Pria</span><span className="w-16 text-center">Wanita</span></div>
          </figure>
          <div className="grid gap-1">
            <span className="eyebrow">Armada yang digunakan</span>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(p.armada).map(([j, n]) => (
                <span key={j} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#e3e8ef] bg-[#f4f6f9] pr-2.5 pl-1.5 text-[11.5px]">
                  <IkonSarpras ikon={jenis.get(j)?.ikon ?? null} ukuran="xs" />{jenis.get(j)?.nama} <b className="text-navy tnum">{n} unit</b>
                </span>
              ))}
              {!Object.keys(p.armada).length && <span className="text-xs text-muted">–</span>}
            </div>
          </div>
          <dl className="m-0 grid gap-1 text-[12px]">
            <div className="grid grid-cols-[80px_1fr] gap-2"><dt className="text-muted">Alamat</dt><dd className="m-0">{p.alamat ?? "–"}</dd></div>
            <div className="grid grid-cols-[80px_1fr] gap-2"><dt className="text-muted">Koordinat</dt><dd className="m-0 tnum">{p.lat !== null && p.lng !== null ? `${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}` : "–"}</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}

// ===== Laporan inventaris =====

export function RekapInventarisNasional({ d }: { d: DataLaporanInventaris }) {
  const kolom = ["No", "Unit kerja", ...d.jenisSarpras.map((j) => `${j.nama} (unit)`), "Total (unit)"];
  const baris: Sel[][] = d.unit.map((u, i) => [i + 1, u.nama, ...d.jenisSarpras.map((j) => u.baris.find((b) => b.jenis_id === j.id)?.stok ?? 0), u.baris.reduce((a, b) => a + b.stok, 0)]);
  return (
    <Halaman judul="Rekapitulasi Peralatan & Kendaraan" sub={`${d.cakupan.nama ?? "Depo Pusat + 34 BPBPK"} · semua kolom jenis dalam satuan unit`} padat aksi={<TabelUnduh kolom={kolom} baris={baris} namaBerkas={namaBerkas(d, "Rekap inventaris")} />}>
      <TabelUnitJenis kolom={kolom} baris={baris} jenis={d.jenisSarpras} total={!d.cakupan.unit_id} />
    </Halaman>
  );
}

export function InventarisUnit({ d, u }: { d: DataLaporanInventaris; u: DataLaporanInventaris["unit"][number] }) {
  const jenis = new Map(d.jenisSarpras.map((j) => [j.id, j]));
  const rs = u.baris;
  const kolom = ["No", "Jenis", "Stok (unit)", "Kantor/Depo (unit)", "Pinjam-Pakai (unit)", "Baik (unit)", "Rusak Ringan (unit)", "Rusak Berat (unit)", "Keterangan"];
  const baris: Sel[][] = rs.map((b, i) => [i + 1, jenis.get(b.jenis_id)?.nama ?? b.jenis_id, b.stok, b.di_depo, b.dipinjam, b.baik, b.rr, b.rb, b.keterangan]);
  const T = (k: "stok" | "di_depo" | "dipinjam" | "baik" | "rr" | "rb") => rs.reduce((a, b) => a + b[k], 0);
  return (
    <Halaman judul={u.nama} sub={`Inventaris peralatan & kendaraan · ${u.wilayah} · satuan: unit · baris berlatar kuning = data perlu dicek`} padat aksi={<TabelUnduh kolom={kolom} baris={baris} namaBerkas={`Inventaris ${u.nama}`} />}>
      <table className="tabel tabel-rapat">
        <thead>
          <tr><th rowSpan={2} className="angka">No</th><th rowSpan={2}>Jenis</th><th rowSpan={2} className="angka">Stok</th><th colSpan={2}>Lokasi</th><th colSpan={3}>Kondisi</th><th rowSpan={2}>Keterangan</th></tr>
          <tr><th className="angka">Kantor/Depo</th><th className="angka">Pinjam-Pakai</th><th className="angka">Baik</th><th className="angka">Rusak Ringan</th><th className="angka">Rusak Berat</th></tr>
        </thead>
        <tbody>{rs.map((b, i) => (
          <tr key={b.jenis_id} className={b.perlu_cek ? "perlu-cek" : ""}>
            <td className="angka">{i + 1}</td>
            <td><span className="inline-flex items-center gap-1.5"><IkonSarpras ikon={jenis.get(b.jenis_id)?.ikon ?? null} ukuran="xs" />{jenis.get(b.jenis_id)?.nama}</span></td>
            <td className="angka"><b>{angka(b.stok)}</b></td><td className="angka">{angka(b.di_depo)}</td><td className="angka">{angka(b.dipinjam)}</td>
            <td className="angka">{angka(b.baik)}</td><td className="angka">{angka(b.rr)}</td><td className="angka">{angka(b.rb)}</td>
            <td className="min-w-[300px] max-w-[460px] whitespace-pre-line text-[10px] leading-tight">{b.keterangan ?? ""}</td>
          </tr>
        ))}</tbody>
        <tbody><tr className="total"><td /><td>Total</td><td className="angka">{angka(T("stok"))}</td><td className="angka">{angka(T("di_depo"))}</td><td className="angka">{angka(T("dipinjam"))}</td><td className="angka">{angka(T("baik"))}</td><td className="angka">{angka(T("rr"))}</td><td className="angka">{angka(T("rb"))}</td><td /></tr></tbody>
      </table>
    </Halaman>
  );
}
