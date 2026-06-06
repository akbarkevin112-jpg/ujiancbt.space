import { describe, it, expect } from "vitest";
import { parseTextToQuestions } from "../base-text-importer";

describe("parseTextToQuestions — stimulus tabel", () => {
  const text = [
    "48. Soal mandiri adalah ....",
    "A. satu",
    "B. dua",
    "E. lima",
    "[[TBL:0]]", // tabel stimulus (hasil ekstraksi) berdiri sendiri
    "49. Isilah bagian rumpang nomor 1 adalah ....",
    "A. visual",
    "B. audio",
    "50. Bagian rumpang nomor 4 pada tabel tersebut adalah ....",
    "A. x",
    "B. y",
    "51. Soal lain yang tak terkait adalah ....",
    "A. p",
    "B. q",
  ].join("\n");

  const qs = parseTextToQuestions(text, "docx");
  const byNo = (n: number) => qs.find((q) => q.nomor === n);

  it("penanda tabel TIDAK tertelan ke opsi terakhir", () => {
    expect(byNo(48)?.options.find((o) => o.key === "E")?.teks).toBe("lima");
  });

  it("penanda tabel jadi stem (stimulus) soal berikutnya", () => {
    expect(byNo(49)?.teks_soal).toContain("[[TBL:0]]");
  });

  it("sticky: soal lanjutan yang merujuk tabel ('rumpang'/'tabel') ikut dapat", () => {
    expect(byNo(50)?.teks_soal).toContain("[[TBL:0]]");
  });

  it("berhenti pada soal yang tak merujuk tabel", () => {
    expect(byNo(51)?.teks_soal).not.toContain("[[TBL:0]]");
    expect(byNo(51)?.teks_soal).toContain("Soal lain");
  });
});

describe("parseTextToQuestions — stimulus teks (mis. dialog) pasca-opsi", () => {
  const text = [
    "1. Pertanyaan pertama adalah ....",
    "A. a1",
    "B. a2",
    "E. a5",
    "Perhatikan teks berikut!", // pembuka stimulus SETELAH opsi → milik soal 2
    "Tokoh A: halo",
    "Tokoh B: hai",
    "2. Berdasarkan teks di atas, jawaban yang tepat adalah ....",
    "A. b1",
    "B. b2",
    "3. Maksud dialog tersebut adalah ....",
    "A. c1",
    "B. c2",
    "4. Soal umum yang tak terkait adalah ....",
    "A. d1",
    "B. d2",
  ].join("\n");

  const qs = parseTextToQuestions(text, "docx");
  const byNo = (n: number) => qs.find((q) => q.nomor === n);

  it("stimulus teks TIDAK tertelan ke opsi terakhir soal 1", () => {
    expect(byNo(1)?.options.find((o) => o.key === "E")?.teks).toBe("a5");
    expect(byNo(1)?.teks_soal).not.toContain("Tokoh A");
  });

  it("stimulus jadi stem soal berikutnya (soal 2)", () => {
    expect(byNo(2)?.teks_soal).toContain("Tokoh A: halo");
    expect(byNo(2)?.teks_soal).toContain("Tokoh B: hai");
  });

  it("sticky: soal yang merujuk ('dialog tersebut') ikut dapat", () => {
    expect(byNo(3)?.teks_soal).toContain("Tokoh A: halo");
  });

  it("berhenti pada soal yang tak merujuk stimulus", () => {
    expect(byNo(4)?.teks_soal).not.toContain("Tokoh A");
    expect(byNo(4)?.teks_soal).toContain("Soal umum");
  });
});
