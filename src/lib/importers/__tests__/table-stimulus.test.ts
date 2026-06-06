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
