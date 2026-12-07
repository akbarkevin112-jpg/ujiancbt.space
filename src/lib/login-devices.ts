/**
 * Perangkat yang sedang masuk ke akun (halaman Akun Saya) — murni, tanpa DB.
 *
 * Admin sekolah dibatasi MAX_ADMIN_SESSIONS perangkat sekaligus: saat masuk di
 * perangkat berikutnya, perangkat yang paling lama tidak dipakai otomatis
 * keluar (dikerjakan fungsi SQL register_login_session).
 */

export const MAX_ADMIN_SESSIONS = 5;

export type DeviceKind = "mobile" | "tablet" | "desktop" | "unknown";

export interface DeviceDescription {
  kind: DeviceKind;
  browser: string | null;
  os: string | null;
  /** Mis. "Chrome di Windows", "Aplikasi Ujian CBT (Android)". */
  label: string;
}

export interface LoginDevice {
  id: string;
  kind: DeviceKind;
  label: string;
  ip: string | null;
  isCurrent: boolean;
  lastActiveLabel: string;
  signedInLabel: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

function detectOs(ua: string): string | null {
  if (/Windows NT/i.test(ua)) return "Windows";
  if (/CrOS/i.test(ua)) return "ChromeOS";
  if (/iPhone|iPod/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Android/i.test(ua)) return "Android";
  // iPadOS 13+ mengaku "Macintosh" — tetap dianggap Mac (tak bisa dibedakan dari UA saja).
  if (/Mac OS X|Macintosh/i.test(ua)) return "Mac";
  if (/Linux/i.test(ua)) return "Linux";
  return null;
}

function detectBrowser(ua: string): string | null {
  if (/SamsungBrowser\//i.test(ua)) return "Samsung Internet";
  if (/Edg(e|A|iOS)?\//i.test(ua)) return "Edge";
  if (/OPR\/|Opera/i.test(ua)) return "Opera";
  if (/UCBrowser\//i.test(ua)) return "UC Browser";
  if (/MiuiBrowser\//i.test(ua)) return "Mi Browser";
  if (/Firefox\/|FxiOS\//i.test(ua)) return "Firefox";
  if (/Chrome\/|CriOS\//i.test(ua)) return "Chrome";
  if (/Safari\//i.test(ua) && /Version\//i.test(ua)) return "Safari";
  return null;
}

/** Ubah user agent jadi nama perangkat yang mudah dikenali guru. */
export function describeUserAgent(userAgent: string | null | undefined): DeviceDescription {
  const ua = (userAgent ?? "").trim();
  if (!ua) return { kind: "unknown", browser: null, os: null, label: "Perangkat tidak dikenal" };

  const os = detectOs(ua);
  const isTablet = os === "iPad" || (os === "Android" && !/Mobile/i.test(ua));
  const isMobile = !isTablet && (os === "iPhone" || os === "Android" || /Mobile/i.test(ua));
  const kind: DeviceKind = isTablet ? "tablet" : isMobile ? "mobile" : os ? "desktop" : "unknown";

  // Aplikasi Android Ujian CBT = WebView ("; wv)").
  if (os === "Android" && /; wv\)/i.test(ua)) {
    return { kind, browser: null, os, label: "Aplikasi Ujian CBT (Android)" };
  }

  const browser = detectBrowser(ua);
  if (browser && os) return { kind, browser, os, label: `${browser} di ${os}` };
  if (browser) return { kind, browser, os, label: browser };
  if (os) return { kind, browser, os, label: `Perangkat ${os}` };
  return { kind: "unknown", browser: null, os: null, label: "Perangkat tidak dikenal" };
}

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** "7 Des 2026, 10.20" (WIB). */
export function formatDeviceDate(iso: string | null | undefined): string {
  const ms = iso ? Date.parse(iso) : Number.NaN;
  if (!Number.isFinite(ms)) return "-";
  return DATE_FMT.format(new Date(ms));
}

/** "baru saja", "5 menit lalu", "3 jam lalu", "2 hari lalu", lalu tanggal. */
export function formatLastActive(iso: string | null | undefined, nowMs: number): string {
  const ms = iso ? Date.parse(iso) : Number.NaN;
  if (!Number.isFinite(ms)) return "-";
  const diffMin = Math.floor((nowMs - ms) / 60_000);
  if (diffMin < 2) return "baru saja";
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;
  return formatDeviceDate(iso);
}

export interface SessionRow {
  id: string;
  created_at: string | null;
  last_active_at: string | null;
  user_agent: string | null;
  ip: string | null;
  is_current: boolean | null;
}

/** Baris list_my_sessions() → data tampilan. Perangkat ini selalu di atas. */
export function toLoginDevices(rows: SessionRow[], nowMs: number): LoginDevice[] {
  const devices = rows
    .filter((r) => isUuid(r.id))
    .map((r) => {
      const desc = describeUserAgent(r.user_agent);
      const isCurrent = r.is_current === true;
      return {
        id: r.id,
        kind: desc.kind,
        label: desc.label,
        ip: r.ip && r.ip !== "unknown" ? r.ip : null,
        isCurrent,
        lastActiveLabel: formatLastActive(r.last_active_at ?? r.created_at, nowMs),
        signedInLabel: formatDeviceDate(r.created_at),
      };
    });
  return devices.sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent));
}
