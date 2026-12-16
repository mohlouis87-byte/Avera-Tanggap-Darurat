"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { finalkanLaporan } from "@/app/laporan/actions";

export type Sel = string | number | null;

// Salin tabel (bisa ditempel ke Excel) & unduh .xlsx
export function TabelUnduh({ kolom, baris, namaBerkas }: { kolom: string[]; baris: Sel[][]; namaBerkas: string }) {
  const [pesan, setPesan] = useState<string | null>(null);

  async function salin() {
    const tsv = [kolom, ...baris].map((r) => r.map((c) => String(c ?? "").replace(/[\t\n]+/g, " ")).join("\t")).join("\n");
    try {
      await navigator.clipboard.writeText(tsv);
      setPesan("Tabel disalin. Tempel di Excel dengan Ctrl+V.");
    } catch {
      setPesan("Gagal menyalin (izin clipboard).");
    }
  }

  async function excel() {
    const { default: tulis } = await import("write-excel-file/browser");
    const kepala = kolom.map((k) => ({ value: k, fontWeight: "bold" as const, backgroundColor: "#DCE3F0" }));
    const isi = baris.map((r) => r.map((c) => ({ value: c ?? "" })));
    await tulis([kepala, ...isi], { columns: kolom.map((k) => ({ width: Math.min(40, Math.max(10, k.length + 2)) })) }).toFile(`${namaBerkas}.xlsx`);
    setPesan(null);
  }

  return (
    <span className="cetak-sembunyi inline-flex flex-wrap items-center gap-1.5">
      <button type="button" className="btn btn-sm" onClick={salin}>Salin tabel</button>
      <button type="button" className="btn btn-sm" onClick={excel}>Unduh Excel</button>
      {pesan && <span role="status" className="text-xs text-muted">{pesan}</span>}
    </span>
  );
}

export function TombolFinal({ jenis, kegiatanId, unitId }: { jenis: "kegiatan" | "inventaris"; kegiatanId: string | null; unitId: string | null }) {
  const router = useRouter();
  const [tanya, setTanya] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  if (!tanya) return <button type="button" className="btn" onClick={() => setTanya(true)}>Finalkan laporan</button>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded-lg border border-[#f1d39a] bg-[#fff3dc] px-3 py-1.5 text-xs text-[#7a4500]">
      Laporan final dikunci dan tidak bisa diubah. Lanjutkan?
      <button
        type="button" className="btn btn-sm btn-pri" disabled={sibuk}
        onClick={() => mulai(async () => {
          const h = await finalkanLaporan(jenis, kegiatanId, unitId);
          if (!h.ok) return setPesan(h.pesan ?? "Gagal.");
          setTanya(false);
          router.refresh();
        })}
      >
        {sibuk ? "Memfinalkan…" : "Ya, finalkan"}
      </button>
      <button type="button" className="btn btn-sm" onClick={() => setTanya(false)}>Batal</button>
      {pesan && <span role="alert" className="w-full text-[#b33030]">{pesan}</span>}
    </span>
  );
}

// Unduh berkas langsung ke laptop: server membuat PDF (app/laporan/unduh) atau PPT (app/laporan/unduh-ppt),
// browser menyimpannya sebagai berkas
export function TombolUnduhPdf({ query, label, alamat = "/laporan/unduh", berkas = "PDF" }: { query: string; label: string; alamat?: string; berkas?: string }) {
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  async function unduh() {
    setSibuk(true);
    setPesan(null);
    try {
      const r = await fetch(`${alamat}?${query}`);
      if (!r.ok) throw new Error(await r.text());
      const isi = await r.blob();
      const cd = r.headers.get("Content-Disposition") ?? "";
      const nama = decodeURIComponent(cd.match(/filename\*=UTF-8''([^;]+)/)?.[1] ?? `Laporan.${berkas.toLowerCase()}`);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(isi);
      a.download = nama;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      setPesan(`Tersimpan: ${nama}`);
    } catch (e) {
      setPesan(e instanceof Error ? e.message : `Gagal membuat ${berkas}.`);
    } finally {
      setSibuk(false);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center justify-end gap-2">
      {pesan && <span role="status" className="text-xs text-muted">{pesan}</span>}
      {sibuk && <span role="status" className="text-xs text-muted">Menyiapkan {berkas}… biasanya ±1 menit, jangan tutup halaman ini.</span>}
      <button type="button" className="btn btn-pri" onClick={unduh} disabled={sibuk}>{sibuk ? `Menyiapkan ${berkas}…` : label}</button>
    </span>
  );
}

export function TombolCetak() {
  return <button type="button" className="btn btn-pri" onClick={() => window.print()}>Unduh PDF / Cetak</button>;
}
