"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cakupanLaporan, susunLaporanInventaris, susunLaporanKegiatan } from "@/lib/data/laporan";
import { judulLaporan } from "@/lib/laporan";
import { sesiSaya } from "@/lib/sesi";

// Finalkan laporan: susun ulang data saat ini di server lalu simpan sebagai snapshot terkunci.
export async function finalkanLaporan(jenis: "kegiatan" | "inventaris", kegiatanId: string | null, unitDiminta: string | null) {
  const sesi = await sesiSaya();
  if (sesi.peran === "publik" || sesi.peran === "pimpinan") return { ok: false, pesan: "Akun ini tidak bisa memfinalkan laporan." };
  const unitId = cakupanLaporan(sesi, unitDiminta ?? undefined);
  const data = jenis === "kegiatan"
    ? kegiatanId ? await susunLaporanKegiatan(sesi, kegiatanId, unitId) : null
    : await susunLaporanInventaris(sesi, unitId);
  if (!data) return { ok: false, pesan: "Kegiatan tidak ditemukan." };

  const db = await createClient();
  const { error } = await db.from("laporan_final").insert({
    jenis, kegiatan_id: jenis === "kegiatan" ? kegiatanId : null, unit_id: unitId,
    judul: judulLaporan(data), snapshot: data, difinalkan_nama: sesi.nama,
  });
  if (error) {
    if (error.code === "23505") return { ok: false, pesan: "Laporan ini sudah final." };
    if (error.code === "42501" || /row-level security/i.test(error.message)) {
      return { ok: false, pesan: unitId ? "Akun ini tidak berhak memfinalkan laporan unit kerja ini." : "Hanya Admin Pusat yang bisa memfinalkan laporan nasional." };
    }
    return { ok: false, pesan: error.message };
  }
  revalidatePath("/laporan", "layout");
  return { ok: true };
}
