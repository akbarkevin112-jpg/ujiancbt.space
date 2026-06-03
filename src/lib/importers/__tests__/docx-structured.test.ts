import { describe, it, expect } from "vitest";
import { parseDocxStructured } from "../docx-structured";

describe("parseDocxStructured — Word auto-numbering", () => {
  it("flat list + kunci di blok akhir", () => {
    const html =
      "<ol>" +
      "<li>Ibukota Indonesia?</li><li>Jakarta</li><li>Bandung</li><li>Surabaya</li>" +
      "<li>Sebelum uang, manusia memakai sistem barter untuk memenuhi kebutuhan...</li><li>opa</li><li>opb</li>" +
      "</ol>" +
      "<p>KUNCI JAWABAN</p><p>1. a</p><p>2. b</p>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[0].jenis).toBe("pilihan_ganda");
    expect(qs[0].nomor).toBe(1);
    expect(qs[0].options).toHaveLength(3);
    expect(qs[0].kunci).toBe("A");
    expect(qs[1].kunci).toBe("B");
  });

  it("kunci dari opsi yang di-bold", () => {
    const html =
      "<ol><li>Pernyataan manakah yang benar tentang inflasi?</li>" +
      "<li>Pernyataan satu salah</li>" +
      "<li><strong>Pernyataan dua benar sekali</strong></li>" +
      "<li>Pernyataan tiga salah</li></ol>";
    const [q] = parseDocxStructured(html);
    expect(q.kunci).toBe("B");
    expect(q.options[1].is_correct).toBe(true);
  });

  it("ganda kompleks bila >=2 opsi bold", () => {
    const html =
      "<ol><li>Pilih bilangan genap berikut ini?</li>" +
      "<li><strong>Dua adalah genap</strong></li>" +
      "<li>Tiga adalah ganjil</li>" +
      "<li><strong>Empat adalah genap</strong></li></ol>";
    const [q] = parseDocxStructured(html);
    expect(q.jenis).toBe("ganda_kompleks");
    expect(q.kunci_list).toEqual(["A", "C"]);
  });

  it("kunci inline di bawah soal", () => {
    const html = "<ol><li>Apa warna langit?</li><li>Merah</li><li>Biru</li></ol><p>Kunci: B</p>";
    const [q] = parseDocxStructured(html);
    expect(q.kunci).toBe("B");
  });

  it("opsi nested di dalam stem", () => {
    const html =
      "<ol><li>Soal dengan opsi bersarang?" +
      "<ol><li>opsi satu</li><li><strong>opsi dua benar</strong></li><li>opsi tiga</li></ol>" +
      "</li></ol>";
    const [q] = parseDocxStructured(html);
    expect(q.teks_soal).toBe("Soal dengan opsi bersarang?");
    expect(q.options).toHaveLength(3);
    expect(q.kunci).toBe("B");
  });

  it("benar/salah terdeteksi", () => {
    const html = "<ol><li>Bumi berbentuk bulat?</li><li>Benar</li><li>Salah</li></ol><p>1. a</p>";
    // tanpa header KUNCI JAWABAN, '1. a' tak dianggap kunci; pakai bold/inline.
    const html2 = "<ol><li>Bumi berbentuk bulat?</li><li><strong>Benar</strong></li><li>Salah</li></ol>";
    expect(parseDocxStructured(html)[0].jenis).toBe("benar_salah");
    const [q2] = parseDocxStructured(html2);
    expect(q2.jenis).toBe("benar_salah");
    expect(q2.kunci).toBe("A");
  });

  it("baris paragraf/tabel setelah opsi tidak jadi opsi", () => {
    const html =
      "<ol><li>Soal pertama tentang pasar?</li><li>a1</li><li>a2</li><li>a3</li><li>a4</li><li>a5</li>" +
      "<li>Perhatikan data tabel permintaan dan penawaran buku tulis di bawah ini berikut</li></ol>" +
      "<p>10.000</p><p>2</p><p>10</p>" +
      "<ol><li>Berapa harga keseimbangan berdasarkan tabel di atas tersebut?</li><li>Rp2.000</li><li>Rp6.000</li></ol>";
    const qs = parseDocxStructured(html);
    expect(qs).toHaveLength(2);
    expect(qs[0].options).toHaveLength(5); // tabel/preamble tidak nyangkut jadi opsi ke-6
    expect(qs[1].teks_soal).toContain("Perhatikan data tabel");
    expect(qs[1].options).toHaveLength(2);
  });
});
