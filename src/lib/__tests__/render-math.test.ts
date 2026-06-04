import { describe, it, expect } from "vitest";
import { renderMathToHtml, hasMath } from "../render-math";

describe("hasMath", () => {
  it("deteksi $...$", () => {
    expect(hasMath("Nilai $x^2$")).toBe(true);
    expect(hasMath("teks biasa")).toBe(false);
    expect(hasMath("")).toBe(false);
    expect(hasMath(null)).toBe(false);
  });
});

describe("renderMathToHtml", () => {
  it("merender rumus inline jadi KaTeX HTML", () => {
    const out = renderMathToHtml("Hasil $x^2$ ya", true);
    expect(out).toContain("katex"); // KaTeX membungkus dengan class .katex
    expect(out).toContain("Hasil ");
    expect(out).toContain(" ya");
  });

  it("merender display $$...$$", () => {
    const out = renderMathToHtml("$$\\frac{1}{2}$$", true);
    expect(out).toContain("katex");
  });

  it("teks tanpa rumus: mode teks polos meng-escape HTML", () => {
    expect(renderMathToHtml("<b>x</b>", true)).toBe("&lt;b&gt;x&lt;/b&gt;");
  });

  it("teks tanpa rumus: mode HTML membiarkan markup", () => {
    expect(renderMathToHtml("<b>x</b>", false)).toBe("<b>x</b>");
  });

  it("LaTeX rusak tidak melempar (throwOnError:false)", () => {
    const out = renderMathToHtml("$\\frac{1}{$", true);
    expect(typeof out).toBe("string");
    expect(out.length).toBeGreaterThan(0);
  });

  it("input kosong -> string kosong", () => {
    expect(renderMathToHtml("", true)).toBe("");
    expect(renderMathToHtml(null, false)).toBe("");
  });

  it("merender sistem persamaan (matrix + \\left\\{) tanpa error KaTeX", () => {
    // Persis bentuk LaTeX dari file matematika nyata (hasil konverter OMML).
    const latex = "\\left\\{\\begin{matrix} 2x+5y=7 \\\\ x-3y>10 \\end{matrix}\\right.";
    const out = renderMathToHtml("$" + latex + "$", true);
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
  });

  it("merender pecahan, akar, pangkat tanpa error", () => {
    const out = renderMathToHtml("$\\frac{1}{2}$ dan $\\sqrt{9}$ dan $x^{2}$", true);
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
  });

  it("bagian teks di sekitar rumus tetap ada & ter-escape", () => {
    const out = renderMathToHtml("a < b lalu $x$", true);
    expect(out).toContain("a &lt; b lalu ");
    expect(out).toContain("katex");
  });
});

describe("renderMathToHtml — LaTeX telanjang (bug impor)", () => {
  // Catatan: KaTeX menyimpan sumber TeX di <annotation>, jadi cek keberhasilan
  // render lewat penanda MathML (msub/mfrac/delimiter), bukan absennya string TeX.
  it("membungkus subskrip telanjang x_{1} / x_{2}", () => {
    const out = renderMathToHtml("x_{1} dan x_{2} dari", true);
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
    expect(out).toContain("msub"); // subskrip benar-benar dirender
  });

  it("membungkus \\left(..\\right) dan menyisakan kata 'dan' sebagai teks", () => {
    const out = renderMathToHtml("\\left(-7,0\\right) dan \\left(-5,0\\right)", true);
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
    expect(out).toContain("delimcenter"); // \left..\right dirender sbg delimiter
    expect(out).toContain("> dan <"); // 'dan' tetap teks biasa di antara rumus
  });

  it("membungkus \\frac{..}{..} telanjang penuh", () => {
    const out = renderMathToHtml(
      "Nilai dari \\frac{\\tan 45 + \\cos 0}{\\sin 90} adalah",
      true
    );
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
    expect(out).toContain("mfrac"); // pecahan dirender
    expect(out).toContain("Nilai dari ");
  });

  it("decode &nbsp; (termasuk dua-lapis &amp;nbsp;) jadi spasi biasa", () => {
    const out = renderMathToHtml("a = 5 ,&amp;nbsp;&amp;nbsp; b = 3", true);
    expect(out).not.toContain("nbsp");
  });

  it("merapikan konektor ber-spasi 'd a n' -> 'dan'", () => {
    const out = renderMathToHtml("x_{1} d a n x_{2}", true);
    expect(out).toContain("dan");
    expect(out).not.toMatch(/d a n/);
  });

  it("TIDAK merusak snake_case / path (bukan perintah LaTeX dikenal)", () => {
    const out = renderMathToHtml("nilai_maksimum dan file C:\\Users data", true);
    expect(out).not.toContain("$"); // tak ada yang dibungkus
    expect(out).not.toContain("katex");
    expect(out).toContain("nilai_maksimum");
  });

  it("mode HTML: tetap membungkus rumus telanjang tanpa merusak tag", () => {
    const out = renderMathToHtml("<p>x_{1} nilai</p>", false);
    expect(out).toContain("<p>");
    expect(out).toContain("</p>");
    expect(out).toContain("katex");
  });
});

describe("renderMathToHtml — rumus OMML ter-escape (penyebab teks merah)", () => {
  // Extractor docx meng-`esc()` LaTeX di dalam $...$ sehingga tersimpan
  // ber-entitas; KaTeX harus tetap merender (bukan error merah).
  it("decode &amp;nbsp; di dalam $...$ -> subskrip dirender, bukan error", () => {
    const out = renderMathToHtml("$x_{1} &amp;nbsp; dan &amp;nbsp; x_{2}$", true);
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
    expect(out).toContain("msub");
  });

  it("decode &gt; di dalam $...$ -> pertidaksamaan dirender, bukan error", () => {
    const out = renderMathToHtml("$x - 3y &gt; 10$", true);
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
  });

  it("decode \\left(..\\right) ber-entitas -> delimiter dirender, bukan error", () => {
    const out = renderMathToHtml(
      "$\\left(- 7 , 0\\right) &amp;nbsp; dan &amp;nbsp; \\left(- 5 , 0\\right)$",
      true
    );
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
    expect(out).toContain("delimcenter");
  });

  it("opsi ber-entitas tanpa perintah LaTeX tetap aman (a = 5 , ...)", () => {
    const out = renderMathToHtml("$a = 5 , &amp;nbsp; b = 3 , &amp;nbsp; c = 9$", true);
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
  });

  it("derajat: \\circ setelah angka jadi superskrip (170°)", () => {
    const out = renderMathToHtml("$170\\circ$ dan $\\tan 80\\circ = 5{,}67$", true);
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
    expect(out).toContain("msup"); // ^{\circ} menghasilkan superskrip
  });

  it("derajat: simbol ° setelah angka jadi superskrip", () => {
    const out = renderMathToHtml("$45°$", true);
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
    expect(out).toContain("msup");
  });

  it("komposisi fungsi f \\circ g TIDAK diubah jadi derajat", () => {
    const out = renderMathToHtml("$f \\circ g$", true);
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
    expect(out).not.toContain("msup"); // tetap operator komposisi, bukan superskrip
  });

  it("matriks dgn alignment & (ter-escape) tetap dirender", () => {
    const out = renderMathToHtml(
      "$\\begin{matrix} a &amp; b \\\\ c &amp; d \\end{matrix}$",
      true
    );
    expect(out).toContain("katex");
    expect(out).not.toContain("katex-error");
  });
});
