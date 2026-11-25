import { describe, it, expect } from "vitest";
import { convertSupSubHtml, toSubscript, toSuperscript } from "../sup-sub";
import { parseDocxStructured } from "../docx-structured";
import { latexFromOmmlString } from "../omml-latex";

describe("pangkat & indeks format Word", () => {
  it("superscript angka, minus, dan huruf → Unicode", () => {
    expect(toSuperscript("4")).toBe("⁴");
    expect(toSuperscript("−1")).toBe("⁻¹");
    expect(toSuperscript("T")).toBe("ᵀ");
    expect(toSuperscript("n+1")).toBe("ⁿ⁺¹");
  });

  it("subscript → Unicode", () => {
    expect(toSubscript("2")).toBe("₂");
    expect(toSubscript("x")).toBe("ₓ");
  });

  it("karakter tanpa padanan Unicode → notasi ^{…}/_{…}", () => {
    expect(toSuperscript("q+1")).toBe("^{q+1}");
    expect(toSubscript("ab")).toBe("_{ab}");
    expect(toSubscript("max")).toBe("ₘₐₓ");
  });

  it("convertSupSubHtml mengganti tag di HTML mammoth", () => {
    expect(convertSupSubHtml("<p>2x<sup>4</sup> − 3x<sup>3</sup> + H<sub>2</sub>O</p>")).toBe("<p>2x⁴ − 3x³ + H₂O</p>");
    expect(convertSupSubHtml("<p>A<sup><strong>−1</strong></sup></p>")).toBe("<p>A⁻¹</p>");
  });

  it("catatan kaki (sup berisi tautan) dibiarkan", () => {
    const html = '<p>Teks<sup><a href="#footnote-1">[1]</a></sup></p>';
    expect(convertSupSubHtml(html)).toBe(html);
  });
});

describe("opsi matematika yang hanya beda tanda tidak dianggap duplikat", () => {
  it("semua opsi A–E tetap ada dan kunci tepat", () => {
    const html =
      "<p>19. Hasil perkalian suku banyak (x² − x − 2) · (5 − 3x²) adalah . . .</p>" +
      "<p>A. 3x⁴ + 3x³ − 11x² + 5x + 10</p>" +
      "<p>B. 3x⁴ − 3x³ + 11x² + 5x + 10</p>" +
      "<p>C. −3x⁴ − 3x³ + 11x² − 5x + 10</p>" +
      "<p>D. −3x⁴ − 3x³ − 11x² + 5x − 10</p>" +
      "<p>E. −3x⁴ + 3x³ + 11x² − 5x − 10</p>" +
      "<p>Kunci: E</p>";
    const [q] = parseDocxStructured(html);
    expect(q.options).toHaveLength(5);
    expect(q.kunci).toBe("E");
    expect(q.options[2].teks).toBe("−3x⁴ − 3x³ + 11x² − 5x + 10");
  });

  it("kolom 'Jawaban' yang benar-benar sama dengan opsi tetap terbaca sebagai kunci", () => {
    const html =
      "<p>Ibu kota Jawa Barat adalah …</p><p>A. Bandung</p><p>B. Bogor</p><p>C. Bekasi</p><p>A. Bandung</p>" +
      "<p>Organ penghasil empedu adalah …</p><p>A. Hati</p><p>B. Lambung</p>";
    const qs = parseDocxStructured(html);
    expect(qs[0].options).toHaveLength(3);
    expect(qs[0].kunci).toBe("A");
  });
});

describe("nomor ketikan di awal soal", () => {
  it("dibuang walau kalimat pertama masuk lewat jalur pengantar", () => {
    const html =
      "<p>Nilai f(1) dari f(x) = x³ + 1 adalah …</p><p>A. 2</p><p>B. 1</p><p>Kunci: A</p>" +
      "<p>2. Diketahui matriks K = L $x$</p>" +
      "<p>Jika K = L, nilai p adalah . . . .</p><p>A. −2</p><p>B. 2</p><p>Kunci: B</p>";
    const qs = parseDocxStructured(html);
    expect(qs[1].teks_soal.startsWith("Diketahui matriks K")).toBe(true);
    expect(qs[1].kunci).toBe("B");
  });
});

describe("kata biasa di dalam Equation", () => {
  it("' dan ' menjadi \\text{ dan }, variabel tetap variabel", () => {
    const omml =
      '<m:oMath><m:r><m:t>K</m:t></m:r><m:r><m:t xml:space="preserve"> dan </m:t></m:r><m:r><m:t>L</m:t></m:r></m:oMath>';
    expect(latexFromOmmlString(omml)).toBe("K \\text{ dan } L");
    const product = "<m:oMath><m:r><m:t>4ab</m:t></m:r></m:oMath>";
    expect(latexFromOmmlString(product)).not.toContain("\\text");
  });
});
