import { describe, it, expect } from "vitest";
import { safeEqual } from "@/lib/security/safe-equal";

describe("safeEqual", () => {
  it("true untuk string identik", () => {
    expect(safeEqual("rahasia-123", "rahasia-123")).toBe(true);
  });

  it("false untuk string berbeda dengan panjang sama", () => {
    expect(safeEqual("rahasia-123", "rahasia-456")).toBe(false);
  });

  it("false untuk panjang berbeda (tidak melempar)", () => {
    expect(safeEqual("pendek", "jauh-lebih-panjang-dari-itu")).toBe(false);
  });

  it("false untuk string kosong dibanding non-kosong", () => {
    expect(safeEqual("", "x")).toBe(false);
  });

  it("true untuk dua string kosong", () => {
    expect(safeEqual("", "")).toBe(true);
  });
});
