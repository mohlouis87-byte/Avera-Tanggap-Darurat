// Ambil lintang-bujur dari tautan Google Maps tanpa API berbayar (docs/04-peta-dan-lokasi.md).
// Mendukung: .../@-6.2383,106.9756,17z · ?q=-6.2,106.9 · !3d-6.2!4d106.9 · teks "-6.2, 106.9"
export function koordinatDariTeks(teks: string): { lat: number; lng: number } | null {
  const t = decodeURIComponent(teks.trim());
  const pola = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|center)=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/,
  ];
  for (const p of pola) {
    const m = t.match(p);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}

export const LABEL_SUMBER_KOORDINAT: Record<string, string> = {
  import_pdf: "dari PDF",
  gps_hp: "GPS HP",
  exif_foto: "foto",
  link_maps: "link Maps",
  manual: "manual",
  perkiraan_desa: "perkiraan desa",
};
