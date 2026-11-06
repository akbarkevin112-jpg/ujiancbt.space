// Aturan logo sekolah (white-label). Murni tanpa DB supaya mudah diuji unit.

import { getEffectivePlan } from "@/lib/plan";

type LogoInstitution = Parameters<typeof getEffectivePlan>[0] & { logo_url?: string | null };

/**
 * Logo yang boleh ditampilkan: hanya bila paket aktif mencakup logo sekolah.
 * Saat paket turun, logo tetap tersimpan tapi tidak tampil sampai aktif lagi.
 */
export function resolveSchoolLogo(institution: LogoInstitution | null | undefined): string | null {
  if (!institution?.logo_url) return null;
  return getEffectivePlan(institution).limits.canSchoolLogo ? institution.logo_url : null;
}

/** Hanya terima URL hasil /api/upload/image: storage publik Supabase proyek ini. */
export function isAllowedLogoUrl(url: string, supabaseUrl: string | undefined): boolean {
  if (!supabaseUrl) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      parsed.host === new URL(supabaseUrl).host &&
      parsed.pathname.startsWith("/storage/v1/object/public/question-images/")
    );
  } catch {
    return false;
  }
}
