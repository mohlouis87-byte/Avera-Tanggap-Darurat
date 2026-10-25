"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { catatFoto, hapusLog, simpanLog, simpanPosko, type IsianPosko } from "@/app/kegiatan/actions";
import { PesanHasil } from "@/components/modal";
import { createClient } from "@/lib/supabase/client";
import { bacaExif, perkecilFoto } from "@/lib/exif";

export function FormLog({ poskoId, minTgl, maxTgl, tglAwal }: { poskoId: string; minTgl: string; maxTgl: string; tglAwal: string }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [pesan, setPesan] = useState<{ t: string; ok: boolean } | null>(null);
  const [sibuk, mulai] = useTransition();
  return (
    <form
      ref={ref}
      action={(f) => mulai(async () => {
        setPesan(null);
        const n = (k: string) => Math.trunc(Number(f.get(k)) || 0);
        const h = await simpanLog(poskoId, String(f.get("tanggal")), n("pria"), n("wanita"));
        if (!h.ok) return setPesan({ t: h.pesan ?? "Gagal.", ok: false });
        setPesan({ t: "Log pemanfaat tersimpan. Tanggal yang sama akan diperbarui bila diisi ulang.", ok: true });
        ref.current?.reset();
        router.refresh();
      })}
      className="grid gap-2 rounded-[10px] border border-dashed border-line p-3"
    >
      <span className="eyebrow">Isi log pemanfaat harian</span>
      <div className="grid items-end gap-2 min-[521px]:grid-cols-[1fr_1fr_1fr_auto]">
        <label className="fg">Tanggal<input type="date" name="tanggal" required min={minTgl} max={maxTgl} defaultValue={tglAwal} /></label>
        <label className="fg">Pria (orang)<input type="number" name="pria" min={0} required defaultValue={0} className="tnum text-right" /></label>
        <label className="fg">Wanita (orang)<input type="number" name="wanita" min={0} required defaultValue={0} className="tnum text-right" /></label>
        <button type="submit" className="btn btn-pri" disabled={sibuk}>{sibuk ? "Menyimpan…" : "Simpan"}</button>
      </div>
      {pesan && <PesanHasil pesan={pesan.t} ok={pesan.ok} />}
    </form>
  );
}

export function HapusLog({ id }: { id: string }) {
  const router = useRouter();
  const [tanya, setTanya] = useState(false);
  const [sibuk, mulai] = useTransition();
  if (!tanya) return <button type="button" className="btn btn-sm" onClick={() => setTanya(true)}>Hapus</button>;
  return (
    <span className="inline-flex gap-1">
      <button type="button" className="btn btn-sm btn-bahaya" disabled={sibuk} onClick={() => mulai(async () => { await hapusLog(id); router.refresh(); })}>Ya, hapus</button>
      <button type="button" className="btn btn-sm" onClick={() => setTanya(false)}>Batal</button>
    </span>
  );
}

// Unggah foto dokumentasi: baca EXIF (lokasi & waktu), perkecil di peramban, simpan utama + thumbnail.
export function UnggahFoto({ poskoId, unitId, poskoTanpaKoordinat, isianPosko }: {
  poskoId: string; unitId: string; poskoTanpaKoordinat: boolean; isianPosko: IsianPosko;
}) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ t: string; ok: boolean } | null>(null);
  const [usulKoordinat, setUsulKoordinat] = useState<{ lat: number; lng: number } | null>(null);
  const [sibuk, mulai] = useTransition();

  function unggah(files: FileList | null) {
    if (!files?.length) return;
    setStatus(null);
    mulai(async () => {
      const db = createClient();
      let berhasil = 0;
      let lokasiPertama: { lat: number; lng: number } | null = null;
      for (const f of Array.from(files)) {
        if (!f.type.startsWith("image/")) continue;
        try {
          const exif = await bacaExif(f);
          const { utama, thumb } = await perkecilFoto(f);
          const dasar = `${unitId}/${poskoId}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const u1 = await db.storage.from("dokumentasi").upload(`${dasar}.jpg`, utama, { contentType: "image/jpeg" });
          if (u1.error) throw u1.error;
          const u2 = await db.storage.from("dokumentasi").upload(`${dasar}-thumb.jpg`, thumb, { contentType: "image/jpeg" });
          const h = await catatFoto({
            posko_id: poskoId, path: `${dasar}.jpg`, path_thumb: u2.error ? null : `${dasar}-thumb.jpg`,
            lat: exif.lat, lng: exif.lng, diambil_pada: exif.waktu, keterangan: f.name,
          });
          if (!h.ok) throw new Error(h.pesan);
          berhasil++;
          if (exif.lat !== null && exif.lng !== null && !lokasiPertama) lokasiPertama = { lat: exif.lat, lng: exif.lng };
        } catch (e) {
          setStatus({ t: `${f.name}: ${e instanceof Error ? e.message : "gagal diunggah"}`, ok: false });
        }
      }
      if (berhasil) setStatus({ t: `${berhasil} foto diunggah${lokasiPertama ? " (lokasi dari EXIF terbaca)" : ""}.`, ok: true });
      if (lokasiPertama && poskoTanpaKoordinat) setUsulKoordinat(lokasiPertama);
      if (ref.current) ref.current.value = "";
      router.refresh();
    });
  }

  return (
    <div className="grid gap-2">
      <label className={`btn justify-self-start ${sibuk ? "opacity-60" : ""}`}>
        {sibuk ? "Mengunggah…" : "+ Unggah foto"}
        <input ref={ref} type="file" accept="image/*" multiple hidden disabled={sibuk} onChange={(e) => unggah(e.target.files)} />
      </label>
      <span className="text-xs text-muted">Foto diperkecil otomatis sebelum diunggah. Lokasi & waktu dibaca dari data foto (EXIF) bila ada; foto kiriman WhatsApp biasanya tidak membawa lokasi.</span>
      {status && <PesanHasil pesan={status.t} ok={status.ok} />}
      {usulKoordinat && (
        <div className="catatan flex flex-wrap items-center gap-2">
          Posko ini belum punya koordinat. Pakai lokasi dari foto ({usulKoordinat.lat.toFixed(6)}, {usulKoordinat.lng.toFixed(6)})?
          <button
            type="button" className="btn btn-sm btn-pri"
            onClick={() => mulai(async () => {
              const h = await simpanPosko({ ...isianPosko, lat: usulKoordinat.lat, lng: usulKoordinat.lng, sumber_koordinat: "exif_foto" });
              setStatus({ t: h.ok ? "Koordinat posko diisi dari foto." : h.pesan ?? "Gagal.", ok: h.ok });
              setUsulKoordinat(null);
              router.refresh();
            })}
          >
            Pakai lokasi ini
          </button>
        </div>
      )}
    </div>
  );
}
