"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { mutasiUnit } from "@/app/depo/actions";
import { Modal, PesanHasil } from "@/components/modal";
import { namaDepoPendek, type BarisInventaris, type Depo, type Jenis } from "@/lib/inventaris";

const KONDISI = [
  ["baik", "Baik"],
  ["rusak_ringan", "Rusak ringan"],
  ["rusak_berat", "Rusak berat"],
  ["belum", "Belum terdata"],
] as const;

// Pindah unit dari satu depo ke depo lain dalam unit kerja yang sama.
// Hanya unit yang ada di depo (bukan yang dipinjam) yang bisa dipindah.
export function FormMutasi({ depo, jenis, baris }: { depo: Depo[]; jenis: Jenis[]; baris: BarisInventaris[] }) {
  const router = useRouter();
  const aktif = depo.filter((d) => d.aktif);
  const [buka, setBuka] = useState(false);
  const [dari, setDari] = useState(aktif[0]?.id ?? "");
  const [ke, setKe] = useState(aktif[1]?.id ?? "");
  const [jenisId, setJenisId] = useState(jenis[0]?.id ?? 0);
  const [kondisi, setKondisi] = useState<(typeof KONDISI)[number][0]>("baik");
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();

  const a = baris.find((b) => b.depo_id === dari && b.jenis_id === Number(jenisId));
  const tersediaKondisi = a
    ? kondisi === "belum"
      ? Math.max(0, a.stok - (a.baik ?? 0) - (a.rusak_ringan ?? 0) - (a.rusak_berat ?? 0))
      : (a[kondisi] ?? 0)
    : 0;

  function kirim(form: FormData) {
    setPesan(null);
    mulai(async () => {
      const h = await mutasiUnit(form);
      if (!h.ok) return setPesan(h.pesan ?? "Mutasi gagal.");
      setBuka(false);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" className="btn btn-link" onClick={() => { setPesan(null); setBuka(true); }}>
        ⇄ Mutasi antar depo
      </button>
      <Modal judul="Mutasi antar depo" buka={buka} onTutup={() => setBuka(false)}>
        {aktif.length < 2 ? (
          <>
            <p className="catatan m-0">Mutasi butuh minimal 2 depo aktif. Tambahkan depo dulu di tab <b>Kelola Depo</b>.</p>
            <div className="flex justify-end"><button type="button" className="btn" onClick={() => setBuka(false)}>Tutup</button></div>
          </>
        ) : (
          <form action={kirim} className="grid gap-3">
            <label className="fg">
              Jenis
              <select name="jenis_id" value={jenisId} onChange={(e) => setJenisId(Number(e.target.value))}>
                {jenis.map((j) => <option key={j.id} value={j.id}>{j.nama}</option>)}
              </select>
            </label>
            <div className="grid gap-2.5 min-[521px]:grid-cols-2">
              <label className="fg">
                Dari depo
                <select name="dari" value={dari} onChange={(e) => setDari(e.target.value)}>
                  {aktif.map((d) => <option key={d.id} value={d.id}>{namaDepoPendek(d.nama)}</option>)}
                </select>
              </label>
              <label className="fg">
                Ke depo
                <select name="ke" value={ke} onChange={(e) => setKe(e.target.value)}>
                  {aktif.map((d) => <option key={d.id} value={d.id}>{namaDepoPendek(d.nama)}</option>)}
                </select>
              </label>
              <label className="fg">
                Kondisi unit
                <select name="kondisi" value={kondisi} onChange={(e) => setKondisi(e.target.value as typeof kondisi)}>
                  {KONDISI.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className="fg">
                Jumlah (unit)
                <input type="number" name="jumlah" min={1} step={1} defaultValue={1} required className="tnum text-right" />
              </label>
            </div>
            <p className="m-0 text-xs text-muted tnum">
              Di depo asal: {a?.di_depo ?? 0} unit ada di depo · {tersediaKondisi} unit dengan kondisi ini. Unit yang dipinjam tidak bisa dipindah.
            </p>
            <label className="fg">
              Catatan (opsional)
              <input name="catatan" />
            </label>
            <PesanHasil pesan={pesan} />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn" onClick={() => setBuka(false)}>Batal</button>
              <button type="submit" className="btn btn-pri" disabled={sibuk || dari === ke}>{sibuk ? "Memproses…" : "Pindahkan"}</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
