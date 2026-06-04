import { describe, it, expect } from "vitest";
import { formatPoin, distributePoints } from "@/lib/utils";

describe("formatPoin", () => {
  it("bilangan bulat tanpa desimal", () => {
    expect(formatPoin(1)).toBe("1");
    expect(formatPoin(100)).toBe("100");
    expect(formatPoin(0)).toBe("0");
  });

  it("pecahan dipangkas tanpa nol berlebih", () => {
    expect(formatPoin(2.5)).toBe("2.5");
    expect(formatPoin(3.34)).toBe("3.34");
    expect(formatPoin(3.3)).toBe("3.3");
  });

  it("merapikan derau float", () => {
    expect(formatPoin(99.90000000001)).toBe("99.9");
    expect(formatPoin(3.3400000000001)).toBe("3.34");
  });

  it("nilai tak hingga/NaN → 0", () => {
    expect(formatPoin(NaN)).toBe("0");
    expect(formatPoin(Infinity)).toBe("0");
  });
});

describe("distributePoints", () => {
  const sum = (arr: number[]) => Math.round(arr.reduce((a, b) => a + b, 0) * 100) / 100;

  it("total selalu tepat 100 untuk berbagai jumlah soal", () => {
    for (const n of [1, 2, 3, 5, 7, 10, 25, 30, 33, 40, 50, 99, 100]) {
      const points = distributePoints(n);
      expect(points).toHaveLength(n);
      expect(sum(points)).toBe(100);
    }
  });

  it("40 soal → semua 2.5", () => {
    expect(distributePoints(40)).toEqual(Array(40).fill(2.5));
  });

  it("30 soal → 10×3.4 + 20×3.3 (maks 1 desimal)", () => {
    const points = distributePoints(30);
    expect(points.filter((p) => p === 3.4)).toHaveLength(10);
    expect(points.filter((p) => p === 3.3)).toHaveLength(20);
  });

  it("jumlah tidak valid → array kosong", () => {
    expect(distributePoints(0)).toEqual([]);
    expect(distributePoints(-5)).toEqual([]);
  });
});
