import { describe, it, expect } from "vitest";
import { latexFromOmmlString, tidyLatex } from "../omml-latex";

const run = (t: string) => `<m:r><m:t>${t}</m:t></m:r>`;

describe("ommlToLatex — konversi OMML ke LaTeX", () => {
  it("pecahan -> \\frac", () => {
    const omml = `<m:oMath><m:f><m:num>${run("1")}</m:num><m:den>${run("2")}</m:den></m:f></m:oMath>`;
    expect(latexFromOmmlString(omml)).toBe("\\frac{1}{2}");
  });

  it("pangkat -> superscript", () => {
    const omml = `<m:oMath><m:sSup><m:e>${run("x")}</m:e><m:sup>${run("2")}</m:sup></m:sSup></m:oMath>`;
    expect(latexFromOmmlString(omml)).toBe("x^{2}");
  });

  it("subscript", () => {
    const omml = `<m:oMath><m:sSub><m:e>${run("a")}</m:e><m:sub>${run("n")}</m:sub></m:sSub></m:oMath>`;
    expect(latexFromOmmlString(omml)).toBe("a_{n}");
  });

  it("akar kuadrat -> \\sqrt tanpa bracket kosong", () => {
    const omml = `<m:oMath><m:rad><m:deg/><m:e>${run("9")}</m:e></m:rad></m:oMath>`;
    const latex = latexFromOmmlString(omml);
    expect(latex).toContain("\\sqrt");
    expect(latex).not.toContain("[]"); // bracket kosong sudah dibersihkan
    expect(latex).toContain("9");
  });

  it("urutan run dipertahankan (a + b)", () => {
    const omml = `<m:oMath>${run("a")}${run("+")}${run("b")}</m:oMath>`;
    expect(latexFromOmmlString(omml)).toBe("a + b");
  });

  it("OMML nyata (run Cambria Math '-2')", () => {
    const omml = `<m:oMath><m:r><w:rPr><w:rFonts w:ascii="Cambria Math"/></w:rPr><m:t>-2</m:t></m:r></m:oMath>`;
    expect(latexFromOmmlString(omml)).toContain("2");
  });

  it("input bukan OMML -> string kosong (defensif)", () => {
    expect(latexFromOmmlString("<p>halo</p>")).toBe("");
    expect(latexFromOmmlString("")).toBe("");
    expect(latexFromOmmlString("bukan xml sama sekali")).toBe("");
  });
});

describe("tidyLatex — kompatibilitas KaTeX", () => {
  it("escape kurawal delimiter & tutup \\right", () => {
    expect(tidyLatex("\\left{\\begin{matrix}a\\\\b\\end{matrix}\\right")).toBe(
      "\\left\\{\\begin{matrix}a\\\\b\\end{matrix}\\right."
    );
  });

  it("bersihkan \\sqrt[] kosong", () => {
    expect(tidyLatex("\\sqrt[]{9}")).toBe("\\sqrt{9}");
  });

  it("string kosong aman", () => {
    expect(tidyLatex("")).toBe("");
  });
});
