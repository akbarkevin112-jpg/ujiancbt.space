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
