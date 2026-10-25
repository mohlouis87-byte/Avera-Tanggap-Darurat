"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type HasilPinjam = { ok: boolean; pesan?: string; id?: string };

export type IsianPeminjaman = {
  id?: string;
  mode: "baru" | "rinci";
  unit_id: string;
  peminjam: string;
  pic?: string;
  no_hp_pic?: string;
  kegiatan_id?: string;
  kegiatan_lain?: string;
  rujukan_kejadian?: string;
  lokasi: string;
  tgl_pinjam: string;
  rencana_kembali: string;
  no_surat?: string;
  kondisi_pinjam?: string;
  catatan?: string;
  items: { depo_id: string; jenis_id: number; jumlah: number }[];
  personil: string[];
};

function pesanDb(e: { message: string; code?: string }) {
  if (e.code === "42501" || /row-level security/i.test(e.message)) return "Akun ini tidak berhak mengubah data tersebut.";
  return e.message;
}

function segarkan() {
  revalidatePath("/peminjaman");
  revalidatePath("/depo");
}

// Catat baru (stok di depo berkurang) atau rinci draf/angka PDF (stok tidak berubah). Lihat migrasi 0008.
export async function simpanPeminjaman(isian: IsianPeminjaman): Promise<HasilPinjam> {
  if (isian.no_hp_pic && !/^[0-9+\-\s()]{6,20}$/.test(isian.no_hp_pic)) {
    return { ok: false, pesan: "No. HP PIC hanya boleh berisi angka, spasi, +, -, atau tanda kurung." };
  }
  const db = await createClient();
  const { data, error } = await db.rpc("simpan_peminjaman", {
    p: { ...isian, items: isian.items.map((i) => ({ ...i, jenis_id: String(i.jenis_id), jumlah: String(i.jumlah) })) },
  });
  if (error) return { ok: false, pesan: pesanDb(error) };
  segarkan();
  return { ok: true, id: data as string };
}

// Simpan lokasi berkas surat/BAST yang sudah diunggah klien ke bucket privat 'dokumen'
export async function simpanDokumen(id: string, path: string): Promise<HasilPinjam> {
  const db = await createClient();
  const { data, error } = await db.from("peminjaman").update({ dokumen_path: path }).eq("id", id).select("id");
  if (error) return { ok: false, pesan: pesanDb(error) };
  if (!data?.length) return { ok: false, pesan: "Akun ini tidak berhak mengubah peminjaman ini." };
  segarkan();
  return { ok: true };
}

export async function tandaiKembali(
  id: string, tgl: string, catatan: string, kondisi: { depo_id: string; jenis_id: number; rr: number; rb: number }[],
): Promise<HasilPinjam> {
  const db = await createClient();
  const { error } = await db.rpc("tandai_kembali", { p_id: id, p_tgl: tgl, p_catatan: catatan, p_kondisi: kondisi });
  if (error) return { ok: false, pesan: pesanDb(error) };
  segarkan();
  return { ok: true };
}

// Tautan sementara (10 menit) untuk membuka surat/BAST; Storage RLS memeriksa hak lihat.
export async function tautanDokumen(path: string): Promise<HasilPinjam & { url?: string }> {
  const db = await createClient();
  const { data, error } = await db.storage.from("dokumen").createSignedUrl(path, 600);
  if (error || !data) return { ok: false, pesan: "Dokumen tidak bisa dibuka (tidak berhak atau tidak ditemukan)." };
  return { ok: true, url: data.signedUrl };
}
