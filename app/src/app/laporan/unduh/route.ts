import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { sesiSaya } from "@/lib/sesi";

// Unduh PDF langsung (docs/03 "Tahap 2"): server membuka halaman cetak dengan akun pengguna yang sama
// memakai browser headless, lalu mengirim hasilnya sebagai berkas PDF. Isi & tampilan = halaman /laporan/cetak.
// Browser: PDF_BROWSER_PATH di .env.local, atau Edge/Chrome yang terpasang di komputer server.
// Catatan Vercel: perlu Chromium versi serverless (mis. @sparticuz/chromium) — belum dipasang.
export const maxDuration = 300;

const BROWSER = [
  process.env.PDF_BROWSER_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

export async function GET(req: Request) {
  const sesi = await sesiSaya();
  if (sesi.peran === "publik") return new Response("Pilih akun untuk mengunduh laporan.", { status: 403 });
  const exe = BROWSER.find((p) => p && existsSync(p));
  if (!exe) return new Response("Browser untuk membuat PDF tidak ditemukan. Isi PDF_BROWSER_PATH di .env.local.", { status: 500 });

  const asal = new URL(req.url);
  // Hanya parameter laporan yang diteruskan ke halaman cetak
  const q = new URLSearchParams();
  for (const k of ["j", "k", "u"]) { const v = asal.searchParams.get(k); if (v) q.set(k, v); }
  if (!q.has("j")) q.set("j", "semua");

  const profil = mkdtempSync(path.join(tmpdir(), "avera-pdf-"));
  const browser = await puppeteer.launch({ executablePath: exe, headless: true, userDataDir: profil });
  try {
    // Kuki sesi hanya untuk alamat aplikasi ini (bukan untuk server tile peta)
    const kuki = (req.headers.get("cookie") ?? "").split(/;\s*/).filter((c) => c.includes("=")).map((c) => {
      const i = c.indexOf("=");
      return { name: c.slice(0, i), value: c.slice(i + 1), domain: asal.hostname, path: "/" };
    });
    if (kuki.length) await browser.setCookie(...kuki);
    const page = await browser.newPage();
    await page.setViewport({ width: 1700, height: 1000 });
    await page.goto(`${asal.origin}/laporan/cetak?${q}`, { waitUntil: "networkidle0", timeout: 240_000 });
    await new Promise((r) => setTimeout(r, 3000)); // grafik & tile peta selesai digambar
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true, timeout: 240_000 });
    const nama = (await page.title()).replace(/[\\/:*?"<>|]+/g, "").trim() || "Laporan";
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${nama.replace(/[^\x20-\x7e]/g, "")}.pdf"; filename*=UTF-8''${encodeURIComponent(nama)}.pdf`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return new Response(`Gagal membuat PDF: ${e instanceof Error ? e.message : String(e)}`, { status: 500 });
  } finally {
    await browser.close();
    rmSync(profil, { recursive: true, force: true });
  }
}
