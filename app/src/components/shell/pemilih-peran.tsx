"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { pilihPeran } from "@/app/actions/peran";
import { PERAN_LABEL } from "@/lib/label";
import type { Peran, Sesi } from "@/lib/sesi";

export type UnitPilihan = { id: string; nama: string; tipe: string };

const KETERANGAN: Record<Peran, string> = {
  publik: "Tanpa login. Hanya Beranda, angka total saja.",
  operator: "Melihat & mengubah data unit kerjanya sendiri.",
  admin: "Melihat & mengubah semua data, menambah jenis dan kegiatan.",
  pimpinan: "Melihat semua data termasuk laporan nasional, tanpa mengubah.",
};

const URUTAN: Peran[] = ["publik", "operator", "admin", "pimpinan"];

function inisial(nama: string) {
  return nama
    .split(/\s+/)
    .map((k) => k[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function PemilihPeran({
  sesi,
  demo,
  unitKerja,
  nama,
  keterangan,
}: {
  sesi: Sesi;
  demo: boolean;
  unitKerja: UnitPilihan[];
  nama: string;
  keterangan: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [unit, setUnit] = useState(sesi.unit?.id ?? "");
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  const bpbpk = unitKerja.filter((u) => u.tipe === "bpbpk");

  function pilih(peran: Peran) {
    setPesan(null);
    if (peran === "operator" && !unit) {
      setPesan("Pilih unit kerja operator terlebih dahulu.");
      return;
    }
    mulai(async () => {
      const hasil = await pilihPeran(peran, peran === "operator" ? unit : undefined);
      if (!hasil.ok) {
        setPesan(hasil.pesan ?? "Gagal mengganti peran.");
        return;
      }
      dialog.current?.close();
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/10 py-1 pr-3 pl-1 text-white hover:bg-white/15"
      >
        <span className="grid size-[26px] place-items-center rounded-full bg-[#dfe6f5] text-[11px] font-bold text-navy">
          {sesi.peran === "publik" ? "→" : inisial(nama)}
        </span>
        <span className="text-left leading-tight">
          {nama}
          <small className="block text-[10px] leading-none opacity-75">{keterangan}</small>
        </span>
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="judul-peran"
        className="m-auto w-[min(440px,calc(100vw-32px))] rounded-xl border border-line bg-card p-0 text-fg shadow-2xl backdrop:bg-navy/40"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        <div className="grid gap-3 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="judul-peran" className="ttl">
                {demo ? "Pilih akun" : "Masuk"}
              </h2>
              <p className="mt-2 text-xs text-muted">
                {demo
                  ? "Akses terbuka: semua akun bisa dibuka tanpa kata sandi untuk melihat tampilan tiap akun. Aturan akses di database tetap berlaku. Login dengan kata sandi menyusul setelah disetujui pimpinan."
                  : "Form login belum tersedia."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              aria-label="Tutup"
              className="cursor-pointer rounded-md px-2 text-lg leading-none text-muted hover:bg-bg"
            >
              ×
            </button>
          </div>

          {URUTAN.map((p) => {
            const on = sesi.peran === p && (p !== "operator" || sesi.unit?.id === unit);
            const bisa = p === "publik" || demo;
            return (
              <div
                key={p}
                className={`grid gap-2 rounded-[9px] border p-3 ${on ? "border-blue bg-blue-soft" : "border-line"}`}
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <b className="block text-[13px] text-navy">{PERAN_LABEL[p]}</b>
                    <span className="text-xs text-muted">{KETERANGAN[p]}</span>
                  </div>
                  <button
                    type="button"
                    disabled={sibuk || !bisa}
                    onClick={() => pilih(p)}
                    className="flex-none cursor-pointer rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {on ? "Aktif" : "Pilih"}
                  </button>
                </div>
                {p === "operator" && (
                  <label className="grid gap-1 text-xs text-muted">
                    Unit kerja
                    <select
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      disabled={!demo}
                      className="rounded-lg border border-line bg-card px-2 py-1.5 text-[13px] text-fg"
                    >
                      <option value="">
                        {bpbpk.length ? "Pilih BPBPK" : "Belum ada data unit kerja (impor di Tahap 2)"}
                      </option>
                      {bpbpk.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.nama}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            );
          })}

          {sibuk && <p className="text-xs text-muted">Memproses…</p>}
          {pesan && (
            <p role="alert" className="rounded-lg border border-[#f1d39a] bg-[#fff3dc] px-3 py-2 text-xs text-[#7a4500]">
              {pesan}
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
