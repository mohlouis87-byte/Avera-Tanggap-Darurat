"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { simpanDepo, ubahStatusDepo } from "@/app/depo/actions";
import { Modal, PesanHasil } from "@/components/modal";
import { koordinatDariTeks, LABEL_SUMBER_KOORDINAT as SUMBER } from "@/lib/koordinat";
import type { Depo } from "@/lib/inventaris";

// Tombol + form tambah/ubah depo
export function FormDepo({ unitId, depo }: { unitId: string; depo?: Depo }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [lat, setLat] = useState(depo?.lat?.toString() ?? "");
  const [lng, setLng] = useState(depo?.lng?.toString() ?? "");
  const [sumber, setSumber] = useState(depo?.sumber_koordinat ?? "manual");
  const [tautan, setTautan] = useState("");
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();

  function tempel(v: string) {
    setTautan(v);
    const k = koordinatDariTeks(v);
    if (k) {
      setLat(k.lat.toFixed(6));
      setLng(k.lng.toFixed(6));
      setSumber("link_maps");
    }
  }

  function kirim(form: FormData) {
    setPesan(null);
    mulai(async () => {
      const h = await simpanDepo(form);
      if (!h.ok) return setPesan(h.pesan ?? "Gagal menyimpan.");
      setBuka(false);
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" className={depo ? "btn btn-sm" : "btn btn-pri btn-sm"} onClick={() => { setPesan(null); setBuka(true); }}>
        {depo ? "Edit" : "+ Tambah depo"}
      </button>
      <Modal judul={depo ? `Edit ${depo.nama}` : "Tambah depo"} buka={buka} onTutup={() => setBuka(false)}>
        <form action={kirim} className="grid gap-3">
          <input type="hidden" name="id" value={depo?.id ?? ""} />
          <input type="hidden" name="unit_id" value={unitId} />
          <input type="hidden" name="sumber_koordinat" value={sumber} />
          <label className="fg">
            Nama depo
            <input name="nama" required defaultValue={depo?.nama ?? ""} placeholder="mis. Depo Talang Kelapa" />
          </label>
          <label className="fg">
            Alamat
            <input name="alamat" defaultValue={depo?.alamat ?? ""} />
          </label>
          <label className="fg">
            PIC (penanggung jawab)
            <input name="pic" defaultValue={depo?.pic ?? ""} />
          </label>
          <label className="fg">
            Tempel link Google Maps atau koordinat (opsional)
            <input value={tautan} onChange={(e) => tempel(e.target.value)} placeholder="https://maps.google.com/…@-6.2383,106.9756…" />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="fg">
              Lintang
              <input name="lat" inputMode="decimal" value={lat} onChange={(e) => { setLat(e.target.value); setSumber("manual"); }} className="tnum" />
            </label>
            <label className="fg">
              Bujur
              <input name="lng" inputMode="decimal" value={lng} onChange={(e) => { setLng(e.target.value); setSumber("manual"); }} className="tnum" />
            </label>
          </div>
          <p className="m-0 text-xs text-muted">
            Di Google Maps: klik kanan titik lokasi, lalu klik angka koordinatnya untuk menyalin. Sumber koordinat: {SUMBER[sumber] ?? sumber}.
          </p>
          <PesanHasil pesan={pesan} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setBuka(false)}>Batal</button>
            <button type="submit" className="btn btn-pri" disabled={sibuk}>{sibuk ? "Menyimpan…" : "Simpan"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}

// Nonaktifkan / aktifkan / hapus (dengan konfirmasi di tempat) / pulihkan
export function AksiDepo({ depo, stok, admin }: { depo: Depo; stok: number; admin: boolean }) {
  const router = useRouter();
  const [tanya, setTanya] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  const adaUnit = stok > 0;
  const alasan = adaUnit ? `Masih ada ${stok} unit. Pindahkan dulu lewat Mutasi antar depo.` : undefined;

  function jalankan(aksi: Parameters<typeof ubahStatusDepo>[1]) {
    setPesan(null);
    mulai(async () => {
      const h = await ubahStatusDepo(depo.id, aksi);
      if (!h.ok) setPesan(h.pesan ?? "Gagal.");
      setTanya(false);
      router.refresh();
    });
  }

  if (depo.dihapus_pada) {
    return admin ? <button type="button" className="btn btn-sm" disabled={sibuk} onClick={() => jalankan("pulihkan")}>Pulihkan</button> : null;
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {tanya ? (
        <>
          <span className="text-xs text-muted">Hapus depo ini?</span>
          <button type="button" className="btn btn-sm btn-bahaya" disabled={sibuk} onClick={() => jalankan("hapus")}>Ya, hapus</button>
          <button type="button" className="btn btn-sm" onClick={() => setTanya(false)}>Batal</button>
        </>
      ) : (
        <>
          <button
            type="button" className="btn btn-sm" disabled={sibuk || (depo.aktif && adaUnit)} title={depo.aktif ? alasan : undefined}
            onClick={() => jalankan(depo.aktif ? "nonaktifkan" : "aktifkan")}
          >
            {depo.aktif ? "Nonaktifkan" : "Aktifkan"}
          </button>
          <button type="button" className="btn btn-sm btn-bahaya" disabled={sibuk || adaUnit} title={alasan} onClick={() => setTanya(true)}>
            Hapus
          </button>
        </>
      )}
      {pesan && <span role="alert" className="w-full text-right text-xs text-[#b33030]">{pesan}</span>}
    </div>
  );
}

