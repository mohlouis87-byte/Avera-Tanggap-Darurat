import { BrowserTidakAda, denganHalamanCetak, headerUnduh, queryCetak } from "@/lib/browser-cetak";
import { sesiSaya } from "@/lib/sesi";

// Unduh PDF langsung (docs/03 "Tahap 2"): server membuka halaman cetak dengan akun pengguna yang sama
// memakai browser headless, lalu mengirim hasilnya sebagai berkas PDF. Isi & tampilan = halaman /laporan/cetak.
export const maxDuration = 300;

export async function GET(req: Request) {
  const sesi = await sesiSaya();
  if (sesi.peran === "publik") return new Response("Pilih akun untuk mengunduh laporan.", { status: 403 });
  try {
    const { pdf, judul } = await denganHalamanCetak(req, queryCetak(new URL(req.url)), async (page) => ({
      pdf: await page.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 240_000 }),
      judul: await page.title(),
    }));
    return new Response(Buffer.from(pdf), { headers: headerUnduh(judul, "pdf", "application/pdf") });
  } catch (e) {
    if (e instanceof BrowserTidakAda) return new Response(e.message, { status: 500 });
    return new Response(`Gagal membuat PDF: ${e instanceof Error ? e.message : String(e)}`, { status: 500 });
  }
}
