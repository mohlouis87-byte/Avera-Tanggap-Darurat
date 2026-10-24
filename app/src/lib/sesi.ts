import "server-only";
import { cache } from "react";
import { createClient } from "./supabase/server";

export type Peran = "publik" | "operator" | "admin" | "pimpinan";

export type Sesi = {
  peran: Peran;
  nama: string;
  unit: { id: string; nama: string } | null;
  demo: boolean;
};

const PUBLIK: Sesi = { peran: "publik", nama: "Publik", unit: null, demo: false };

// Sesi pengguna saat ini, dibaca dari tabel profil (sumber kebenaran peran, sama dengan RLS).
export const sesiSaya = cache(async (): Promise<Sesi> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return PUBLIK;

  const { data: profil } = await supabase
    .from("profil")
    .select("nama, peran, akun_demo, unit_kerja(id, nama)")
    .eq("user_id", uid)
    .maybeSingle();
  if (!profil) return PUBLIK;

  const unit = profil.unit_kerja as unknown as { id: string; nama: string } | null;
  return {
    peran: profil.peran as Peran,
    nama: profil.nama ?? "Pengguna",
    unit,
    demo: profil.akun_demo,
  };
});

export function modeDemo() {
  return process.env.AVERA_MODE_DEMO === "true";
}
