import { describe, it, expect } from "vitest";
import {
  DURATIONS,
  buildSubscriptionInvoiceItems,
  computePlanPrice,
  durationDiscount,
  durationDiscountTiers,
  isValidDurationMonths,
  maxDurationMonths,
  type DurationOption,
} from "@/lib/marketing";

describe("durationDiscount (berjenjang)", () => {
  it("durasi preset tetap dapat diskon presetnya", () => {
    expect(durationDiscount(1)).toBe(0);
    expect(durationDiscount(3)).toBe(0.05);
    expect(durationDiscount(6)).toBe(0.12);
    expect(durationDiscount(12)).toBe(0.2);
  });

  it("diskon mulai berlaku dari pembelian 2 bulan", () => {
    expect(durationDiscount(1)).toBe(0);
    expect(durationDiscount(2)).toBe(0.05);
  });

  it("durasi custom ikut preset terpanjang yang <= jumlah bulan", () => {
    expect(durationDiscount(4)).toBe(0.05);
    expect(durationDiscount(5)).toBe(0.05);
    expect(durationDiscount(7)).toBe(0.12);
    expect(durationDiscount(11)).toBe(0.12);
  });

  it("di bawah preset terpendek -> tanpa diskon", () => {
    const durations: DurationOption[] = [{ months: 3, label: "3 Bulan", discount: 0.1 }];
    expect(durationDiscount(2, durations)).toBe(0);
  });
});

describe("isValidDurationMonths", () => {
  it("menerima 1..12 bulan, termasuk yang bukan preset", () => {
    for (const m of [1, 2, 4, 5, 7, 12]) expect(isValidDurationMonths(m)).toBe(true);
  });

  it("menolak 0, negatif, pecahan, NaN, dan > 12", () => {
    for (const m of [0, -1, 2.5, NaN, 13]) expect(isValidDurationMonths(m)).toBe(false);
  });

  it("preset lebih panjang dari 12 (disetel super admin) tetap sah", () => {
    const durations: DurationOption[] = [...DURATIONS, { months: 24, label: "24 Bulan", discount: 0.25 }];
    expect(maxDurationMonths(durations)).toBe(24);
    expect(isValidDurationMonths(18, durations)).toBe(true);
    expect(isValidDurationMonths(25, durations)).toBe(false);
  });
});

describe("computePlanPrice durasi custom", () => {
  it("Pro 2 bulan = diskon 5%: 399.000 x 0,95 = 379.050 -> 379.000/bln", () => {
    expect(computePlanPrice(399000, 2)).toEqual({ perMonth: 379000, total: 758000 });
  });

  it("Pro 4 bulan = diskon 5% (ikut 3 bulan), dibulatkan ke ribuan", () => {
    // 399.000 x 0,95 = 379.050 -> 379.000/bln
    expect(computePlanPrice(399000, 4)).toEqual({ perMonth: 379000, total: 1516000 });
  });

  it("harga preset tidak berubah", () => {
    expect(computePlanPrice(399000, 1)).toEqual({ perMonth: 399000, total: 399000 });
    expect(computePlanPrice(399000, 12)).toEqual({ perMonth: 319000, total: 3828000 });
  });
});

describe("durationDiscountTiers", () => {
  it("rentang bulan per tingkat diskon untuk keterangan UI (preset 2 & 3 bulan digabung)", () => {
    expect(durationDiscountTiers()).toEqual([
      { from: 2, to: 5, discount: 0.05 },
      { from: 6, to: 11, discount: 0.12 },
      { from: 12, to: 12, discount: 0.2 },
    ]);
  });

  it("preset dengan diskon berbeda tidak digabung", () => {
    const durations: DurationOption[] = [
      { months: 1, label: "1 Bulan", discount: 0 },
      { months: 2, label: "2 Bulan", discount: 0.03 },
      { months: 3, label: "3 Bulan", discount: 0.05 },
    ];
    expect(durationDiscountTiers(durations)).toEqual([
      { from: 2, to: 2, discount: 0.03 },
      { from: 3, to: 12, discount: 0.05 },
    ]);
  });
});

describe("buildSubscriptionInvoiceItems (rincian invoice per bulan)", () => {
  it("Pro 2 bulan: 1 baris per bulan x 2, dengan keterangan harga normal & diskon", () => {
    expect(buildSubscriptionInvoiceItems("Pro", 399000, 2)).toEqual({
      items: [{ quantity: 2, rate: 379000, description: "Langganan Paket Pro (per bulan) - harga normal Rp 399.000, diskon 5%" }],
      total: 758000,
    });
  });

  it("1 bulan tanpa diskon: tanpa keterangan diskon", () => {
    expect(buildSubscriptionInvoiceItems("Basic", 149000, 1)).toEqual({
      items: [{ quantity: 1, rate: 149000, description: "Langganan Paket Basic (per bulan)" }],
      total: 149000,
    });
  });

  it("total = qty x rate = computePlanPrice().total untuk semua durasi 1-12", () => {
    for (let m = 1; m <= 12; m++) {
      const r = buildSubscriptionInvoiceItems("Pro", 399000, m)!;
      const sum = r.items.reduce((s, it) => s + it.quantity * it.rate, 0);
      expect(sum).toBe(r.total);
      expect(r.total).toBe(computePlanPrice(399000, m).total);
    }
  });

  it("paket gratis / custom tidak bisa ditagih -> null", () => {
    expect(buildSubscriptionInvoiceItems("Gratis", 0, 1)).toBeNull();
    expect(buildSubscriptionInvoiceItems("Institusi", null, 1)).toBeNull();
  });
});
