"use server";

import { createHmac } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { adaKunciRahasia, createAdminClient } from "@/lib/supabase/admin";
import { modeDemo, type Peran } from "@/lib/sesi";
import { PERAN_LABEL } from "@/lib/label";

// "Ganti peran" untuk tahap presentasi: masuk ke akun demo per peran (dan per unit untuk operator),
// sehingga RLS di database tetap diuji apa adanya. Diganti form login asli setelah disetujui.

export type HasilPeran = { ok: boolean; pesan?: string };

const DOMAIN_DEMO = "avera.test";

function kataSandiDemo(email: string) {
  const rahasia = process.env.AVERA_DEMO_SECRET;
  if (!rahasia) throw new Error("AVERA_DEMO_SECRET belum diisi di .env.local");
  return createHmac("sha256", rahasia).update(email).digest("base64url");
}

export async function pilihPeran(peran: Peran, unitId?: string): Promise<HasilPeran> {
  const supabase = await createClient();

  if (peran === "publik") {
    await supabase.auth.signOut();
    revalidatePath("/", "layout");
    return { ok: true };
  }

  if (!modeDemo()) return { ok: false, pesan: "Mode demo tidak aktif." };
  if (!adaKunciRahasia()) {
    return { ok: false, pesan: "SUPABASE_SECRET_KEY belum diisi di app/.env.local, jadi akun demo belum bisa dibuat." };
  }
  if (!["operator", "admin", "pimpinan"].includes(peran)) return { ok: false, pesan: "Peran tidak dikenal." };
  if (peran === "operator" && !unitId) return { ok: false, pesan: "Pilih unit kerja operator." };

  const admin = createAdminClient();

  let namaUnit: string | null = null;
  if (peran === "operator") {
    const { data: unit } = await admin.from("unit_kerja").select("nama").eq("id", unitId!).maybeSingle();
    if (!unit) return { ok: false, pesan: "Unit kerja tidak ditemukan." };
    namaUnit = unit.nama;
  }

  const email = peran === "operator" ? `demo-operator-${unitId}@${DOMAIN_DEMO}` : `demo-${peran}@${DOMAIN_DEMO}`;
  const password = kataSandiDemo(email);
  const nama = peran === "operator" ? `Operator ${namaUnit!.replace(/^BPBPK\s+/, "")}` : PERAN_LABEL[peran];

  let masuk = await supabase.auth.signInWithPassword({ email, password });
  if (masuk.error) {
    // Akun demo belum ada: buat (terkonfirmasi, tanpa email), lalu coba masuk lagi.
    const dibuat = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      app_metadata: { avera_demo: true },
    });
    if (dibuat.error && !/already/i.test(dibuat.error.message)) {
      return { ok: false, pesan: `Gagal membuat akun demo: ${dibuat.error.message}` };
    }
    if (dibuat.data.user) {
      const { error } = await admin.from("profil").upsert({
        user_id: dibuat.data.user.id,
        nama,
        peran,
        unit_id: peran === "operator" ? unitId : null,
        akun_demo: true,
      });
      if (error) return { ok: false, pesan: `Gagal menyimpan profil: ${error.message}` };
    }
    masuk = await supabase.auth.signInWithPassword({ email, password });
    if (masuk.error) return { ok: false, pesan: `Gagal masuk: ${masuk.error.message}` };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function daftarUnitKerja() {
  const supabase = await createClient();
  const { data } = await supabase.from("unit_kerja").select("id, nama, tipe").order("urutan").order("nama");
  return data ?? [];
}
