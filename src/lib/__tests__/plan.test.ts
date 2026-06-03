import { describe, it, expect } from "vitest";
import { getEffectivePlan } from "@/lib/plan";

const base = {
  plan: "gratis" as const,
  status: "trial" as const,
  trial_ends_at: null as string | null,
  founding: false,
  max_concurrent_students: 50,
};

const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString();

describe("getEffectivePlan", () => {
  it("founding → unlimited (Institusi), cap dari kolom", () => {
    const p = getEffectivePlan({ ...base, founding: true, max_concurrent_students: 100000 });
    expect(p.plan).toBe("institusi");
    expect(p.limits.maxConcurrentStudents).toBe(100000);
    expect(p.isTrial).toBe(false);
  });

  it("trial aktif → Pro dengan sisa hari", () => {
    const p = getEffectivePlan({ ...base, status: "trial", trial_ends_at: inDays(2) });
    expect(p.plan).toBe("pro");
    expect(p.isTrial).toBe(true);
    expect(p.trialDaysLeft).toBeGreaterThan(0);
    expect(p.limits.maxConcurrentStudents).toBe(300);
  });

  it("trial habis → Gratis (cap 50)", () => {
    const p = getEffectivePlan({ ...base, status: "trial", trial_ends_at: inDays(-1) });
    expect(p.plan).toBe("gratis");
    expect(p.isTrial).toBe(false);
    expect(p.limits.maxConcurrentStudents).toBe(50);
    expect(p.limits.canImport).toBe(false);
  });

  it("berbayar (status active) → hormati plan tersimpan", () => {
    const p = getEffectivePlan({ ...base, status: "active", plan: "basic" });
    expect(p.plan).toBe("basic");
    expect(p.limits.maxConcurrentStudents).toBe(100);
    expect(p.limits.canImport).toBe(true);
  });

  it("gratis (non-trial, non-founding) → cap 50", () => {
    const p = getEffectivePlan({ ...base, status: "canceled", plan: "gratis" });
    expect(p.plan).toBe("gratis");
    expect(p.limits.maxConcurrentStudents).toBe(50);
  });
});
