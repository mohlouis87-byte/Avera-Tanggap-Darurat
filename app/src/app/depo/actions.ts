"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Semua aksi memakai sesi pengguna: RLS menentukan boleh/tidaknya (operator hanya unitnya, pimpinan tidak bisa).
// Perubahan tercatat otomatis di log_aktivitas oleh trigger database.

export type Hasil = { ok: boolean; pesan?: string };

const gagal = (pesan: string): Hasil => ({ ok: false, pesan });

function pesanDb(e: { message: string; code?: string }) {
  if (e.code === "42501" || /row-level security/i.test(e.message)) return "Akun ini tidak berhak mengubah data tersebut.";
  return e.message;
}

function angka(v: FormDataEntryValue | null) {
  const n = Number(v ?? 0);
  return Number.isInteger(n) && n >= 0 ? n : NaN;
}

// Simpan satu baris inventaris (depo × jenis). Angka yang tidak konsisten tetap disimpan;
// database memberi tanda "perlu cek". Tanda dari impor PDF dihapus karena operator sudah memeriksa.
export async function simpanInventaris(form: FormData): Promise<Hasil> {
  const depo_id = String(form.get("depo_id") ?? "");
  const jenis_id = Number(form.get("jenis_id"));
  const nilai = {
    stok: angka(form.get("stok")),
    di_depo: angka(form.get("di_depo")),
    dipinjam: angka(form.get("dipinjam")),
    baik: angka(form.get("baik")),
    rusak_ringan: angka(form.get("rusak_ringan")),
    rusak_berat: angka(form.get("rusak_berat")),
  };
  if (!depo_id || !jenis_id) return gagal("Depo dan jenis wajib dipilih.");
  if (Object.values(nilai).some(Number.isNaN)) return gagal("Semua angka harus bilangan bulat 0 atau lebih.");
  // Browser mengirim baris baru textarea sebagai \r\n; samakan agar tidak tercatat sebagai perubahan
  const keterangan = String(form.get("keterangan") ?? "").replace(/\r\n?/g, "\n").trim() || null;

  const db = await createClient();
  const { data, error } = await db
    .from("inventaris")
    .upsert({ depo_id, jenis_id, ...nilai, keterangan, flags: [], sumber: null }, { onConflict: "depo_id,jenis_id" })
    .select("flags");
  if (error) return gagal(pesanDb(error));
  if (!data?.length) return gagal("Akun ini tidak berhak mengubah data tersebut.");
  revalidatePath("/depo");
  const flags = (data[0].flags as string[]) ?? [];
  return { ok: true, pesan: flags.length ? "Tersimpan, ditandai perlu cek karena angkanya belum cocok." : "Tersimpan." };
}

export async function mutasiUnit(form: FormData): Promise<Hasil> {
  const db = await createClient();
  const { error } = await db.rpc("mutasi_unit", {
    p_dari: String(form.get("dari") ?? ""),
    p_ke: String(form.get("ke") ?? ""),
    p_jenis: Number(form.get("jenis_id")),
    p_jumlah: Number(form.get("jumlah")),
    p_kondisi: String(form.get("kondisi") ?? "baik"),
    p_catatan: String(form.get("catatan") ?? ""),
  });
  if (error) return gagal(pesanDb(error));
  revalidatePath("/depo");
  return { ok: true, pesan: "Mutasi tercatat." };
}

// Tambah / ubah depo
export async function simpanDepo(form: FormData): Promise<Hasil> {
  const id = String(form.get("id") ?? "");
  const unit_id = String(form.get("unit_id") ?? "");
  const nama = String(form.get("nama") ?? "").trim();
  if (!nama) return gagal("Nama depo wajib diisi.");
  const latTeks = String(form.get("lat") ?? "").trim();
  const lngTeks = String(form.get("lng") ?? "").trim();
  const lat = latTeks ? Number(latTeks) : null;
  const lng = lngTeks ? Number(lngTeks) : null;
  if ((lat === null) !== (lng === null)) return gagal("Isi lintang dan bujur sekaligus, atau kosongkan keduanya.");
  if (lat !== null && (!Number.isFinite(lat) || lat < -11.5 || lat > 6.5)) return gagal("Lintang di luar wilayah Indonesia (−11,5 sampai 6,5).");
  if (lng !== null && (!Number.isFinite(lng) || lng < 94 || lng > 141.5)) return gagal("Bujur di luar wilayah Indonesia (94 sampai 141,5).");
  const sumber = String(form.get("sumber_koordinat") ?? "") || null;

  const isian = {
    nama,
    alamat: String(form.get("alamat") ?? "").trim() || null,
    pic: String(form.get("pic") ?? "").trim() || null,
    lat, lng,
    sumber_koordinat: lat === null ? null : (sumber ?? "manual"),
  };
  const db = await createClient();
  const q = id
    ? db.from("depo").update(isian).eq("id", id).select("id")
    : db.from("depo").insert({ ...isian, id: `d-${unit_id}-${Date.now().toString(36)}`, unit_id }).select("id");
  const { data, error } = await q;
  if (error) return gagal(pesanDb(error));
  if (!data?.length) return gagal("Akun ini tidak berhak mengubah depo tersebut.");
  revalidatePath("/depo");
  return { ok: true, pesan: id ? "Depo diperbarui." : "Depo ditambahkan." };
}

async function stokDepo(depoId: string) {
  const db = await createClient();
  const { data } = await db.from("inventaris").select("stok").eq("depo_id", depoId);
  return (data ?? []).reduce((a, r) => a + (r.stok as number), 0);
}

// aksi: nonaktifkan | aktifkan | hapus | pulihkan
export async function ubahStatusDepo(id: string, aksi: "nonaktifkan" | "aktifkan" | "hapus" | "pulihkan"): Promise<Hasil> {
  if ((aksi === "nonaktifkan" || aksi === "hapus") && (await stokDepo(id)) > 0) {
    return gagal("Depo masih menyimpan unit. Pindahkan dulu lewat Mutasi antar depo.");
  }
  const isian =
    aksi === "nonaktifkan" ? { aktif: false }
    : aksi === "aktifkan" ? { aktif: true }
    : aksi === "hapus" ? { dihapus_pada: new Date().toISOString(), aktif: false }
    : { dihapus_pada: null, aktif: true };
  const db = await createClient();
  const { data, error } = await db.from("depo").update(isian).eq("id", id).select("id");
  if (error) return gagal(pesanDb(error));
  if (!data?.length) return gagal("Akun ini tidak berhak mengubah depo tersebut.");
  revalidatePath("/depo");
  return { ok: true };
}

// Tim TD
export async function tambahPersonil(form: FormData): Promise<Hasil> {
  const unit_id = String(form.get("unit_id") ?? "");
  const nama = String(form.get("nama") ?? "").trim();
  if (!nama) return gagal("Nama wajib diisi.");
  const no_hp = String(form.get("no_hp") ?? "").trim() || null;
  if (no_hp && !/^[0-9+\-\s()]{6,20}$/.test(no_hp)) return gagal("No. HP hanya boleh berisi angka, spasi, +, -, atau tanda kurung.");
  const db = await createClient();
  const { data, error } = await db
    .from("personil")
    .insert({
      unit_id, nama,
      peran: String(form.get("peran") ?? "").trim() || null,
      keahlian: String(form.get("keahlian") ?? "").trim() || null,
      no_hp,
    })
    .select("id");
  if (error) return gagal(pesanDb(error));
  if (!data?.length) return gagal("Akun ini tidak berhak menambah personil unit ini.");
  revalidatePath("/depo");
  return { ok: true };
}

export async function hapusPersonil(id: string): Promise<Hasil> {
  const db = await createClient();
  const { data, error } = await db.from("personil").update({ dihapus_pada: new Date().toISOString() }).eq("id", id).select("id");
  if (error) return gagal(pesanDb(error));
  if (!data?.length) return gagal("Akun ini tidak berhak menghapus personil ini.");
  revalidatePath("/depo");
  return { ok: true };
}
