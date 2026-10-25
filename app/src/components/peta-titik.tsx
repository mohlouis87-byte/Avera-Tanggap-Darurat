"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as PetaLeaflet } from "leaflet";
import { IKON_BAWAAN } from "@/lib/ikon-data";

export type Titik = {
  id: string;
  nama: string;
  sub?: string;
  lat: number;
  lng: number;
  nilai: number;
  satuan: string;
  warna?: string; // default biru
  jari?: number; // ukuran tetap (mis. titik posko); tanpa ini ukuran mengikuti nilai
  ikutSkala?: boolean; // false = tidak dihitung untuk skala/legenda
  ikon?: string | null; // kunci ikon jenis (IKON_BAWAAN); bila ada, titik digambar sebagai ikon (warna diabaikan)
};

const URL_TILE = process.env.NEXT_PUBLIC_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATRIBUSI = process.env.NEXT_PUBLIC_MAP_ATTRIBUTION || "© OpenStreetMap contributors";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Peta Leaflet + tile OSM dengan titik berukuran sesuai nilai (docs/04-peta-dan-lokasi.md).
// Tanpa fitur unduh/pra-muat tile (kebijakan server tile OSM).
export function PetaTitik({
  titik,
  judulSkala,
  tinggi = 340,
  catatan,
  onPilih,
  warnaSkala = "#2f6fe4",
}: {
  titik: Titik[];
  judulSkala: string;
  tinggi?: number;
  catatan?: React.ReactNode;
  onPilih?: (t: Titik) => void;
  warnaSkala?: string;
}) {
  const wadah = useRef<HTMLDivElement>(null);
  const peta = useRef<PetaLeaflet | null>(null);
  const maks = Math.max(1, ...titik.filter((t) => t.ikutSkala !== false).map((t) => t.nilai));
  const pilih = useRef(onPilih);
  const sudahPas = useRef(false);
  useEffect(() => { pilih.current = onPilih; });
  const jari = (v: number) => (v <= 0 ? 3 : 4 + 18 * Math.sqrt(v / maks));

  useEffect(() => {
    let batal = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (batal || !wadah.current) return;
      if (!peta.current) {
        peta.current = L.map(wadah.current, { scrollWheelZoom: false, zoomSnap: 0.25 }).setView([-2.5, 118], 4.5);
        L.tileLayer(URL_TILE, { attribution: ATRIBUSI, maxZoom: 18 }).addTo(peta.current);
      }
      const m = peta.current;
      m.eachLayer((l) => { if (l instanceof L.CircleMarker || l instanceof L.Marker) m.removeLayer(l); });
      const r = (t: Titik) => t.jari ?? jari(t.nilai);
      const urut = [...titik].sort((a, b) => r(b) - r(a)); // titik kecil digambar terakhir (di atas)
      const tooltip = (t: Titik) =>
        `<b>${esc(t.nama)}</b>${t.sub ? `<br><span style="color:#6b7487">${esc(t.sub)}</span>` : ""}<br>${t.nilai.toLocaleString("id-ID")} ${esc(t.satuan)}`;
      for (const t of urut) {
        const svg = t.ikon ? IKON_BAWAAN[t.ikon] : undefined;
        if (svg) {
          // SVG statis dari ikon-data.ts (bukan masukan pengguna)
          L.marker([t.lat, t.lng], {
            // Ikon polos tanpa bingkai; bayangan tipis agar tetap terbaca di atas peta
            icon: L.divIcon({
              className: "",
              html: `<span style="display:block;cursor:pointer;filter:drop-shadow(0 0 1.5px #fff) drop-shadow(0 1px 2px rgba(15,42,95,.45))">${svg.replace("<svg ", '<svg width="34" height="22" ')}</span>`,
              iconSize: [34, 22],
              iconAnchor: [17, 11],
            }),
            riseOnHover: true,
            alt: t.nama,
          })
            .bindTooltip(tooltip(t), { direction: "top", offset: [0, -12] })
            .on("click", () => pilih.current?.(t))
            .addTo(m);
          continue;
        }
        L.circleMarker([t.lat, t.lng], {
          radius: t.jari ?? jari(t.nilai),
          color: "#fff",
          weight: 1.5,
          // abu-abu untuk nilai 0 hanya pada titik berskala; titik ukuran tetap selalu memakai warnanya
          fillColor: t.nilai > 0 || t.jari !== undefined ? (t.warna ?? "#2f6fe4") : "#b4bccb",
          fillOpacity: 0.85,
        })
          .bindTooltip(tooltip(t), { direction: "top" })
          .on("click", () => pilih.current?.(t))
          .addTo(m);
      }
      if (urut.length && !sudahPas.current) {
        sudahPas.current = true;
        const b = L.latLngBounds(urut.map((t) => [t.lat, t.lng] as [number, number]));
        m.fitBounds(b, { padding: [24, 24], maxZoom: 9 });
      }
    })();
    return () => { batal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(titik)]);

  useEffect(() => () => { peta.current?.remove(); peta.current = null; }, []);

  const adaSkala = titik.some((t) => t.ikutSkala !== false);
  const contoh = adaSkala ? [maks, Math.round(maks / 4), Math.max(1, Math.round(maks / 20))].filter((v, i, a) => v > 0 && a.indexOf(v) === i) : [];

  return (
    <div className="grid gap-2">
      <div ref={wadah} style={{ height: tinggi }} className="z-0 overflow-hidden rounded-[10px] border border-line bg-[#d5dae2]" role="img" aria-label={judulSkala} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
        <b className="text-fg">{judulSkala}</b>
        {contoh.map((v) => (
          <span key={v} className="inline-flex items-center gap-1.5">
            <i className="inline-block rounded-full opacity-85" style={{ width: jari(v) * 2, height: jari(v) * 2, background: warnaSkala }} />
            {v.toLocaleString("id-ID")}
          </span>
        ))}
        {adaSkala && <span className="inline-flex items-center gap-1.5"><i className="inline-block size-1.5 rounded-full bg-[#b4bccb]" />0</span>}
        {catatan}
      </div>
    </div>
  );
}
