import { describe, it, expect } from "vitest";
import { isMonitorMaintenance, MONITOR_MAINTENANCE_UNTIL } from "@/lib/monitor-maintenance";

describe("isMonitorMaintenance", () => {
  it("aktif sampai 9 Desember 2026 00.00 WIB, lalu monitor kembali otomatis", () => {
    expect(MONITOR_MAINTENANCE_UNTIL).toBe("2026-12-09T00:00:00+07:00");
    expect(isMonitorMaintenance(Date.parse("2026-12-05T08:00:00+07:00"))).toBe(true);
    expect(isMonitorMaintenance(Date.parse("2026-12-08T23:59:00+07:00"))).toBe(true);
    expect(isMonitorMaintenance(Date.parse("2026-12-09T00:00:00+07:00"))).toBe(false);
    expect(isMonitorMaintenance(Date.parse("2026-12-10T07:00:00+07:00"))).toBe(false);
  });
});
