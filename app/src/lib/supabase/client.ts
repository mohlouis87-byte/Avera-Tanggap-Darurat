import { createBrowserClient } from "@supabase/ssr";

// Klien Supabase untuk Client Component (kunci publishable, RLS berlaku).
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
