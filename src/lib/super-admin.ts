/**
 * Allowlist Super Admin — pengaman berlapis. Akses super admin HANYA sah bila
 * `profiles.role = 'super_admin'` DAN email user ada di allowlist ini.
 *
 * Jadi, walau ada yang menyetel role='super_admin' langsung di DB untuk akun
 * lain (mis. DB bocor/diutak-atik), akun itu TETAP tidak bisa masuk konsol
 * super admin kecuali emailnya di allowlist. FAIL-CLOSED.
 *
 * Allowlist diambil dari env `SUPER_ADMIN_EMAILS` (dipisah koma). Bila env tak
 * diset, fallback ke DEFAULT di bawah.
 */
const DEFAULT_SUPER_ADMINS = ["akbarkevin112@gmail.com"];

export function superAdminAllowlist(): string[] {
  const env = process.env.SUPER_ADMIN_EMAILS;
  if (env && env.trim()) {
    return env
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }
  return DEFAULT_SUPER_ADMINS.map((s) => s.toLowerCase());
}

export function isEmailSuperAdmin(email: string | null | undefined): boolean {
  if (!email) return false;
  return superAdminAllowlist().includes(email.trim().toLowerCase());
}

/** Super admin SAH = role super_admin DAN email di allowlist. */
export function isSuperAdmin(
  session: { user: { email?: string | null }; profile: { role: string } } | null | undefined
): boolean {
  return (
    !!session &&
    session.profile.role === "super_admin" &&
    isEmailSuperAdmin(session.user.email)
  );
}
