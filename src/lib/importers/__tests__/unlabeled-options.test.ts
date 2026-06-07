import { describe, it, expect } from "vitest";
import { parseTextToQuestions } from "../base-text-importer";

// Format "lupa label opsi": penulis menulis opsi sebagai baris polos (tanpa
// A./B./C.) antara stem dan "Kunci: <huruf>". Importer harus tetap mendeteksinya
// sebagai pilihan ganda — TANPA merusak format berlabel yang sudah jalan.
describe("opsi tak berlabel + Kunci huruf → pilihan ganda", () => {
  it("baris polos antara stem dan Kunci jadi opsi A–E (kunci D)", () => {
    const text = [
      "48. Program menghitung rata-rata ditulis salah. Jenis error apakah ini?",
      "Syntax Error",
      "Runtime Error",
      "Indentation Error",
      "Logic Error (Error Logika)",
      "Infinite Loop",
      "Kunci: D",
      "Bobot: 2",
    ].join("\n");
    const qs = parseTextToQuestions(text, "docx");
    expect(qs).toHaveLength(1);
    const q = qs[0];
    expect(q.jenis).toBe("pilihan_ganda");
    expect(q.options.map((o) => o.key)).toEqual(["A", "B", "C", "D", "E"]);
    expect(q.options.find((o) => o.is_correct)?.key).toBe("D");
    expect(q.options[3].teks).toContain("Logic Error");
    expect(q.teks_soal).toContain("Jenis error apakah ini?");
    expect(q.teks_soal).not.toContain("Syntax Error"); // opsi tak bocor ke stem
    expect(q.bobot).toBe(2);
  });

  it("stem berakhir '…' juga dikenali (kunci B)", () => {
    const text = [
      "35. Ia menggunakan fitur \"Script to Video\" di CapCut karena…",
      "fitur ini menambah teks dan efek",
      "dapat langsung menyalin teks dari dokumen",
      "mengubah teks menjadi video secara langsung",
      "memotong durasi video",
      "membuat subtitle otomatis",
      "Kunci: B",
    ].join("\n");
    const q = parseTextToQuestions(text, "docx")[0];
    expect(q.jenis).toBe("pilihan_ganda");
    expect(q.options).toHaveLength(5);
    expect(q.options.find((o) => o.is_correct)?.key).toBe("B");
  });

  it("REGRESI: soal PG berlabel A./B. TIDAK berubah", () => {
    const text = ["1. Ibukota Indonesia?", "A. Bandung", "B. Jakarta", "C. Surabaya", "D. Medan", "Kunci: B"].join("\n");
    const q = parseTextToQuestions(text, "docx")[0];
    expect(q.jenis).toBe("pilihan_ganda");
    expect(q.options).toHaveLength(4);
    expect(q.options.find((o) => o.is_correct)?.key).toBe("B");
  });

  it("REGRESI: isian singkat sungguhan (kunci kata) tetap isian", () => {
    const q = parseTextToQuestions(["2. Sebutkan ibukota Indonesia.", "Kunci: Jakarta"].join("\n"), "docx")[0];
    expect(q.jenis).toBe("isian_singkat");
  });

  it("REGRESI: kunci huruf tapi stem 1 baris (tak ada kandidat opsi) tetap bukan PG", () => {
    const q = parseTextToQuestions(["3. Huruf vokal pertama adalah ...", "Kunci: A"].join("\n"), "docx")[0];
    expect(q.jenis).not.toBe("pilihan_ganda");
  });
});
