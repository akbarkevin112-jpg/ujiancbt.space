import { describe, it, expect } from "vitest";
import { computeTax, computePlanPrice, PPN_RATE } from "@/lib/marketing";

describe("computeTax", () => {
  it("PPN 11% dari subtotal, dibulatkan ke rupiah terdekat", () => {
    expect(PPN_RATE).toBe(0.11);
    expect(computeTax(319000)).toBe(Math.round(319000 * 0.11));
    expect(computeTax(100000)).toBe(11000);
  });

  it("subtotal 0 atau negatif -> pajak 0", () => {
    expect(computeTax(0)).toBe(0);
    expect(computeTax(-5000)).toBe(0);
  });

  it("konsisten dengan computePlanPrice (total paket Pro 12 bulan)", () => {
    const { total } = computePlanPrice(319000, 12, [{ months: 12, label: "12 Bulan", discount: 0.2 }]);
    expect(total).not.toBeNull();
    const tax = computeTax(total as number);
    expect(tax).toBeGreaterThan(0);
    expect((total as number) + tax).toBeGreaterThan(total as number);
  });
});
