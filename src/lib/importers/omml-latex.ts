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

interface MathNode {
  textContent: string | null;
  firstChild: MathNode | null;
  ownerDocument?: { createTextNode(text: string): MathNode } | null;
  removeChild(child: MathNode): void;
  appendChild(child: MathNode): void;
  getElementsByTagName?(name: string): { length: number; item(i: number): MathNode | null };
}

const CONNECTIVE = /^(dan|atau|maka|jika|untuk|dengan|adalah|yang|dari|oleh|serta|and|or|if|then|for)$/i;
const MATH_SYMBOL = /[=+\-−×·÷/^_{}()[\]<>≤≥\d]/;

/**
 * Kata biasa yang diketik di dalam Equation (mis. " dan ") dipecah konverter
 * menjadi variabel miring "d a n". Ganti dulu dengan penanda angka (konverter
 * membiarkan angka utuh), lalu kembalikan sebagai \text{…} setelah konversi.
 */
function protectWordRuns(node: unknown): Map<string, string> {
  const words = new Map<string, string>();
  const root = node as MathNode;
  const list = root.getElementsByTagName?.("m:t");
  if (!list || !root.ownerDocument) return words;
  for (let i = 0; i < list.length; i++) {
    const t = list.item(i);
    const text = t?.textContent ?? "";
    const trimmed = text.trim();
    if (!t || !/[A-Za-z]{2,}/.test(trimmed) || MATH_SYMBOL.test(trimmed)) continue;
    if (!/\s/.test(text) && !CONNECTIVE.test(trimmed)) continue; // "ab" tanpa spasi = perkalian variabel
    const key = `90${String(words.size).padStart(3, "0")}751`;
    words.set(key, text.replace(/\s+/g, " "));
    while (t.firstChild) t.removeChild(t.firstChild);
    t.appendChild(root.ownerDocument.createTextNode(key));
  }
  return words;
}

const latexText = (s: string) => s.replace(/([\\{}$&#%_^~])/g, "\\$1");

/** Inti: dari node DOM `<m:oMath>` (mis. dari @xmldom/xmldom) -> LaTeX. */
export function latexFromOmmlNode(node: unknown): string {
  try {
    const words = protectWordRuns(node);
    const mml = omml2mathml(node);
    if (!mml) return "";
    const mathml = typeof mml === "string" ? mml : mml.outerHTML ?? mml.toString();
    if (!mathml || !/<math/i.test(mathml)) return "";
    let latex = tidyLatex(MathMLToLaTeX.convert(mathml));
    for (const [key, text] of words) latex = latex.split(key).join(`\\text{${latexText(text)}}`);
    return latex;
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
