import { describe, it, expect } from "vitest";
import { parseTextToQuestions } from "../base-text-importer";
import { detectJenis, normalizeJenis, parseKeyList, parseAnswerList } from "../detect-type";

describe("detect-type helpers", () => {
  it("normalizeJenis mengenali sinonim", () => {
    expect(normalizeJenis("PG")).toBe("pilihan_ganda");
    expect(normalizeJenis("ganda kompleks")).toBe("ganda_kompleks");
    expect(normalizeJenis("Uraian")).toBe("essay");
    expect(normalizeJenis("benar/salah")).toBe("benar_salah");
    expect(normalizeJenis("isian singkat")).toBe("isian_singkat");
    expect(normalizeJenis("matching")).toBe("menjodohkan");
    expect(normalizeJenis("acak")).toBeNull();
  });

  it("parseKeyList mendukung multi-kunci", () => {
    expect(parseKeyList("A, C")).toEqual(["A", "C"]);
    expect(parseKeyList("A dan D")).toEqual(["A", "D"]);
    expect(parseKeyList("b c e")).toEqual(["B", "C", "E"]);
    expect(parseKeyList("")).toEqual([]);
  });

  it("parseAnswerList memisah alternatif dengan |", () => {
    expect(parseAnswerList("jakarta | DKI Jakarta")).toEqual(["jakarta", "DKI Jakarta"]);
    expect(parseAnswerList("merdeka")).toEqual(["merdeka"]);
  });

  it("detectJenis pakai penanda Tipe lebih dulu", () => {
    expect(detectJenis({ tipeRaw: "essay", optionTexts: ["x", "y"], keyList: ["A"], pairCount: 0, hasAnswerLabel: true })).toBe("essay");
  });

  it("detectJenis heuristik", () => {
    expect(detectJenis({ tipeRaw: null, optionTexts: [], keyList: [], pairCount: 0, hasAnswerLabel: false })).toBe("essay");
    expect(detectJenis({ tipeRaw: null, optionTexts: [], keyList: [], pairCount: 0, hasAnswerLabel: true })).toBe("isian_singkat");
    expect(detectJenis({ tipeRaw: null, optionTexts: ["Benar", "Salah"], keyList: ["A"], pairCount: 0, hasAnswerLabel: true })).toBe("benar_salah");
    expect(detectJenis({ tipeRaw: null, optionTexts: ["a", "b", "c"], keyList: ["A", "C"], pairCount: 0, hasAnswerLabel: true })).toBe("ganda_kompleks");
    expect(detectJenis({ tipeRaw: null, optionTexts: ["a", "b"], keyList: ["A"], pairCount: 0, hasAnswerLabel: true })).toBe("pilihan_ganda");
    expect(detectJenis({ tipeRaw: null, optionTexts: [], keyList: [], pairCount: 2, hasAnswerLabel: false })).toBe("menjodohkan");
  });
});

describe("parseTextToQuestions — backward compatible (PG)", () => {
  it("format lama tetap pilihan ganda", () => {
    const text = `1. Ibukota Indonesia?
A. Jakarta
B. Bandung
Kunci: A`;
    const [q] = parseTextToQuestions(text, "docx");
    expect(q.jenis).toBe("pilihan_ganda");
    expect(q.kunci).toBe("A");
    expect(q.options).toHaveLength(2);
    expect(q.options[0].is_correct).toBe(true);
    expect(q.options[1].is_correct).toBe(false);
  });

  it("kunci tanpa spasi tetap terbaca", () => {
    const [q] = parseTextToQuestions("1. Soal\nA. 1\nB. 2\nKunci:B", "pdf");
    expect(q.kunci).toBe("B");
  });
});

describe("parseTextToQuestions — multi jenis", () => {
  it("ganda kompleks via kunci jamak", () => {
    const text = `1. Pilih bilangan genap.
A. 2
B. 3
C. 4
D. 5
Kunci: A, C`;
    const [q] = parseTextToQuestions(text, "docx");
    expect(q.jenis).toBe("ganda_kompleks");
    expect(q.kunci_list).toEqual(["A", "C"]);
    expect(q.options.filter((o) => o.is_correct).map((o) => o.key)).toEqual(["A", "C"]);
  });

  it("benar/salah dengan kunci kata", () => {
    const text = `2. Bumi itu datar.
A. Benar
B. Salah
Kunci: Salah`;
    const [q] = parseTextToQuestions(text, "docx");
    expect(q.jenis).toBe("benar_salah");
    expect(q.kunci).toBe("B");
    expect(q.options.find((o) => o.key === "B")?.is_correct).toBe(true);
  });

  it("benar/salah dengan kunci singkatan huruf (B/S) — bukan huruf posisi opsi", () => {
    const textBenar = `2. Bumi itu datar.
A. Benar
B. Salah
Kunci: B`;
    const [qBenar] = parseTextToQuestions(textBenar, "docx");
    expect(qBenar.jenis).toBe("benar_salah");
    expect(qBenar.options.find((o) => o.teks === "Benar")?.is_correct).toBe(true);
    expect(qBenar.options.find((o) => o.teks === "Salah")?.is_correct).toBe(false);

    const textSalah = `3. Bumi itu datar.
A. Benar
B. Salah
Kunci: S`;
    const [qSalah] = parseTextToQuestions(textSalah, "docx");
    expect(qSalah.jenis).toBe("benar_salah");
    expect(qSalah.options.find((o) => o.teks === "Salah")?.is_correct).toBe(true);
    expect(qSalah.options.find((o) => o.teks === "Benar")?.is_correct).toBe(false);
  });

  it("essay (tanpa opsi & tanpa jawaban)", () => {
    const text = `3. Jelaskan proses fotosintesis.
Tipe: essay`;
    const [q] = parseTextToQuestions(text, "docx");
    expect(q.jenis).toBe("essay");
    expect(q.options).toHaveLength(0);
  });

  it("isian singkat dengan alternatif jawaban", () => {
    const text = `4. Ibukota Jawa Barat adalah ___
Jawaban: Bandung | Kota Bandung`;
    const [q] = parseTextToQuestions(text, "docx");
    expect(q.jenis).toBe("isian_singkat");
    expect(q.jawaban).toEqual(["Bandung", "Kota Bandung"]);
    expect(q.options.map((o) => o.teks)).toEqual(["Bandung", "Kota Bandung"]);
    expect(q.options.every((o) => o.is_correct)).toBe(true);
  });

  it("menjodohkan via blok Pasangan", () => {
    const text = `5. Jodohkan negara dan ibukota.
Pasangan:
Indonesia = Jakarta
Jepang = Tokyo`;
    const [q] = parseTextToQuestions(text, "docx");
    expect(q.jenis).toBe("menjodohkan");
    expect(q.options).toHaveLength(2);
    expect(q.options[0]).toMatchObject({ teks: "Indonesia", pasangan: "Jakarta" });
    expect(q.options[1]).toMatchObject({ teks: "Jepang", pasangan: "Tokyo" });
  });

  it("penanda Tipe override heuristik", () => {
    const text = `6. Soal dengan dua kunci tapi dipaksa PG.
A. x
B. y
Tipe: pilihan ganda
Kunci: A`;
    const [q] = parseTextToQuestions(text, "docx");
    expect(q.jenis).toBe("pilihan_ganda");
    expect(q.kunci).toBe("A");
  });

  it("bobot eksplisit terbaca", () => {
    const [q] = parseTextToQuestions("1. Soal\nA. 1\nB. 2\nKunci: A\nBobot: 25", "docx");
    expect(q.bobot).toBe(25);
  });
});

describe("parseTextToQuestions — gambar marker", () => {
  it("gambar pada soal & opsi diarahkan ke pemilik yang benar", () => {
    const text = `1. Perhatikan gambar berikut.
[[IMG:0]]
A. [[IMG:1]]
B. Pilihan teks
Kunci: A`;
    const [q] = parseTextToQuestions(text, "docx");
    expect(q.gambarRef).toBe(0);
    const optA = q.options.find((o) => o.key === "A");
    expect(optA?.gambarRef).toBe(1);
    expect(optA?.teks).toBe("");
    expect(q.options.find((o) => o.key === "B")?.teks).toBe("Pilihan teks");
  });

  it("multi soal dalam satu dokumen", () => {
    const text = `1. Soal satu
A. a
B. b
Kunci: A

2. Soal dua
A. c
B. d
Kunci: B`;
    const qs = parseTextToQuestions(text, "docx");
    expect(qs).toHaveLength(2);
    expect(qs[0].nomor).toBe(1);
    expect(qs[1].nomor).toBe(2);
    expect(qs[1].kunci).toBe("B");
  });
});
