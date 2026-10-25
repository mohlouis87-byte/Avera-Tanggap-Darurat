"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type HasilJenis = { ok: boolean; pesan?: string; id?: number };

// Admin menambah jenis baru: ikon sementara "no icon", langsung tampil di semua depo dengan stok 0.
// Tanpa alur verifikasi (docs/01 §3). RLS: hanya admin.
export async function tambahJenis(form: FormData): Promise<HasilJenis> {
  const nama = String(form.get("nama") ?? "").trim().replace(/\s+/g, " ");
  const kategori_id = String(form.get("kategori_id") ?? "");
  if (!nama) return { ok: false, pesan: "Nama jenis wajib diisi." };
  if (nama.length > 80) return { ok: false, pesan: "Nama jenis terlalu panjang (maksimal 80 huruf)." };
  if (!kategori_id) return { ok: false, pesan: "Kategori wajib dipilih." };

  const db = await createClient();
  const { data: sama } = await db.from("jenis_sarpras").select("id").ilike("nama", nama).limit(1);
  if (sama?.length) return { ok: false, pesan: `Jenis "${nama}" sudah ada.` };
  const { data: akhir } = await db.from("jenis_sarpras").select("urutan").order("urutan", { ascending: false }).limit(1);

  const { data, error } = await db
    .from("jenis_sarpras")
    .insert({ nama, kategori_id, satuan: "unit", ikon: null, urutan: (akhir?.[0]?.urutan ?? 0) + 1 })
    .select("id");
  if (error) {
    if (/row-level security/i.test(error.message) || error.code === "42501") return { ok: false, pesan: "Hanya Admin Pusat yang bisa menambah jenis." };
    if (error.code === "23505") return { ok: false, pesan: `Jenis "${nama}" sudah ada.` };
    return { ok: false, pesan: error.message };
  }
  revalidatePath("/", "layout");
  return { ok: true, id: data[0].id as number };
}
