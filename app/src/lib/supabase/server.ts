import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";

// Klien Supabase untuk Server Component, Server Action, dan Route Handler.
// Memakai kunci publishable + sesi pengguna, jadi RLS tetap berlaku.
export async function createClient() {
  // supabase-js memeriksa masa berlaku token dengan Date.now(); pastikan ini hanya berjalan saat permintaan.
  await connection();
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Dipanggil dari Server Component: aman diabaikan karena proxy menyegarkan sesi.
          }
        },
      },
    },
  );
}
