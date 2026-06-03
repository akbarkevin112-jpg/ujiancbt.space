import { describe, it, expect } from "vitest";
import { normalizeRosterName, cleanRosterName, parseRosterNames } from "@/lib/roster";

describe("normalizeRosterName", () => {
  it("trim, lowercase, dan rapatkan spasi ganda", () => {
    expect(normalizeRosterName("  Andi   Saputra ")).toBe("andi saputra");
    expect(normalizeRosterName("ANDI")).toBe("andi");
  });

  it("menyamakan variasi ejaan yang setara", () => {
    expect(normalizeRosterName("Budi  Santoso")).toBe(normalizeRosterName("budi santoso "));
  });
});

describe("cleanRosterName", () => {
  it("merapikan spasi tapi mempertahankan kapitalisasi asli", () => {
    expect(cleanRosterName("  Citra   Lestari ")).toBe("Citra Lestari");
  });
});

describe("parseRosterNames", () => {
  it("memisah per baris, membuang kosong, merapikan", () => {
    const out = parseRosterNames("Andi Saputra\n  Budi Santoso \n\n\nCitra Lestari\n");
    expect(out).toEqual(["Andi Saputra", "Budi Santoso", "Citra Lestari"]);
  });

  it("dedup case-insensitive, pertahankan bentuk pertama", () => {
    const out = parseRosterNames("Andi\nandi\nANDI  \nBudi");
    expect(out).toEqual(["Andi", "Budi"]);
  });

  it("menangani CRLF (paste dari Excel/Word)", () => {
    const out = parseRosterNames("Siti\r\nRina\r\n");
    expect(out).toEqual(["Siti", "Rina"]);
  });

  it("daftar kosong menghasilkan array kosong", () => {
    expect(parseRosterNames("\n\n   \n")).toEqual([]);
  });
});
