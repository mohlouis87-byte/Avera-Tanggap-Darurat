"use client";

import Link from "next/link";
import { useState } from "react";
import { IkonSarpras } from "@/components/ikon-sarpras";
import { PetaTitik, type Titik } from "@/components/peta-titik";

export type RingkasUnit = {
  id: string;
  nama: string;
  wilayah: string;
  stok: number;
  depoAktif: number;
  // hanya untuk pengguna login
  kondisi?: { baik: number; rr: number; rb: number; belum: number; dipinjam: number };
  cek?: { jenis: string; ikon: string | null; alasan: string[] }[];
  posko: { nama: string; orang: number }[];
  jenis: { nama: string; ikon: string | null; stok: number }[];
};

const fmt = (n: number) => n.toLocaleString("id-ID");

export function PetaBeranda({
  depo, posko, ringkas, labelPosko,
}: {
  depo: (Titik & { unitId: string })[];
  posko: Titik[];
  ringkas: Record<string, RingkasUnit>;
  labelPosko: string | null;
}) {
  const [lapis, setLapis] = useState({ depo: true, posko: true });
  const [pilih, setPilih] = useState<string | null>(null);
  const titik = [...(lapis.depo ? depo : []), ...(lapis.posko ? posko : [])];
  const u = pilih ? ringkas[pilih] : null;

  const chip = (k: "depo" | "posko", warna: string, label: string) => (
    <button
      type="button" aria-pressed={lapis[k]} onClick={() => setLapis({ ...lapis, [k]: !lapis[k] })}
      className={`chip ${lapis[k] ? "on" : ""}`}
    >
      <i className="inline-block size-2.5 rounded-full" style={{ background: warna }} />{label}
    </button>
  );

  return (
    <section className="panel grid gap-2 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {chip("depo", "#f39c12", "Depo")}
          {labelPosko && chip("posko", "#c8452f", `Posko ${labelPosko}`)}
        </div>
        <span className="text-[11.5px] text-muted">Klik titik depo untuk ringkasan unit kerja.</span>
      </div>
      <div className={`grid gap-3 ${u ? "min-[1101px]:grid-cols-[minmax(0,1fr)_300px]" : ""}`}>
        <PetaTitik
          titik={titik}
          tinggi={420}
          judulSkala="Sebaran depo & posko"
          onPilih={(t) => { const x = depo.find((d) => d.id === t.id); if (x) setPilih(x.unitId); }}
          catatan={
            <>
              {lapis.depo && <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-orange" />Depo</span>}
              {lapis.depo && depo.some((d) => d.nilai <= 0) && <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-[#b4bccb]" />Depo belum ada unit</span>}
              {lapis.posko && labelPosko && <span className="inline-flex items-center gap-1.5"><i className="inline-block size-2.5 rounded-full bg-[#c8452f]" />Posko</span>}
              <span>Arahkan kursor ke titik untuk melihat jumlah unit/orang.</span>
            </>
          }
        />
        {u && <PanelWilayah u={u} tutup={() => setPilih(null)} />}
      </div>
    </section>
  );
}

function PanelWilayah({ u, tutup }: { u: RingkasUnit; tutup: () => void }) {
  const k = u.kondisi;
  const ubin = (label: string, n: number, kelas: string) => (
    <div className={`grid justify-items-center gap-0.5 rounded-xl px-1 py-2 text-center ${kelas}`}>
      <span className="text-[10.5px] font-semibold leading-tight">{label}</span>
      <b className="text-[20px] leading-none tnum">{fmt(n)}</b>
      <small className="text-[10px] opacity-80">unit</small>
    </div>
  );
  return (
    <aside aria-label={`Ringkasan ${u.nama}`} className="grid max-h-[460px] content-start gap-3 overflow-auto rounded-[10px] border border-line bg-[#fbfcfe] p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="eyebrow">{u.wilayah}</span>
          <h3 className="m-0 text-[15px] font-semibold text-navy">{u.nama}</h3>
        </div>
        <button type="button" className="btn btn-sm" onClick={tutup} aria-label="Tutup">✕</button>
      </div>
      <div className="flex items-baseline gap-1.5">
        <b className="text-[28px] font-bold leading-none text-navy tnum">{fmt(u.stok)}</b><span className="text-muted">unit</span>
      </div>
      {k && (
        <div className="grid grid-cols-4 gap-1.5">
          {ubin("Baik", k.baik, "bg-[#cfe8d9] text-[#0f6a35]")}
          {ubin("Rusak ringan", k.rr, "bg-[#f7dfb0] text-[#a65f00]")}
          {ubin("Rusak berat", k.rb, "bg-[#f9c4c4] text-[#b8262c]")}
          {ubin("Belum terdata", k.belum, "bg-[#ebedf0] text-[#5d6574]")}
        </div>
      )}
      <span className="text-xs text-muted tnum">
        {k ? `${fmt(k.dipinjam)} unit dipinjam-pakaikan · ` : ""}{fmt(u.depoAktif)} depo aktif
      </span>
      {u.cek && u.cek.length > 0 && (
        <div className="catatan catatan-warn grid gap-1.5">
          <b>{u.cek.length} jenis perlu diverifikasi datanya</b>
          {u.cek.map((c) => (
            <div key={c.jenis} className="border-t border-dashed border-[#ecd9a8] pt-1">
              <span className="inline-flex items-center gap-1.5 font-semibold"><IkonSarpras ikon={c.ikon} ukuran="xs" />{c.jenis}</span>
              <div className="pl-8 text-[11.5px]">{c.alasan.join(" · ")}</div>
            </div>
          ))}
        </div>
      )}
      {u.posko.length > 0 && (
        <div className="grid gap-1">
          <span className="eyebrow">Posko · jumlah pemanfaat</span>
          {u.posko.map((p) => (
            <div key={p.nama} className="flex justify-between gap-2 text-[12px]">
              <span>{p.nama}</span><span className="font-semibold tnum">{fmt(p.orang)} <small className="font-normal text-muted">orang</small></span>
            </div>
          ))}
        </div>
      )}
      <div className="grid gap-1">
        <span className="eyebrow">Peralatan & kendaraan · {u.jenis.length} jenis</span>
        <div className="flex flex-wrap gap-1.5">
          {u.jenis.map((j) => (
            <span key={j.nama} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#e3e8ef] bg-[#f4f6f9] pr-2.5 pl-1.5 text-[11.5px]">
              <IkonSarpras ikon={j.ikon} ukuran="xs" />{j.nama} <b className="text-navy tnum">{fmt(j.stok)}</b>
            </span>
          ))}
        </div>
      </div>
      <Link href={`/depo?u=${u.id}`} className="btn btn-pri justify-center">{k ? "Buka data lengkap" : "Lihat di halaman Depo"}</Link>
    </aside>
  );
}
