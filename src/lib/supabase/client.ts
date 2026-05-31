import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase client untuk digunakan di Client Components (browser).
 * Menggunakan Anon Key — tunduk pada RLS policies.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
