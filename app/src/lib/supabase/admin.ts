import "server-only";
import { createClient } from "@supabase/supabase-js";

// Klien dengan kunci rahasia: MELEWATI RLS. Hanya untuk tugas server yang terkontrol
// (membuat akun demo, skrip impor). Jangan pernah dipakai untuk membaca data atas nama pengguna.
export function adaKunciRahasia() {
  return Boolean(process.env.SUPABASE_SECRET_KEY);
}

export function createAdminClient() {
  const kunci = process.env.SUPABASE_SECRET_KEY;
  if (!kunci) throw new Error("SUPABASE_SECRET_KEY belum diisi di .env.local");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, kunci, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
