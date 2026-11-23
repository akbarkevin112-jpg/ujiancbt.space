import { describe, it, expect } from "vitest";
import { FOLDER_NAME_MAX, NO_FOLDER, countByFolder, matchesFolder, normalizeFolderName } from "@/lib/exam-folders";

describe("normalizeFolderName", () => {
  it("merapikan spasi", () => {
    expect(normalizeFolderName("  ASAS   2026 ")).toBe("ASAS 2026");
  });

  it("menolak nama kosong, bukan teks, atau terlalu panjang", () => {
    expect(normalizeFolderName("   ")).toBeNull();
    expect(normalizeFolderName(null)).toBeNull();
    expect(normalizeFolderName(42)).toBeNull();
    expect(normalizeFolderName("a".repeat(FOLDER_NAME_MAX + 1))).toBeNull();
    expect(normalizeFolderName("a".repeat(FOLDER_NAME_MAX))).toHaveLength(FOLDER_NAME_MAX);
  });
});

describe("matchesFolder & countByFolder", () => {
  const exams = [{ folder_id: "f1" }, { folder_id: "f1" }, { folder_id: "f2" }, { folder_id: null }, {}];

  it("filter semua, per folder, dan tanpa folder", () => {
    expect(exams.filter((e) => matchesFolder(e, "all"))).toHaveLength(5);
    expect(exams.filter((e) => matchesFolder(e, "f1"))).toHaveLength(2);
    expect(exams.filter((e) => matchesFolder(e, NO_FOLDER))).toHaveLength(2);
  });

  it("menghitung ujian per folder", () => {
    expect(countByFolder(exams)).toEqual({ f1: 2, f2: 1, [NO_FOLDER]: 2 });
  });
});
