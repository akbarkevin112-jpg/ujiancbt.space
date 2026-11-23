import { describe, it, expect } from "vitest";
import { planScoreDistribution } from "@/lib/bobot-distribution";
import { distributePoints } from "@/lib/utils";

const total = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) * 100) / 100;

function exam(pg: number, essays: number[], manualPg: Record<number, number> = {}) {
  const qs = [];
  for (let i = 0; i < pg; i++) {
    const manual = manualPg[i] !== undefined;
    qs.push({ id: `pg${i}`, bobot: manual ? manualPg[i] : 1, bobot_manual: manual });
  }
  essays.forEach((b, i) => qs.push({ id: `es${i}`, bobot: b, bobot_manual: true }));
  return qs;
}

describe("distributePoints dengan total custom", () => {
  it("membagi sisa poin tepat", () => {
    const points = distributePoints(40, 70);
    expect(points).toHaveLength(40);
    expect(total(points)).toBe(70);
    expect(points.every((p) => p === 1.7 || p === 1.8)).toBe(true);
  });

  it("default tetap 100", () => {
    expect(total(distributePoints(33))).toBe(100);
  });
});

describe("planScoreDistribution", () => {
  it("bobot manual (esai) tidak diubah, sisa dibagi ke PG → total 100", () => {
    const qs = exam(40, [6, 6, 6, 6, 6]);
    const { plan, error } = planScoreDistribution(qs, "keep_manual");
    expect(error).toBeUndefined();
    expect(plan!.manualCount).toBe(5);
    expect(plan!.manualTotal).toBe(30);
    expect(plan!.remaining).toBe(70);
    expect(plan!.updates).toHaveLength(40);
    expect(plan!.updates.some((u) => u.id.startsWith("es"))).toBe(false);
    expect(total(plan!.updates.map((u) => u.bobot)) + 30).toBe(100);
  });

  it("tetap aman walau diset 100 berkali-kali (bobot manual tidak bergeser)", () => {
    let qs = exam(20, [10, 15]);
    for (let round = 0; round < 3; round++) {
      const { plan } = planScoreDistribution(qs, "keep_manual");
      const byId = new Map(plan!.updates.map((u) => [u.id, u.bobot]));
      qs = qs.map((q) => ({ ...q, bobot: byId.get(q.id) ?? q.bobot }));
    }
    expect(qs.find((q) => q.id === "es0")!.bobot).toBe(10);
    expect(qs.find((q) => q.id === "es1")!.bobot).toBe(15);
    expect(total(qs.map((q) => q.bobot))).toBe(100);
  });

  it("PG yang bobotnya diubah manual juga dipertahankan", () => {
    const qs = exam(10, [20], { 0: 5, 1: 5 });
    const { plan } = planScoreDistribution(qs, "keep_manual");
    expect(plan!.manualCount).toBe(3);
    expect(plan!.updates.map((u) => u.id)).not.toContain("pg0");
    expect(plan!.remaining).toBe(70);
    expect(plan!.autoCount).toBe(8);
  });

  it("tanpa bobot manual = dibagi rata ke semua soal (perilaku lama)", () => {
    const qs = exam(40, []);
    const { plan } = planScoreDistribution(qs, "keep_manual");
    expect(plan!.updates.every((u) => u.bobot === 2.5)).toBe(true);
  });

  it("mode 'all' meratakan semua soal termasuk yang manual", () => {
    const qs = exam(15, [10, 10, 5]);
    const { plan } = planScoreDistribution(qs, "all");
    expect(plan!.updates).toHaveLength(18);
    expect(total(plan!.updates.map((u) => u.bobot))).toBe(100);
  });

  it("menolak bila bobot manual sudah >= 100", () => {
    const { error } = planScoreDistribution(exam(10, [60, 50]), "keep_manual");
    expect(error).toMatch(/Total bobot manual sudah 110/);
  });

  it("menolak bila semua soal berbobot manual", () => {
    const { error } = planScoreDistribution(exam(0, [50, 30]), "keep_manual");
    expect(error).toMatch(/Semua soal berbobot manual/);
  });

  it("menolak bila sisa poin < 0,1 per soal", () => {
    const { error } = planScoreDistribution(exam(20, [99]), "keep_manual");
    expect(error).toMatch(/terlalu kecil/);
  });

  it("ujian tanpa soal", () => {
    expect(planScoreDistribution([], "keep_manual").error).toMatch(/belum memiliki soal/);
  });
});
