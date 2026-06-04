import { describe, it, expect } from "vitest";
import { validateParsedQuestions, getImportValidationSummary } from "../validate-import";
import { parseTextToQuestions } from "../base-text-importer";
import type { ParsedQuestion } from "../types";

function base(partial: Partial<ParsedQuestion>): ParsedQuestion {
  return {
    nomor: 1,
    teks_soal: "Soal",
    options: [],
    kunci: null,
    bobot: 10,
    ...partial,
  };
}

describe("validateParsedQuestions — per jenis", () => {
  it("PG valid tanpa error", () => {
    const [row] = validateParsedQuestions([
      base({ jenis: "pilihan_ganda", kunci: "A", options: [
        { key: "A", teks: "x", is_correct: true },
        { key: "B", teks: "y", is_correct: false },
      ] }),
    ]);
    expect(row._errors).toEqual([]);
  });

  it("PG tanpa kunci -> peringatan (boleh import, set manual)", () => {
    const [row] = validateParsedQuestions([
      base({ jenis: "pilihan_ganda", kunci: null, options: [
        { key: "A", teks: "x" }, { key: "B", teks: "y" },
      ] }),
    ]);
    expect(row._errors).toHaveLength(0);
    expect(row._warnings.join(" ")).toContain("Kunci belum terbaca");
  });

  it("ganda kompleks valid; kunci ke opsi tak ada -> error", () => {
    const ok = validateParsedQuestions([
      base({ jenis: "ganda_kompleks", kunci_list: ["A", "C"], options: [
        { key: "A", teks: "1", is_correct: true },
        { key: "B", teks: "2" },
        { key: "C", teks: "3", is_correct: true },
      ] }),
    ])[0];
    expect(ok._errors).toEqual([]);

    const bad = validateParsedQuestions([
      base({ jenis: "ganda_kompleks", kunci_list: ["A", "E"], options: [
        { key: "A", teks: "1" }, { key: "B", teks: "2" },
      ] }),
    ])[0];
    expect(bad._errors).toContain("Kunci 'E' menunjuk ke opsi yang tidak ada");
  });

  it("benar/salah harus 2 opsi", () => {
    const bad = validateParsedQuestions([
      base({ jenis: "benar_salah", kunci: "A", options: [
        { key: "A", teks: "Benar" }, { key: "B", teks: "Salah" }, { key: "C", teks: "Ragu" },
      ] }),
    ])[0];
    expect(bad._errors).toContain("Benar/Salah harus punya tepat 2 opsi");
  });

  it("essay cukup teks soal", () => {
    const [row] = validateParsedQuestions([base({ jenis: "essay", options: [] })]);
    expect(row._errors).toEqual([]);
  });

  it("isian singkat butuh jawaban", () => {
    const ok = validateParsedQuestions([
      base({ jenis: "isian_singkat", jawaban: ["bandung"], options: [{ key: "A", teks: "bandung", is_correct: true }] }),
    ])[0];
    expect(ok._errors).toEqual([]);

    const bad = validateParsedQuestions([base({ jenis: "isian_singkat", jawaban: [], options: [] })])[0];
    expect(bad._errors.some((e) => e.includes("alternatif jawaban"))).toBe(true);
  });

  it("menjodohkan butuh >= 2 pasangan lengkap", () => {
    const bad = validateParsedQuestions([
      base({ jenis: "menjodohkan", options: [{ key: "A", teks: "Indonesia", pasangan: "Jakarta", is_correct: true }] }),
    ])[0];
    expect(bad._errors.some((e) => e.includes("2 pasangan"))).toBe(true);
  });

  it("opsi & soal boleh hanya gambar (tanpa teks)", () => {
    const [row] = validateParsedQuestions([
      base({
        jenis: "pilihan_ganda",
        teks_soal: "",
        gambarRef: 0,
        kunci: "A",
        options: [
          { key: "A", teks: "", gambarRef: 1, is_correct: true },
          { key: "B", teks: "teks biasa" },
        ],
      }),
    ]);
    expect(row._errors).toEqual([]);
  });

  it("bobot: pakai dari file bila ada, selain itu 0 (tidak auto-bagi)", () => {
    const rows = validateParsedQuestions([
      base({ bobot: null, kunci: "A", options: [{ key: "A", teks: "x" }, { key: "B", teks: "y" }] }),
      base({ nomor: 2, bobot: 25, kunci: "A", options: [{ key: "A", teks: "x" }, { key: "B", teks: "y" }] }),
    ]);
    expect(rows[0].bobot).toBe(0);
    expect(rows[1].bobot).toBe(25);
    expect(rows[0]._warnings.join(" ")).not.toContain("otomatis");
  });

  it("PG dgn opsi <2 (mis. opsi rumus/gambar tak terbaca) -> fallback Essay tanpa error", () => {
    const [row] = validateParsedQuestions([
      base({ jenis: "pilihan_ganda", kunci: null, options: [{ key: "A", teks: "0" }] }),
    ]);
    expect(row.jenis).toBe("essay");
    expect(row._errors).toHaveLength(0);
    expect(row.options).toEqual([]);
  });

  it("kunci ada tapi opsi tak terbaca (gambar/persamaan) -> tetap PG + opsi placeholder + kunci ditandai", () => {
    // Parser sempat menandai essay karena opsi (gambar persamaan matematika) tak
    // terbaca, TAPI kunci ada -> harus jadi Pilihan Ganda, bukan essay.
    const [row] = validateParsedQuestions([base({ jenis: "essay", kunci: "D", options: [] })]);
    expect(row.jenis).toBe("pilihan_ganda");
    expect(row._errors).toHaveLength(0);
    expect(row.options.length).toBeGreaterThanOrEqual(4);
    expect(row.options.find((o) => o.is_correct)?.key).toBe("D");
    expect(row._warnings.join(" ")).toContain("Pilihan Ganda");
  });

  it("essay TANPA kunci tetap essay (tidak di-rescue)", () => {
    const [row] = validateParsedQuestions([base({ jenis: "essay", kunci: null, options: [] })]);
    expect(row.jenis).toBe("essay");
  });

  it("PG dgn opsi gambar (tanpa teks) tetap PG, bukan essay", () => {
    const [row] = validateParsedQuestions([
      base({
        jenis: "pilihan_ganda",
        kunci: "A",
        options: [
          { key: "A", teks: "", gambar: "https://x/a.png", is_correct: true },
          { key: "B", teks: "", gambar: "https://x/b.png" },
        ],
      }),
    ]);
    expect(row.jenis).toBe("pilihan_ganda");
    expect(row._errors).toHaveLength(0);
  });

  it("integrasi: dokumen campuran lewat parser semuanya valid", () => {
    const text = `1. Ibukota Indonesia?
A. Jakarta
B. Bandung
Kunci: A

2. Pilih genap.
A. 2
B. 3
C. 4
Kunci: A, C

3. Jelaskan fotosintesis.
Tipe: essay

4. Ibukota Jabar ___
Jawaban: Bandung | Kota Bandung

5. Jodohkan.
Pasangan:
Indonesia = Jakarta
Jepang = Tokyo`;
    const rows = validateParsedQuestions(parseTextToQuestions(text, "docx"));
    const summary = getImportValidationSummary(rows);
    expect(rows.map((r) => r.jenis)).toEqual([
      "pilihan_ganda", "ganda_kompleks", "essay", "isian_singkat", "menjodohkan",
    ]);
    expect(summary.errors).toBe(0);
  });
});
