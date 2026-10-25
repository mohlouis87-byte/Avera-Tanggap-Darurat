// Pembaca EXIF minimal untuk JPEG: lokasi GPS & waktu pengambilan (docs/04 "EXIF foto").
// Foto dari WhatsApp biasanya kehilangan EXIF; kirim sebagai dokumen agar data lokasi tetap ada.

export type InfoExif = { lat: number | null; lng: number | null; waktu: string | null };

export async function bacaExif(berkas: Blob): Promise<InfoExif> {
  const kosong: InfoExif = { lat: null, lng: null, waktu: null };
  try {
    const buf = new DataView(await berkas.slice(0, 256 * 1024).arrayBuffer());
    if (buf.getUint16(0) !== 0xffd8) return kosong; // bukan JPEG
    let o = 2;
    while (o + 4 < buf.byteLength) {
      const penanda = buf.getUint16(o);
      const panjang = buf.getUint16(o + 2);
      if (penanda === 0xffe1 && buf.getUint32(o + 4) === 0x45786966) return bacaTiff(buf, o + 10) ?? kosong; // "Exif"
      if ((penanda & 0xff00) !== 0xff00) break;
      o += 2 + panjang;
    }
  } catch {
    // berkas rusak / bukan JPEG: abaikan
  }
  return kosong;
}

function bacaTiff(v: DataView, awal: number): InfoExif | null {
  const le = v.getUint16(awal) === 0x4949;
  const u16 = (p: number) => v.getUint16(awal + p, le);
  const u32 = (p: number) => v.getUint32(awal + p, le);
  const ascii = (p: number, n: number) => Array.from({ length: n }, (_, i) => String.fromCharCode(v.getUint8(awal + p + i))).join("").replace(/\0+$/, "");
  const rasional = (p: number) => u32(p) / (u32(p + 4) || 1);

  // Baca satu IFD: kembalikan map tag -> { tipe, jumlah, offsetNilai }
  const ifd = (p: number) => {
    const m = new Map<number, { tipe: number; n: number; off: number }>();
    const jumlah = u16(p);
    for (let i = 0; i < jumlah; i++) {
      const e = p + 2 + i * 12;
      const tipe = u16(e + 2), n = u32(e + 4);
      const ukuran = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 } as Record<number, number>)[tipe] ?? 1;
      m.set(u16(e), { tipe, n, off: ukuran * n > 4 ? u32(e + 8) : e + 8 });
    }
    return m;
  };

  const ifd0 = ifd(u32(4));
  let waktu: string | null = null;
  const exifPtr = ifd0.get(0x8769);
  if (exifPtr) {
    const ex = ifd(u32(exifPtr.off));
    const dt = ex.get(0x9003) ?? ex.get(0x9004);
    if (dt) {
      const s = ascii(dt.off, dt.n); // "YYYY:MM:DD HH:MM:SS"
      const m = s.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
      if (m) waktu = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+07:00`; // EXIF tanpa zona waktu: anggap WIB
    }
  }
  let lat: number | null = null, lng: number | null = null;
  const gpsPtr = ifd0.get(0x8825);
  if (gpsPtr) {
    const g = ifd(u32(gpsPtr.off));
    const derajat = (t?: { off: number }) => (t ? rasional(t.off) + rasional(t.off + 8) / 60 + rasional(t.off + 16) / 3600 : null);
    const la = derajat(g.get(2)), lo = derajat(g.get(4));
    const refLa = g.get(1), refLo = g.get(3);
    if (la !== null && lo !== null && (la !== 0 || lo !== 0)) {
      lat = refLa && ascii(refLa.off, 1) === "S" ? -la : la;
      lng = refLo && ascii(refLo.off, 1) === "W" ? -lo : lo;
    }
  }
  return { lat, lng, waktu };
}

// Perkecil foto di peramban sebelum diunggah (JPEG). Mengembalikan foto utama & thumbnail.
export async function perkecilFoto(berkas: File, maksUtama = 1600, maksThumb = 400) {
  const bmp = await createImageBitmap(berkas, { imageOrientation: "from-image" });
  const ubah = async (maks: number, kualitas: number) => {
    const skala = Math.min(1, maks / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * skala);
    c.height = Math.round(bmp.height * skala);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise<Blob>((ok, gagal) => c.toBlob((b) => (b ? ok(b) : gagal(new Error("Gagal memperkecil foto"))), "image/jpeg", kualitas));
  };
  const hasil = { utama: await ubah(maksUtama, 0.82), thumb: await ubah(maksThumb, 0.75) };
  bmp.close();
  return hasil;
}
