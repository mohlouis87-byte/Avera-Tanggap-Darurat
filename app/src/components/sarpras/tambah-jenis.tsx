"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tambahJenis } from "@/app/sarpras/actions";
import { Modal, PesanHasil } from "@/components/modal";
import { IkonSarpras } from "@/components/ikon-sarpras";
import type { Kategori } from "@/lib/inventaris";

export function TambahJenis({ kategori }: { kategori: Kategori[] }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();

  function kirim(form: FormData) {
    setPesan(null);
    mulai(async () => {
      const h = await tambahJenis(form);
      if (!h.ok) return setPesan(h.pesan ?? "Gagal menambah jenis.");
      setBuka(false);
      router.push(`/sarpras?j=${h.id}`);
    });
  }

  return (
    <>
      <button type="button" className="chip border-dashed text-blue" onClick={() => { setPesan(null); setBuka(true); }}>
        + Jenis baru
      </button>
      <Modal judul="Tambah jenis peralatan & kendaraan" buka={buka} onTutup={() => setBuka(false)} lebar="440px">
        <form action={kirim} className="grid gap-3">
          <label className="fg">
            Nama jenis
            <input name="nama" required maxLength={80} placeholder="mis. Tangki Air Lipat" />
          </label>
          <label className="fg">
            Kategori
            <select name="kategori_id" required defaultValue={kategori[0]?.id}>
              {kategori.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </label>
          <p className="m-0 flex items-center gap-2 text-xs text-muted">
            <IkonSarpras ikon={null} ukuran="xs" />
            Ikon sementara memakai kotak ini sampai ikonnya dibuat. Jenis baru langsung muncul di semua depo dengan stok 0 unit.
          </p>
          <PesanHasil pesan={pesan} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setBuka(false)}>Batal</button>
            <button type="submit" className="btn btn-pri" disabled={sibuk}>{sibuk ? "Menyimpan…" : "Tambah"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
