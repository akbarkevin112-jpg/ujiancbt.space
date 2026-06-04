/**
 * Konversi rumus Word (OMML, `<m:oMath>`) menjadi LaTeX siap-render KaTeX.
 *
 * Pipeline pure-JS (aman di serverless, tanpa binary):
 *   OMML --omml2mathml--> MathML --mathml-to-latex--> LaTeX --tidy--> KaTeX
 *
 * Semua fungsi DEFENSIF: gagal apa pun -> kembalikan "" agar pemanggil bisa
 * melewati rumus tanpa merusak impor (tak pernah lebih buruk dari sebelumnya).
 */
import omml2mathml from "omml2mathml";
import { MathMLToLaTeX } from "mathml-to-latex";
import { DOMParser } from "@xmldom/xmldom";

const MATH_NS =
  'xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math" ' +
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

/** Rapikan output mathml-to-latex agar valid/baik di KaTeX. */
export function tidyLatex(raw: string): string {
  let s = (raw ?? "").trim();
  if (!s) return "";
  // KaTeX butuh kurawal delimiter di-escape: `\left{` -> `\left\{`, `\right}` -> `\right\}`.
  s = s.replace(/\\left\{/g, "\\left\\{").replace(/\\right\}/g, "\\right\\}");
  // `\right` di akhir tanpa delimiter (mis. sistem persamaan dgn endChr kosong) -> `\right.`
  s = s.replace(/\\right(\s*)$/g, "\\right.$1");
  // `\left` di akhir tanpa delimiter (jarang) -> `\left.`
  s = s.replace(/\\left(\s*)$/g, "\\left.$1");
  // akar tanpa indeks: `\sqrt[]{` -> `\sqrt{` (KaTeX tak suka bracket kosong)
  s = s.replace(/\\sqrt\[\s*\]/g, "\\sqrt");
  s = s.replace(/\s+/g, " ").trim();
  return s;
}

/** Inti: dari node DOM `<m:oMath>` (mis. dari @xmldom/xmldom) -> LaTeX. */
export function latexFromOmmlNode(node: unknown): string {
  try {
    const mml = omml2mathml(node);
    if (!mml) return "";
    const mathml = typeof mml === "string" ? mml : mml.outerHTML ?? mml.toString();
    if (!mathml || !/<math/i.test(mathml)) return "";
    return tidyLatex(MathMLToLaTeX.convert(mathml));
  } catch {
    return "";
  }
}

/** Versi string: bungkus fragmen `<m:oMath>` dgn namespace lalu konversi. */
export function latexFromOmmlString(ommlXml: string): string {
  try {
    if (!ommlXml || !/<m:oMath[\s>]/.test(ommlXml)) return "";
    const withNs = ommlXml.replace(/^(\s*<m:oMath)(\s|>)/, `$1 ${MATH_NS}$2`);
    const doc = new DOMParser().parseFromString(withNs, "text/xml");
    return latexFromOmmlNode(doc.documentElement);
  } catch {
    return "";
  }
}
