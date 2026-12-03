import { cache } from "react";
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
 *
 * Dibungkus React `cache`: dalam SATU permintaan halaman, banyak fungsi (halaman,
 * aksi data, cek akses) memanggil ini — tanpa cache tiap panggilan = 1 request ke
 * Supabase Auth. Sekarang cukup sekali per permintaan (hemat egress & log).
 *
 * Memakai getClaims(): JWT diverifikasi LOKAL dengan kunci publik ES256 (JWKS,
 * di-cache 10 menit) — tidak ada request ke server Auth tiap panggilan seperti
 * getUser(). Egress Auth dulu 60–90 MB/hari walau tidak ada ujian. Token lama
 * (HS256) otomatis jatuh ke getUser() oleh library. Konsekuensi: sesi yang dicabut
 * dari perangkat lain baru tertolak saat JWT kedaluwarsa (maks. 1 jam); peran &
 * status akun tetap dibaca dari tabel profiles tiap permintaan.
 */
export const getAuthUser = cache(async (): Promise<AuthUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error) {
    // Jaring pengaman: verifikasi lokal gagal (mis. JWKS tak terjangkau) → cara lama.
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user ? { id: user.id, email: user.email ?? "" } : null;
  }
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" };
});

/**
 * Mengambil profil dari tabel `profiles` berdasarkan user ID.
 * Mengembalikan null jika profil belum dibuat (user belum di-onboard).
 */
export const getCurrentProfile = cache(async (userId: string): Promise<Profile | null> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  return (data as Profile) ?? null;
});

/**
 * Mengambil user + profil sekaligus.
 * Mengembalikan null jika tidak ada sesi atau profil.
 */
export const getActiveUser = cache(async (): Promise<ActiveSession | null> => {
  const user = await getAuthUser();
  if (!user) return null;

  const profile = await getCurrentProfile(user.id);
  if (!profile) return null;

  return { user, profile };
});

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
 * hasil, langganan). Mencakup admin sekolah DAN guru mandiri.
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
