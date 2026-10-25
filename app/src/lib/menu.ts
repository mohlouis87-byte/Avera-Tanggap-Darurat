import { LABEL } from "./label";
import type { Peran } from "./sesi";

export type IdMenu = "beranda" | "depo" | "sarpras" | "peminjaman" | "kegiatan" | "laporan" | "log" | "cek";

export type ItemMenu = {
  id: IdMenu;
  href: string;
  label: string;
  // Peran yang memang berhak (tanpa gembok).
  peran: Peran[];
  // Tahap presentasi: Publik boleh membuka menu ini (read-only, total unit saja) walau gembok tetap tampil.
  publikSementara?: boolean;
};

const LOGIN: Peran[] = ["operator", "admin", "pimpinan"];

// Urutan & hak akses menu mengikuti Konsep 3.5.
// Untuk menutup kembali akses Publik setelah login asli dibuat: hapus `publikSementara`.
export const MENU: ItemMenu[] = [
  { id: "beranda", href: "/", label: "Beranda", peran: ["publik", ...LOGIN] },
  { id: "depo", href: "/depo", label: "Depo", peran: LOGIN, publikSementara: true },
  { id: "sarpras", href: "/sarpras", label: LABEL.menuSarpras, peran: LOGIN, publikSementara: true },
  { id: "peminjaman", href: "/peminjaman", label: "Peminjaman", peran: LOGIN },
  { id: "kegiatan", href: "/kegiatan", label: LABEL.kegiatan, peran: LOGIN, publikSementara: true },
  { id: "laporan", href: "/laporan", label: "Laporan", peran: LOGIN },
  { id: "log", href: "/log-aktivitas", label: "Log Aktivitas", peran: ["admin", "pimpinan"] },
  { id: "cek", href: "/cek-data", label: "Cek Data", peran: ["admin", "pimpinan"] },
];

export function menu(id: IdMenu) {
  return MENU.find((m) => m.id === id)!;
}

export function bolehBuka(item: ItemMenu, peran: Peran) {
  return item.peran.includes(peran) || (peran === "publik" && Boolean(item.publikSementara));
}

// Gembok tampil bila peran ini belum berhak penuh (walau sementara masih boleh dibuka).
export function bergembok(item: ItemMenu, peran: Peran) {
  return !item.peran.includes(peran);
}
