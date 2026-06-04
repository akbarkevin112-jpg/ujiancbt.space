import katex from "katex";

/**
 * Render teks yang memuat rumus LaTeX (`$...$` inline atau `$$...$$` display)
 * menjadi HTML ber-KaTeX. Bagian non-rumus dibiarkan apa adanya (mode HTML) atau
 * di-escape (mode teks polos). Aman dipanggil di server maupun klien.
 */

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderOne(latex: string, displayMode: boolean): string {
  const tex = latex.trim();
  if (!tex) return "";
  try {
    return katex.renderToString(tex, {
      throwOnError: false,
      displayMode,
      strict: false,
    });
  } catch {
    // Gagal total -> tampilkan mentah (tetap aman, sudah di-escape).
    return escHtml((displayMode ? "$$" : "$") + tex + (displayMode ? "$$" : "$"));
  }
}

/** Apakah teks kemungkinan memuat rumus LaTeX (`$...$`). */
export function hasMath(input: string | null | undefined): boolean {
  return !!input && /\$[^$]/.test(input);
}

/**
 * @param input teks sumber (boleh memuat HTML bila escapeText=false)
 * @param escapeText true bila `input` teks polos (escape bagian non-rumus);
 *   false bila `input` sudah HTML (mis. konten editor) — jangan di-escape.
 */
export function renderMathToHtml(input: string | null | undefined, escapeText: boolean): string {
  if (!input) return "";
  if (!input.includes("$")) return escapeText ? escHtml(input) : input;

  const re = /\$\$([\s\S]+?)\$\$|\$([^\n$]+?)\$/g;
  let out = "";
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(input))) {
    const before = input.slice(last, m.index);
    out += escapeText ? escHtml(before) : before;
    if (m[1] !== undefined) out += renderOne(m[1], true);
    else out += renderOne(m[2], false);
    last = re.lastIndex;
  }
  const tail = input.slice(last);
  out += escapeText ? escHtml(tail) : tail;
  return out;
}
