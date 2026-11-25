// Helper format (pure, client-safe) untuk konsol super admin.

const EVENT_LABELS: Record<string, string> = {
  institution_status_changed: "Status sekolah diubah",
  institution_trial_extended: "Trial diperpanjang",
  institution_plan_changed: "Paket sekolah diubah",
  institution_overrides_changed: "Override sekolah diubah",
  institution_deleted: "Sekolah dihapus",
  school_registered: "Sekolah mendaftar",
  school_registered_oauth: "Sekolah mendaftar (Google)",
  solo_teacher_registered: "Guru mandiri mendaftar",
  teacher_joined_via_invite: "Guru bergabung",
  member_status_changed: "Status akun diubah",
  member_role_changed: "Peran akun diubah",
  member_password_reset: "Sandi akun direset",
  member_deleted: "Akun dihapus",
  invite_revoked: "Undangan dicabut",
  subscription_paid_auto: "Langganan dibayar (otomatis)",
  subscription_paid_ipaymu: "Langganan dibayar (iPaymu)", // riwayat lama, iPaymu sudah dihapus
  billing_record_added: "Pembayaran dicatat",
  billing_record_deleted: "Catatan pembayaran dihapus",
  platform_settings_updated: "Pengaturan platform diubah",
  pricing_updated: "Harga & paket diubah",
  seb_quit_code_generated: "Kode keluar SEB dibuat",
  seb_quit_code_revoked: "Kode keluar SEB dicabut",
  exam_access_granted: "Akses rekap diberikan",
  exam_access_revoked: "Akses rekap dicabut",
  profile_updated: "Profil akun diperbarui",
  password_changed: "Password diganti sendiri",
};

/** Jenis event audit yang dikenal (untuk filter UI). Modul biasa (client-safe). */
export const AUDIT_EVENT_TYPES = [
  "school_registered",
  "school_registered_oauth",
  "teacher_joined_via_invite",
  "institution_status_changed",
  "institution_trial_extended",
  "institution_plan_changed",
  "institution_overrides_changed",
  "institution_deleted",
  "member_status_changed",
  "member_role_changed",
  "member_password_reset",
  "member_deleted",
  "invite_revoked",
  "billing_record_added",
  "billing_record_deleted",
  "platform_settings_updated",
  "pricing_updated",
  "profile_updated",
  "password_changed",
] as const;

export function eventLabel(type: string): string {
  if (EVENT_LABELS[type]) return EVENT_LABELS[type];
  return type
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function eventTone(type: string): "danger" | "warning" | "success" | "info" | "neutral" {
  if (type.includes("deleted") || type.includes("revoked")) return "danger";
  if (type.includes("suspend")) return "warning";
  if (type.includes("granted") || type.includes("extended")) return "success";
  if (type.includes("plan") || type.includes("status")) return "info";
  return "neutral";
}

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "—";
  const diff = Date.now() - then;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "baru saja";
  if (min < 60) return `${min} menit lalu`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} jam lalu`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export function planBadgeVariant(planKey: string): "success" | "info" | "warning" | "neutral" | "purple" {
  switch (planKey) {
    case "institusi":
      return "purple";
    case "pro":
      return "success";
    case "basic":
      return "info";
    case "guru":
      return "warning";
    default:
      return "neutral";
  }
}
