import { describe, it, expect } from "vitest";
import { ketuntasanOf, sortResults } from "@/lib/results-sort";

const rows = [
  { nama: "Citra", kelas: "XI-2", score: 62 },
  { nama: "Abdul", kelas: "XI-10", score: 92.5 },
  { nama: "Budi", kelas: "XI-1", score: null },
  { nama: "Dina", kelas: "XI-1", score: 75 },
  { nama: "Eko", kelas: "XI-2", score: 75 },
];

describe("sortResults", () => {
  it("nilai tertinggi → terendah, yang belum dinilai di bawah, nilai sama urut nama", () => {
    expect(sortResults(rows, "score", "desc").map((r) => r.nama)).toEqual(["Abdul", "Dina", "Eko", "Citra", "Budi"]);
  });

  it("nilai terendah → tertinggi, yang belum dinilai tetap di bawah", () => {
    expect(sortResults(rows, "score", "asc").map((r) => r.nama)).toEqual(["Citra", "Dina", "Eko", "Abdul", "Budi"]);
  });

  it("kelas diurut alami (XI-2 sebelum XI-10)", () => {
    expect(sortResults(rows, "kelas", "asc").map((r) => r.kelas)).toEqual(["XI-1", "XI-1", "XI-2", "XI-2", "XI-10"]);
  });

  it("tidak mengubah array asli", () => {
    const copy = [...rows];
    sortResults(rows, "nama", "desc");
    expect(rows).toEqual(copy);
  });
});

describe("ketuntasanOf", () => {
  it("memakai KKM ujian, tepat di KKM = tuntas", () => {
    expect(ketuntasanOf(75, 75)).toBe("tuntas");
    expect(ketuntasanOf(74.99, 75)).toBe("belum");
    expect(ketuntasanOf(70, 70)).toBe("tuntas");
    expect(ketuntasanOf(null, 75)).toBe("pending");
  });
});
