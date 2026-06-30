import { createClient } from "@/lib/supabase/server";
import type { Profile, ProfileStatus, UserRole } from "@/types";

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
 * Mengecek apakah profile sudah boleh mengakses dashboard operasional.
 */
export function isProfileActive(
  profile: Pick<Profile, "status">
): boolean {
  return profile.status === "active";
}

/**
 * Menentukan path redirect berdasarkan role user.
 */
export function getDashboardPath(role: UserRole): string {
  switch (role) {
    case "admin":
    case "teacher_solo":
      // Guru mandiri memakai ulang shell /admin (pengalaman tenant sendiri).
      return "/admin";
    case "teacher":
      return "/teacher";
    case "super_admin":
      return "/super-admin";
    default:
      return "/unauthorized";
  }
}

/**
 * Pengelola tenant = punya kuasa penuh atas institusinya sendiri (ujian, roster,
 * rapor, hasil, langganan). Mencakup admin sekolah DAN guru mandiri.
 * Tidak mencakup guru di bawah admin (role "teacher").
 */
export function isTenantManager(role: UserRole): boolean {
  return role === "admin" || role === "teacher_solo";
}

/** True khusus guru mandiri (tenant individual yang dikelola sendiri). */
export function isSoloTeacher(role: UserRole): boolean {
  return role === "teacher_solo";
}

/**
 * Menentukan redirect setelah login berdasarkan role dan status approval.
 */
export function getPostLoginPath(
  profile: Pick<Profile, "role" | "status">
): string {
  if (!isProfileActive(profile)) return "/pending-approval";
  return getDashboardPath(profile.role);
}

export function getProfileStatusDisplay(status: ProfileStatus): {
  label: string;
  title: string;
  description: string;
} {
  switch (status) {
    case "pending":
      return {
        label: "Menunggu Approval",
        title: "Pengajuan akun guru sedang ditinjau",
        description:
          "Admin perlu menyetujui akun Anda sebelum dashboard guru bisa digunakan.",
      };
    case "rejected":
      return {
        label: "Ditolak",
        title: "Pengajuan akun belum disetujui",
        description:
          "Akun ini belum dapat digunakan. Hubungi admin jika data perlu diperbaiki.",
      };
    case "suspended":
      return {
        label: "Dinonaktifkan",
        title: "Akun sedang dinonaktifkan",
        description:
          "Akses dashboard untuk akun ini sedang ditahan. Hubungi admin untuk informasi lanjutan.",
      };
    default:
      return {
        label: "Aktif",
        title: "Akun aktif",
        description: "Akun ini sudah bisa mengakses dashboard sesuai role.",
      };
  }
}
