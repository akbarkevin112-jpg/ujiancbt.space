import { describe, it, expect } from "vitest";
import { parseCsvToQuestions } from "../csv-importer";

describe("parseCsvToQuestions — multi jenis", () => {
  it("memetakan tipe, kunci jamak, jawaban, gambar, dan pasangan", () => {
    const rows: Record<string, string>[] = [
      { nomor: "1", tipe: "pg", teks_soal: "Ibukota?", opsi_a: "Jakarta", opsi_b: "Bandung", kunci: "A", bobot: "20" },
      { nomor: "2", tipe: "gk", teks_soal: "Genap?", opsi_a: "2", opsi_b: "3", opsi_c: "4", kunci: "A;C", bobot: "20" },
      { nomor: "3", tipe: "bs", teks_soal: "Bumi bulat", opsi_a: "Benar", opsi_b: "Salah", kunci: "A", bobot: "20" },
      { nomor: "4", tipe: "isian", teks_soal: "Ibukota Jabar ___", jawaban: "Bandung|Kota Bandung", bobot: "20" },
      { nomor: "5", tipe: "essay", teks_soal: "Jelaskan", bobot: "20" },
      { nomor: "6", tipe: "menjodohkan", teks_soal: "Jodohkan", opsi_a: "Indonesia=Jakarta", opsi_b: "Jepang=Tokyo", bobot: "20" },
      { nomor: "7", tipe: "pg", teks_soal: "Lihat gambar", gambar_url: "https://cdn/x.png", opsi_a: "Benar", opsi_b: "Salah", opsi_a_gambar: "https://cdn/a.png", kunci: "A", bobot: "20" },
    ];
    const qs = parseCsvToQuestions(rows);

    expect(qs.map((q) => q.jenis)).toEqual([
      "pilihan_ganda", "ganda_kompleks", "benar_salah", "isian_singkat", "essay", "menjodohkan", "pilihan_ganda",
    ]);

    expect(qs[1].kunci_list).toEqual(["A", "C"]);
    expect(qs[1].options.filter((o) => o.is_correct).map((o) => o.key)).toEqual(["A", "C"]);

    expect(qs[2].kunci).toBe("A");
    expect(qs[3].jawaban).toEqual(["Bandung", "Kota Bandung"]);
    expect(qs[4].options).toHaveLength(0);

    expect(qs[5].options).toHaveLength(2);
    expect(qs[5].options[0]).toMatchObject({ teks: "Indonesia", pasangan: "Jakarta" });

    expect(qs[6].gambar).toBe("https://cdn/x.png");
    expect(qs[6].options.find((o) => o.key === "A")?.gambar).toBe("https://cdn/a.png");
  });

  it("tanpa kolom tipe -> auto deteksi", () => {
    const [q] = parseCsvToQuestions([
      { nomor: "1", teks_soal: "Soal", opsi_a: "x", opsi_b: "y", kunci: "A;B" },
    ]);
    expect(q.jenis).toBe("ganda_kompleks");
  });
});
