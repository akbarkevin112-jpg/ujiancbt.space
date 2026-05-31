import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types";

export interface AuthUser {
  id: string;
  email: string;
}

export interface ActiveSession {
  user: AuthUser;
  profile: Profile;
}

/**
 * Mengambil user Supabase Auth yang sedang aktif.
 * Mengembalikan null jika tidak ada sesi login.
 */
export async function getAuthUser(): Promise<AuthUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;
  return { id: user.id, email: user.email ?? "" };
}

/**
 * Mengambil profil dari tabel `profiles` berdasarkan user ID.
 * Mengembalikan null jika profil belum dibuat (user belum di-onboard).
 */
export async function getCurrentProfile(
  userId: string
): Promise<Profile | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  return (data as Profile) ?? null;
}

/**
 * Mengambil user + profil sekaligus.
 * Mengembalikan null jika tidak ada sesi atau profil.
 */
export async function getActiveUser(): Promise<ActiveSession | null> {
  const user = await getAuthUser();
  if (!user) return null;

  const profile = await getCurrentProfile(user.id);
  if (!profile) return null;

  return { user, profile };
}

/**
 * Mengecek apakah role user sesuai dengan yang diizinkan.
 */
export function hasRole(
  profile: Profile,
  allowedRoles: UserRole[]
): boolean {
  return allowedRoles.includes(profile.role);
}

/**
 * Menentukan path redirect berdasarkan role user.
 */
export function getDashboardPath(role: UserRole): string {
  switch (role) {
    case "admin":
      return "/admin";
    case "teacher":
      return "/teacher";
    default:
      return "/unauthorized";
  }
}
