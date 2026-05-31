import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Supabase client untuk Server Components, Server Actions, dan Route Handlers.
 * Menggunakan Anon Key + Cookie session — tunduk pada RLS policies.
 * Dipakai untuk operasi Admin/Guru yang terautentikasi.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Diabaikan jika dipanggil dari Server Component (read-only).
            // Middleware akan menangani refresh session.
          }
        },
      },
    }
  );
}

/**
 * Supabase client dengan Service Role Key — BYPASS RLS sepenuhnya.
 * HANYA digunakan di server untuk operasi yang melibatkan data siswa
 * (validasi token, ambil soal, simpan jawaban, dsb).
 * JANGAN PERNAH mengekspos client ini ke browser.
 */
export function createServiceClient() {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      cookies: {
        getAll() {
          return [];
        },
        setAll() {},
      },
    }
  );
}
