import { describe, it, expect } from "vitest";
import { computeBusinessMetrics, emptyBusinessMetrics, type BusinessMetricsInput } from "../platform-metrics";

const row = (status: string, plan: string, sessions: number): BusinessMetricsInput => ({
  status,
  effectivePlanKey: plan,
  studentSessionCount: sessions,
});

describe("computeBusinessMetrics", () => {
  it("kembalikan nol untuk daftar kosong", () => {
    expect(computeBusinessMetrics([])).toEqual(emptyBusinessMetrics());
  });

  it("hitung sekolah berbayar (active & non-gratis)", () => {
    const rows = [
      row("active", "pro", 10),
      row("active", "basic", 5),
      row("active", "gratis", 0), // gratis -> tidak dihitung berbayar
      row("trial", "pro", 2),
      row("suspended", "pro", 0),
      row("founding_free", "institusi", 99), // founding gratis -> bukan berbayar
    ];
    const m = computeBusinessMetrics(rows);
    expect(m.paidSchools).toBe(2);
  });

  it("konversi = bayar / (bayar + trial)", () => {
    const rows = [
      row("active", "pro", 0),
      row("active", "pro", 0),
      row("trial", "pro", 0),
      row("trial", "pro", 0),
    ];
    // 2 bayar, 2 trial -> 2/4 = 0.5
    expect(computeBusinessMetrics(rows).conversionRate).toBeCloseTo(0.5);
  });

  it("konversi 0 bila tak ada bayar maupun trial", () => {
    const rows = [row("suspended", "pro", 0), row("active", "gratis", 0)];
    expect(computeBusinessMetrics(rows).conversionRate).toBe(0);
  });

  it("churn = suspended / total", () => {
    const rows = [row("active", "pro", 0), row("suspended", "pro", 0), row("suspended", "basic", 0), row("trial", "pro", 0)];
    // 2 suspended / 4 total = 0.5
    expect(computeBusinessMetrics(rows).churnRate).toBeCloseTo(0.5);
  });

  it("rata-rata sesi per sekolah", () => {
    const rows = [row("active", "pro", 10), row("trial", "pro", 20), row("gratis" as string, "gratis", 0)];
    // (10+20+0)/3 = 10
    expect(computeBusinessMetrics(rows).avgSessionsPerSchool).toBeCloseTo(10);
  });
});
