import "server-only";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import puppeteer, { type Page } from "puppeteer-core";

// Membuka halaman /laporan/cetak dengan akun pengguna yang sama memakai browser headless.
// Dipakai export PDF (app/laporan/unduh) dan export PPT (app/laporan/unduh-ppt, untuk gambar peta).
// Browser: PDF_BROWSER_PATH di .env.local, atau Edge/Chrome yang terpasang di komputer server.
// Catatan Vercel: perlu Chromium versi serverless (mis. @sparticuz/chromium) — belum dipasang.
// Urutan dicoba satu per satu; yang gagal diluncurkan (mis. Edge yang sedang menunggu update) dilewati.
const BROWSER = [
  process.env.PDF_BROWSER_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

export class BrowserTidakAda extends Error {
  constructor() { super("Browser untuk membuat berkas tidak ditemukan. Isi PDF_BROWSER_PATH di .env.local."); }
}

// Hanya parameter laporan (j, k, u) yang diteruskan ke halaman cetak; bawaan j=semua
export function queryCetak(asal: URL) {
  const q = new URLSearchParams();
  for (const k of ["j", "k", "u"]) { const v = asal.searchParams.get(k); if (v) q.set(k, v); }
  if (!q.has("j")) q.set("j", "semua");
  return q;
}

async function luncurkan(profil: string) {
  const kandidat = BROWSER.filter((p): p is string => Boolean(p) && existsSync(p!));
  if (!kandidat.length) throw new BrowserTidakAda();
  let galat: unknown;
  for (const exe of kandidat) {
    try {
      return await puppeteer.launch({ executablePath: exe, headless: true, userDataDir: profil });
    } catch (e) {
      galat = e;
    }
  }
  throw galat;
}

export async function denganHalamanCetak<T>(req: Request, query: URLSearchParams, kerja: (page: Page) => Promise<T>): Promise<T> {
  const asal = new URL(req.url);
  const profil = mkdtempSync(path.join(tmpdir(), "avera-cetak-"));
  let browser;
  try {
    browser = await luncurkan(profil);
  } catch (e) {
    rmSync(profil, { recursive: true, force: true });
    throw e;
  }
  try {
    // Kuki sesi hanya untuk alamat aplikasi ini (bukan untuk server tile peta)
    const kuki = (req.headers.get("cookie") ?? "").split(/;\s*/).filter((c) => c.includes("=")).map((c) => {
      const i = c.indexOf("=");
      return { name: c.slice(0, i), value: c.slice(i + 1), domain: asal.hostname, path: "/" };
    });
    if (kuki.length) await browser.setCookie(...kuki);
    const page = await browser.newPage();
    await page.setViewport({ width: 1700, height: 1000 });
    await page.goto(`${asal.origin}/laporan/cetak?${query}`, { waitUntil: "networkidle0", timeout: 240_000 });
    await new Promise((r) => setTimeout(r, 3000)); // grafik & tile peta selesai digambar
    return await kerja(page);
  } finally {
    await browser.close();
    rmSync(profil, { recursive: true, force: true });
  }
}

// Header unduhan: nama berkas aman untuk Windows, dengan versi UTF-8
export function headerUnduh(nama: string, ekstensi: string, tipe: string) {
  const bersih = nama.replace(/[\\/:*?"<>|]+/g, "").trim() || "Laporan";
  return {
    "Content-Type": tipe,
    "Content-Disposition": `attachment; filename="${bersih.replace(/[^\x20-\x7e]/g, "")}.${ekstensi}"; filename*=UTF-8''${encodeURIComponent(bersih)}.${ekstensi}`,
    "Cache-Control": "no-store",
  };
}
