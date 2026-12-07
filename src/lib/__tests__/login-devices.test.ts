import { describe, expect, it } from "vitest";
import {
  describeUserAgent,
  formatLastActive,
  isUuid,
  toLoginDevices,
  type SessionRow,
} from "@/lib/login-devices";

const UA = {
  chromeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  edgeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  samsungAndroid:
    "Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36",
  androidWebView:
    "Mozilla/5.0 (Linux; Android 12; Redmi Note 11; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36",
  androidTablet:
    "Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  safariIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  safariMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15",
  firefoxLinux: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
};

describe("describeUserAgent", () => {
  it("browser + sistem operasi umum", () => {
    expect(describeUserAgent(UA.chromeWindows)).toMatchObject({ label: "Chrome di Windows", kind: "desktop" });
    expect(describeUserAgent(UA.edgeWindows).label).toBe("Edge di Windows");
    expect(describeUserAgent(UA.chromeAndroid)).toMatchObject({ label: "Chrome di Android", kind: "mobile" });
    expect(describeUserAgent(UA.samsungAndroid).label).toBe("Samsung Internet di Android");
    expect(describeUserAgent(UA.safariIphone)).toMatchObject({ label: "Safari di iPhone", kind: "mobile" });
    expect(describeUserAgent(UA.safariMac)).toMatchObject({ label: "Safari di Mac", kind: "desktop" });
    expect(describeUserAgent(UA.firefoxLinux).label).toBe("Firefox di Linux");
  });

  it("tablet Android (tanpa 'Mobile') → tablet", () => {
    expect(describeUserAgent(UA.androidTablet).kind).toBe("tablet");
  });

  it("WebView Android = aplikasi Ujian CBT", () => {
    expect(describeUserAgent(UA.androidWebView)).toMatchObject({ label: "Aplikasi Ujian CBT (Android)", kind: "mobile" });
  });

  it("kosong / tak dikenal", () => {
    expect(describeUserAgent(null).label).toBe("Perangkat tidak dikenal");
    expect(describeUserAgent("node").label).toBe("Perangkat tidak dikenal");
  });
});

describe("formatLastActive", () => {
  const now = Date.parse("2026-12-07T10:00:00+07:00");
  const ago = (min: number) => new Date(now - min * 60_000).toISOString();
  it("relatif sampai seminggu, lalu tanggal WIB", () => {
    expect(formatLastActive(ago(1), now)).toBe("baru saja");
    expect(formatLastActive(ago(25), now)).toBe("25 menit lalu");
    expect(formatLastActive(ago(185), now)).toBe("3 jam lalu");
    expect(formatLastActive(ago(60 * 24 * 2 + 5), now)).toBe("2 hari lalu");
    expect(formatLastActive(ago(60 * 24 * 10), now)).toMatch(/27 Nov 2026/);
  });
  it("tanggal tak valid → '-'", () => {
    expect(formatLastActive(null, now)).toBe("-");
    expect(formatLastActive("bukan tanggal", now)).toBe("-");
  });
});

describe("toLoginDevices", () => {
  const now = Date.parse("2026-12-07T10:00:00+07:00");
  const row = (over: Partial<SessionRow>): SessionRow => ({
    id: "11111111-1111-4111-8111-111111111111",
    created_at: "2026-12-06T01:00:00Z",
    last_active_at: "2026-12-07T02:30:00Z",
    user_agent: UA.chromeWindows,
    ip: "114.10.20.30",
    is_current: false,
    ...over,
  });

  it("perangkat ini selalu paling atas; baris tanpa id sah dibuang", () => {
    const devices = toLoginDevices(
      [
        row({}),
        row({ id: "22222222-2222-4222-8222-222222222222", user_agent: UA.chromeAndroid, is_current: true }),
        row({ id: "bukan-uuid" }),
      ],
      now
    );
    expect(devices.map((d) => d.id)).toEqual([
      "22222222-2222-4222-8222-222222222222",
      "11111111-1111-4111-8111-111111111111",
    ]);
    expect(devices[0]).toMatchObject({ isCurrent: true, label: "Chrome di Android", kind: "mobile" });
    expect(devices[1]).toMatchObject({ lastActiveLabel: "30 menit lalu", ip: "114.10.20.30" });
  });

  it("IP 'unknown' tidak ditampilkan", () => {
    expect(toLoginDevices([row({ ip: "unknown" })], now)[0].ip).toBeNull();
  });
});

describe("isUuid", () => {
  it("hanya UUID", () => {
    expect(isUuid("11111111-1111-4111-8111-111111111111")).toBe(true);
    expect(isUuid("x'; drop table--")).toBe(false);
    expect(isUuid(null)).toBe(false);
  });
});
