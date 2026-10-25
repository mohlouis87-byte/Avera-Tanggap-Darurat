"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { simpanInventaris } from "@/app/depo/actions";
import { Modal, PesanHasil } from "@/components/modal";
import { alasanUnik, namaDepoPendek, type BarisInventaris, type Depo, type Jenis } from "@/lib/inventaris";

const KOLOM = [
  ["stok", "Stok (unit)"],
  ["di_depo", "Di depo (unit)"],
  ["dipinjam", "Pinjam-pakai (unit)"],
  ["baik", "Baik (unit)"],
  ["rusak_ringan", "Rusak ringan (unit)"],
  ["rusak_berat", "Rusak berat (unit)"],
] as const;
type Kunci = (typeof KOLOM)[number][0];

// Tombol "Edit" + form inventaris satu jenis di satu depo.
export function EditInventaris({
  jenis,
  depo,
  baris,
  depoAwal,
  label = "Edit",
}: {
  jenis: Jenis;
  depo: Depo[];
  baris: BarisInventaris[];
  depoAwal?: string;
  label?: string;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [pesan, setPesan] = useState<{ teks: string; ok: boolean } | null>(null);
  const [sibuk, mulai] = useTransition();

  // Depo awal: yang diminta, atau satu-satunya depo yang punya stok jenis ini
  const pilihanAwal = depoAwal ?? (baris.find((b) => b.stok > 0) ?? baris[0])?.depo_id ?? depo[0]?.id ?? "";
  const [depoId, setDepoId] = useState(pilihanAwal);
  const barisDepo = (id: string) => baris.find((b) => b.depo_id === id);
  const isiDari = (id: string) => {
    const b = barisDepo(id);
    return {
      stok: b?.stok ?? 0, di_depo: b?.di_depo ?? 0, dipinjam: b?.dipinjam ?? 0,
      baik: b?.baik ?? 0, rusak_ringan: b?.rusak_ringan ?? 0, rusak_berat: b?.rusak_berat ?? 0,
    } satisfies Record<Kunci, number>;
  };
  const [nilai, setNilai] = useState(() => isiDari(pilihanAwal));
  const [ket, setKet] = useState(barisDepo(pilihanAwal)?.keterangan ?? "");

  function gantiDepo(id: string) {
    setDepoId(id);
    setNilai(isiDari(id));
    setKet(barisDepo(id)?.keterangan ?? "");
  }

  const cek = useMemo(() => {
    const m: string[] = [];
    const lokasi = nilai.di_depo + nilai.dipinjam;
    const kondisi = nilai.baik + nilai.rusak_ringan + nilai.rusak_berat;
    if (lokasi !== nilai.stok) m.push(`Lokasi: di depo ${nilai.di_depo} + dipinjam ${nilai.dipinjam} = ${lokasi} unit, seharusnya ${nilai.stok} unit.`);
    if (kondisi > nilai.stok) m.push(`Kondisi: baik + RR + RB = ${kondisi} unit, melebihi stok ${nilai.stok} unit.`);
    return { pesan: m, belum: Math.max(0, nilai.stok - kondisi) };
  }, [nilai]);

  const flagsLama = barisDepo(depoId)?.flags ?? [];

  function simpan(form: FormData) {
    setPesan(null);
    mulai(async () => {
      const h = await simpanInventaris(form);
      if (!h.ok) return setPesan({ teks: h.pesan ?? "Gagal menyimpan.", ok: false });
      setBuka(false);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" className="btn btn-sm" onClick={() => { gantiDepo(pilihanAwal); setPesan(null); setBuka(true); }}>
        {label}
      </button>
      <Modal judul={`Edit ${jenis.nama}`} buka={buka} onTutup={() => setBuka(false)}>
        <form action={simpan} className="grid gap-3">
          <input type="hidden" name="jenis_id" value={jenis.id} />
          <label className="fg">
            Depo
            <select name="depo_id" value={depoId} onChange={(e) => gantiDepo(e.target.value)}>
              {depo.map((d) => (
                <option key={d.id} value={d.id}>{namaDepoPendek(d.nama)}{d.aktif ? "" : " (nonaktif)"}</option>
              ))}
            </select>
          </label>
          {flagsLama.length > 0 && (
            <div className="catatan catatan-warn">
              <b>Perlu dicek:</b>
              <ul className="my-1 pl-4">{alasanUnik(flagsLama).map((f) => <li key={f}>{f}</li>)}</ul>
              Setelah disimpan, tanda dari data impor dihapus karena sudah Anda periksa.
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5 min-[521px]:grid-cols-3">
            {KOLOM.map(([k, l]) => (
              <label key={k} className="fg">
                {l}
                <input
                  type="number" min={0} step={1} inputMode="numeric" name={k} required
                  value={nilai[k]}
                  onChange={(e) => setNilai({ ...nilai, [k]: Math.max(0, Math.trunc(Number(e.target.value) || 0)) })}
                  className="tnum text-right"
                />
              </label>
            ))}
          </div>
          <label className="fg">
            Keterangan
            <textarea name="keterangan" rows={3} value={ket} onChange={(e) => setKet(e.target.value)} />
          </label>
          {cek.pesan.length ? (
            <div className="catatan catatan-warn">
              {cek.pesan.map((p) => <div key={p}>{p}</div>)}
              <div className="mt-1">Data tetap bisa disimpan, tetapi akan ditandai <b>perlu cek</b>.</div>
            </div>
          ) : (
            <div className="catatan border-[#bfe3cc] bg-[#e3f5ea] text-[#17663a]">
              Angka cocok.{cek.belum > 0 && ` ${cek.belum} unit belum terdata kondisinya.`}
            </div>
          )}
          <PesanHasil pesan={pesan?.teks ?? null} ok={pesan?.ok} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setBuka(false)}>Batal</button>
            <button type="submit" className="btn btn-pri" disabled={sibuk}>{sibuk ? "Menyimpan…" : "Simpan"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
