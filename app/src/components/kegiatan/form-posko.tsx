"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { simpanPosko } from "@/app/kegiatan/actions";
import { Modal, PesanHasil } from "@/components/modal";
import { IkonSarpras } from "@/components/ikon-sarpras";
import { koordinatDariTeks, LABEL_SUMBER_KOORDINAT } from "@/lib/koordinat";

export type PoskoAwal = {
  id: string; nama: string; provinsi: string | null; alamat: string | null; lat: number | null; lng: number | null;
  sumber_koordinat: string | null; jumlah_personil: number | null; periode_mulai: string | null; periode_selesai: string | null;
  armada: Record<string, number>;
};

export function FormPosko({
  kegiatanId, unit, pilihanUnit, jenis, provinsiUnit, awal, label,
}: {
  kegiatanId: string;
  unit?: string; // operator: tetap
  pilihanUnit?: { id: string; nama: string }[]; // admin: pilih unit
  jenis: { id: number; nama: string; ikon: string | null }[];
  provinsiUnit: Record<string, string[]>;
  awal?: PoskoAwal;
  label: string;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [unitId, setUnitId] = useState(unit ?? pilihanUnit?.[0]?.id ?? "");
  const [lat, setLat] = useState(awal?.lat?.toString() ?? "");
  const [lng, setLng] = useState(awal?.lng?.toString() ?? "");
  const [sumber, setSumber] = useState(awal?.sumber_koordinat ?? "manual");
  const [tautan, setTautan] = useState("");
  const [pesan, setPesan] = useState<string | null>(null);
  const [sibuk, mulai] = useTransition();
  const sentuh = typeof navigator !== "undefined" && "geolocation" in navigator && matchMedia("(pointer: coarse)").matches;

  function tempel(v: string) {
    setTautan(v);
    const k = koordinatDariTeks(v);
    if (k) { setLat(k.lat.toFixed(6)); setLng(k.lng.toFixed(6)); setSumber("link_maps"); }
  }

  function gps() {
    setPesan(null);
    navigator.geolocation.getCurrentPosition(
      (p) => { setLat(p.coords.latitude.toFixed(6)); setLng(p.coords.longitude.toFixed(6)); setSumber("gps_hp"); },
      () => setPesan("Lokasi HP tidak bisa diambil. Pastikan izin lokasi aktif, atau tempel link Google Maps."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  function kirim(f: FormData) {
    setPesan(null);
    const s = (k: string) => String(f.get(k) ?? "").trim();
    const armada: Record<string, number> = {};
    for (const j of jenis) armada[j.id] = Math.max(0, Math.trunc(Number(f.get(`a${j.id}`)) || 0));
    mulai(async () => {
      const h = await simpanPosko({
        id: awal?.id, kegiatan_id: kegiatanId, unit_id: unitId, nama: s("nama"), provinsi: s("provinsi"), alamat: s("alamat"),
        lat: lat ? Number(lat) : null, lng: lng ? Number(lng) : null, sumber_koordinat: lat ? sumber : null,
        jumlah_personil: s("personil") ? Math.max(0, Math.trunc(Number(s("personil")))) : null,
        periode_mulai: s("periode_mulai"), periode_selesai: s("periode_selesai"), armada,
      });
      if (!h.ok) return setPesan(h.pesan ?? "Gagal menyimpan posko.");
      setBuka(false);
      if (!awal && h.id) router.push(`/kegiatan/posko/${h.id}`);
      else router.refresh();
    });
  }

  return (
    <>
      <button type="button" className={awal ? "btn btn-sm" : "btn btn-pri btn-sm"} onClick={() => { setPesan(null); setBuka(true); }}>{label}</button>
      <Modal judul={awal ? `Ubah posko · ${awal.nama}` : "Daftarkan posko"} buka={buka} onTutup={() => setBuka(false)} lebar="720px">
        <form action={kirim} className="grid gap-3">
          {pilihanUnit && !awal && (
            <label className="fg">Unit kerja *
              <select value={unitId} onChange={(e) => setUnitId(e.target.value)}>
                {pilihanUnit.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}
              </select>
            </label>
          )}
          <div className="grid gap-2.5 min-[621px]:grid-cols-2">
            <label className="fg">Nama posko *<input name="nama" required defaultValue={awal?.nama} placeholder="mis. Rest Area KM 57" /></label>
            <label className="fg">Provinsi *
              <input name="provinsi" required list="daftar-provinsi" defaultValue={awal?.provinsi ?? provinsiUnit[unitId]?.[0] ?? ""} />
              <datalist id="daftar-provinsi">{(provinsiUnit[unitId] ?? []).map((p) => <option key={p} value={p} />)}</datalist>
            </label>
          </div>
          <label className="fg">Alamat<input name="alamat" defaultValue={awal?.alamat ?? ""} /></label>

          <fieldset className="grid gap-2 rounded-[10px] border border-line p-3">
            <legend className="px-1 text-[12.5px] font-semibold text-navy">Koordinat</legend>
            <div className="flex flex-wrap items-end gap-2">
              {sentuh && <button type="button" className="btn btn-sm" onClick={gps}>📍 Ambil lokasi saya</button>}
              <label className="fg min-w-[260px] flex-1">Tempel link Google Maps atau koordinat
                <input value={tautan} onChange={(e) => tempel(e.target.value)} placeholder="https://maps.google.com/…@-6.2,106.9…" />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="fg">Lintang<input inputMode="decimal" value={lat} onChange={(e) => { setLat(e.target.value); setSumber("manual"); }} className="tnum" /></label>
              <label className="fg">Bujur<input inputMode="decimal" value={lng} onChange={(e) => { setLng(e.target.value); setSumber("manual"); }} className="tnum" /></label>
            </div>
            <span className="text-xs text-muted">
              Sumber: {LABEL_SUMBER_KOORDINAT[sumber] ?? sumber}. {sentuh ? "" : "Tombol \"Ambil lokasi saya\" hanya muncul di HP (lokasi laptop tidak akurat). "}Koordinat juga bisa diambil dari foto berlokasi di halaman detail posko.
            </span>
          </fieldset>

          <div className="grid gap-2.5 min-[621px]:grid-cols-3">
            <label className="fg">Personil (orang)<input type="number" name="personil" min={0} defaultValue={awal?.jumlah_personil ?? ""} className="tnum text-right" /></label>
            <label className="fg">Periode mulai<input type="date" name="periode_mulai" defaultValue={awal?.periode_mulai ?? ""} /></label>
            <label className="fg">Periode selesai<input type="date" name="periode_selesai" defaultValue={awal?.periode_selesai ?? ""} /></label>
          </div>

          <fieldset className="grid gap-2 rounded-[10px] border border-line p-3">
            <legend className="px-1 text-[12.5px] font-semibold text-navy">Armada yang diturunkan (unit)</legend>
            <div className="grid gap-1.5 min-[521px]:grid-cols-2 min-[821px]:grid-cols-3">
              {jenis.map((j) => (
                <label key={j.id} className="grid grid-cols-[auto_1fr_64px] items-center gap-2 text-[12px]">
                  <IkonSarpras ikon={j.ikon} ukuran="xs" /><span className="leading-tight">{j.nama}</span>
                  <input type="number" name={`a${j.id}`} min={0} defaultValue={awal?.armada[j.id] ?? 0} aria-label={j.nama} className="rounded-md border border-line px-2 py-1 text-right tnum" />
                </label>
              ))}
            </div>
          </fieldset>
          <PesanHasil pesan={pesan} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setBuka(false)}>Batal</button>
            <button type="submit" className="btn btn-pri" disabled={sibuk || !unitId}>{sibuk ? "Menyimpan…" : "Simpan posko"}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
