"use server";

import { cookies } from "next/headers";

const NAMA_BOLEH = ["avera_tampilan_panel", "avera_tampilan_isi", "avera_tampilan_pinjam"];

// Ingat pilihan Kartu | Tabel per bagian halaman (setahun).
export async function simpanTampilan(nama: string, nilai: "kartu" | "tabel") {
  if (!NAMA_BOLEH.includes(nama) || (nilai !== "kartu" && nilai !== "tabel")) return;
  (await cookies()).set(nama, nilai, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
