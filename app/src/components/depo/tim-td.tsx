"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { hapusPersonil, tambahPersonil } from "@/app/depo/actions";
import { PesanHasil } from "@/components/modal";

export function HapusPersonil({ id, nama }: { id: string; nama: string }) {
  const router = useRouter();
  const [tanya, setTanya] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  if (!tanya) return <button type="button" className="btn btn-sm" onClick={() => setTanya(true)}>Hapus</button>;
  return (
    <span className="flex flex-wrap items-center justify-end gap-1.5">
      <span className="text-xs text-muted">Hapus {nama}?</span>
      <button
        type="button" className="btn btn-sm btn-bahaya" disabled={sibuk}
        onClick={() => mulai(async () => {
          const h = await hapusPersonil(id);
          if (!h.ok) return setPesan(h.pesan ?? "Gagal.");
          router.refresh();
        })}
      >
        Ya, hapus
      </button>
      <button type="button" className="btn btn-sm" onClick={() => setTanya(false)}>Batal</button>
      {pesan && <span role="alert" className="w-full text-right text-xs text-[#b33030]">{pesan}</span>}
    </span>
  );
}

export function TambahPersonil({ unitId }: { unitId: string }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();

  return (
    <form
      ref={ref}
      action={(form) => mulai(async () => {
        setPesan(null);
        const h = await tambahPersonil(form);
        if (!h.ok) return setPesan(h.pesan ?? "Gagal.");
        ref.current?.reset();
        router.refresh();
      })}
      className="grid gap-2 border-t border-dashed border-line pt-3"
    >
      <span className="eyebrow">Tambah anggota</span>
      <input type="hidden" name="unit_id" value={unitId} />
      <div className="grid gap-2 min-[701px]:grid-cols-[1.2fr_1fr_1fr_0.9fr_auto]">
        <label className="fg"><span className="sr-only">Nama</span><input name="nama" placeholder="Nama" required /></label>
        <label className="fg"><span className="sr-only">Jabatan / peran</span><input name="peran" placeholder="Jabatan / peran" /></label>
        <label className="fg"><span className="sr-only">Keahlian</span><input name="keahlian" placeholder="Keahlian" /></label>
        <label className="fg"><span className="sr-only">No. HP</span><input name="no_hp" placeholder="No. HP" inputMode="tel" /></label>
        <button type="submit" className="btn btn-pri self-end" disabled={sibuk}>{sibuk ? "Menyimpan…" : "Tambah"}</button>
      </div>
      <PesanHasil pesan={pesan} />
    </form>
  );
}
