import sharp from "sharp";
import { BrowserTidakAda, denganHalamanCetak, headerUnduh, queryCetak } from "@/lib/browser-cetak";
import { cakupanLaporan, susunLaporanLengkap, tautanFotoLaporan } from "@/lib/data/laporan";
import { judulLengkap } from "@/lib/laporan";
import { buatPptLengkap, type GambarPpt } from "@/lib/laporan-ppt";
import { sesiSaya } from "@/lib/sesi";

// Unduh PowerPoint yang bisa diedit: inventaris + semua kegiatan (isi sama dengan "Export semua ke PDF").
// Peta diambil sebagai gambar dari halaman cetak (browser headless); bila browser tidak ada, slide peta diberi keterangan.
export const maxDuration = 300;

export async function GET(req: Request) {
  const sesi = await sesiSaya();
  if (sesi.peran === "publik") return new Response("Pilih akun untuk mengunduh laporan.", { status: 403 });
  const asal = new URL(req.url);
  try {
    const d = await susunLaporanLengkap(sesi, cakupanLaporan(sesi, asal.searchParams.get("u") ?? undefined));
    const [urlFoto, peta] = await Promise.all([tautanFotoLaporan(d), ambilPeta(req, asal)]);
    const ppt = await buatPptLengkap(d, urlFoto, peta);
    return new Response(new Uint8Array(ppt), {
      headers: headerUnduh(judulLengkap(d), "pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
    });
  } catch (e) {
    return new Response(`Gagal membuat PPT: ${e instanceof Error ? e.message : String(e)}`, { status: 500 });
  }
}

// Gambar tiap peta "Peta Titik Lokasi" dari halaman cetak, urut sesuai kegiatan
async function ambilPeta(req: Request, asal: URL): Promise<GambarPpt[]> {
  const q = queryCetak(asal);
  q.set("j", "semua");
  try {
    const gambar = await denganHalamanCetak(req, q, async (page) => {
      await page.addStyleTag({ content: ".leaflet-control-zoom{display:none!important}" }); // tombol +/− tidak ikut terfoto
      const peta = await page.$$(".leaflet-container");
      return Promise.all(peta.map((el) => el.screenshot({ type: "jpeg", quality: 85 })));
    });
    return Promise.all(gambar.map(async (g) => {
      const buf = Buffer.from(g);
      const m = await sharp(buf).metadata();
      return { data: `data:image/jpeg;base64,${buf.toString("base64")}`, w: m.width ?? 16, h: m.height ?? 9 };
    }));
  } catch (e) {
    if (e instanceof BrowserTidakAda) return [];
    throw e;
  }
}
