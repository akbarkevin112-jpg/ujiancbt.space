// Helper format (pure, client-safe) untuk konsol super admin.

const EVENT_LABELS: Record<string, string> = {
  institution_status_changed: "Status sekolah diubah",
  institution_trial_extended: "Trial diperpanjang",
  institution_plan_changed: "Paket sekolah diubah",
  institution_deleted: "Sekolah dihapus",
  seb_quit_code_generated: "Kode keluar SEB dibuat",
  seb_quit_code_revoked: "Kode keluar SEB dicabut",
  exam_access_granted: "Akses rekap diberikan",
  exam_access_revoked: "Akses rekap dicabut",
};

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
    default:
      return "neutral";
  }
}
