// Format angka Indonesia. Setiap angka di layar wajib disertai satuan (CLAUDE.md "Aturan tampilan" no. 1).
const ANGKA = new Intl.NumberFormat("id-ID");

export function angka(n: number | null | undefined) {
  return ANGKA.format(n ?? 0);
}

export function denganSatuan(n: number | null | undefined, satuan: string) {
  return `${angka(n)} ${satuan}`;
}

const TANGGAL = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });

export function tanggal(iso: string | null | undefined) {
  return iso ? TANGGAL.format(new Date(iso)) : "–";
}

// Selisih hari kalender dari hari ini (WIB) ke tanggal ISO (yyyy-mm-dd).
export function hariMenuju(iso: string) {
  const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
  return Math.round((Date.parse(iso) - Date.parse(hariIni)) / 86_400_000);
}
