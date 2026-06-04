import katex from "katex";

/**
 * Render teks yang memuat rumus LaTeX (`$...$` inline atau `$$...$$` display)
 * menjadi HTML ber-KaTeX. Bagian non-rumus dibiarkan apa adanya (mode HTML) atau
 * di-escape (mode teks polos). Aman dipanggil di server maupun klien.
 *
 * Selain rumus ber-`$`, modul ini juga MEMBUNGKUS LaTeX "telanjang" yang sering
 * muncul dari dokumen impor (penulis mengetik `\frac{..}`, `x_{1}`, `\left(..\right)`,
 * `\circ` sebagai teks biasa tanpa `$...$`). Tanpa ini, rumus tampil mentah.
 */

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/* ── Pembersihan teks impor "kotor" ─────────────────────────────────────── */

function safeCodePoint(cp: number): string {
  if (!Number.isFinite(cp) || cp < 0 || cp > 0x10ffff) return "";
  if (cp === 0xa0) return " "; // nbsp -> spasi biasa
  try {
    return String.fromCodePoint(cp);
  } catch {
    return "";
  }
}

/**
 * Decode entitas HTML yang "bocor" sebagai teks dari dokumen sumber (hasil paste
 * dari web/PDF, atau dokumen yang dua kali ter-escape): `&nbsp;`, `&amp;`, `&lt;`,
 * `&gt;`, `&quot;`, `&#39;`, numerik `&#160;` / `&#xA0;`. `&amp;` diurai lebih dulu
 * agar bentuk dua-lapis seperti `&amp;nbsp;` ikut menjadi spasi.
 */
function decodeEntities(s: string): string {
  if (!s.includes("&")) return s;
  return s
    .replace(/&amp;/gi, "&")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&(?:#39|apos);/gi, "'")
    .replace(/&#(\d+);/g, (_m, d: string) => safeCodePoint(parseInt(d, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, h: string) => safeCodePoint(parseInt(h, 16)));
}

/**
 * Beberapa dokumen sumber meletak-spasi tiap huruf kata penghubung
 * ("d a n", "a t a u", ...). Rapikan hanya untuk daftar kata yang aman supaya
 * tidak merusak label opsi ("A B C") atau koordinat ("P Q R").
 */
const CONNECTORS = [
  "dan", "atau", "dari", "dengan", "adalah", "yang", "untuk", "pada", "maka", "jika",
];
const CONNECTOR_RES = CONNECTORS.map((w) => ({
  w,
  re: new RegExp(`(?<![\\p{L}])${w.split("").join("[ \\u00a0]+")}(?![\\p{L}])`, "giu"),
}));
function deSpaceConnectors(s: string): string {
  if (!/[  ]/.test(s)) return s;
  let r = s;
  for (const { w, re } of CONNECTOR_RES) r = r.replace(re, w);
  return r;
}

/* ── Auto-wrap LaTeX telanjang ──────────────────────────────────────────── */

// Hanya perintah LaTeX yang dikenal yang dibungkus (mencegah teks biasa seperti
// path "C:\Users" ikut terbungkus).
const LATEX_COMMANDS = new Set([
  "frac", "dfrac", "tfrac", "cfrac", "binom", "sqrt", "left", "right", "over", "atop",
  "sum", "prod", "int", "oint", "iint", "iiint", "lim", "liminf", "limsup", "sup", "inf", "max", "min",
  "sin", "cos", "tan", "cot", "sec", "csc", "sinh", "cosh", "tanh", "arcsin", "arccos", "arctan",
  "log", "ln", "lg", "exp", "deg", "gcd", "bmod", "pmod",
  "times", "div", "cdot", "cdots", "ldots", "dots", "vdots", "ddots", "pm", "mp", "ast", "star", "circ", "bullet",
  "leq", "geq", "le", "ge", "neq", "ne", "approx", "equiv", "cong", "sim", "simeq", "propto", "perp", "parallel", "mid",
  "infty", "partial", "nabla", "forall", "exists", "nexists", "emptyset", "varnothing",
  "in", "notin", "ni", "subset", "supset", "subseteq", "supseteq", "cup", "cap", "setminus",
  "rightarrow", "leftarrow", "Rightarrow", "Leftarrow", "leftrightarrow", "Leftrightarrow", "to", "mapsto", "implies", "iff",
  "alpha", "beta", "gamma", "delta", "epsilon", "varepsilon", "zeta", "eta", "theta", "vartheta", "iota", "kappa",
  "lambda", "mu", "nu", "xi", "pi", "varpi", "rho", "varrho", "sigma", "varsigma", "tau", "upsilon",
  "phi", "varphi", "chi", "psi", "omega",
  "Gamma", "Delta", "Theta", "Lambda", "Xi", "Pi", "Sigma", "Upsilon", "Phi", "Psi", "Omega",
  "vec", "hat", "bar", "tilde", "overline", "underline", "widehat", "widetilde", "overrightarrow", "dot", "ddot",
  "text", "mathrm", "mathbf", "mathit", "mathsf", "mathcal", "mathbb", "boldsymbol", "operatorname",
  "angle", "triangle", "square", "quad", "qquad",
  "begin", "end", "langle", "rangle", "lfloor", "rfloor", "lceil", "rceil", "prime",
]);
const TWO_ARG = new Set(["frac", "dfrac", "tfrac", "cfrac", "binom"]);
const ONE_ARG = new Set([
  "sqrt", "vec", "hat", "bar", "tilde", "overline", "underline", "widehat", "widetilde",
  "overrightarrow", "dot", "ddot", "text", "mathrm", "mathbf", "mathit", "mathsf",
  "mathcal", "mathbb", "boldsymbol", "operatorname",
]);

function isLetter(ch: string): boolean {
  return (ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z");
}
function isAlnum(ch: string): boolean {
  return isLetter(ch) || (ch >= "0" && ch <= "9");
}
function isSpace(ch: string): boolean {
  if (!ch) return false;
  const c = ch.charCodeAt(0);
  return c === 32 || c === 9 || c === 0xa0;
}
function skipSpaces(s: string, i: number): number {
  while (i < s.length && isSpace(s[i])) i++;
  return i;
}
function readBraceGroup(s: string, i: number): number {
  if (s[i] !== "{") return -1;
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === "{") depth++;
    else if (s[j] === "}") {
      depth--;
      if (depth === 0) return j + 1;
    }
  }
  return -1;
}
/** Konsumsi rantai `_{..}`/`^{..}`/`_x`/`^x` mulai dari i; kembalikan indeks akhir. */
function readSubSup(s: string, i: number): number {
  let j = i;
  for (;;) {
    const k = skipSpaces(s, j);
    if (s[k] !== "_" && s[k] !== "^") break;
    const m = skipSpaces(s, k + 1);
    if (s[m] === "{") {
      const e = readBraceGroup(s, m);
      if (e < 0) break;
      j = e;
      continue;
    }
    if (s[m] === "\\") {
      const cmd = /^\\[a-zA-Z]+/.exec(s.slice(m));
      if (!cmd) break;
      j = m + cmd[0].length;
      continue;
    }
    if (isAlnum(s[m] || "")) {
      j = m + 1;
      continue;
    }
    break;
  }
  return j;
}

/** Apakah ada atom LaTeX mulai di posisi i? kembalikan indeks akhir (>i) atau i. */
function matchAtom(s: string, i: number, prevChar: string): number {
  const ch = s[i];

  // 1) Perintah backslash yang dikenal.
  if (ch === "\\") {
    const cm = /^\\([a-zA-Z]+)/.exec(s.slice(i));
    if (!cm) return i;
    const name = cm[1];
    if (!LATEX_COMMANDS.has(name)) return i;
    let j = i + cm[0].length;

    if (name === "left") {
      let d = skipSpaces(s, j);
      if (s[d] === "\\") {
        const dc = /^\\[a-zA-Z]+|^\\./.exec(s.slice(d));
        d += dc ? dc[0].length : 1;
      } else if (d < s.length) {
        d += 1;
      }
      const ri = s.indexOf("\\right", d);
      if (ri < 0) {
        j = d;
      } else {
        let r = skipSpaces(s, ri + "\\right".length);
        if (s[r] === "\\") {
          const dc = /^\\[a-zA-Z]+|^\\./.exec(s.slice(r));
          r += dc ? dc[0].length : 1;
        } else if (r < s.length) {
          r += 1;
        }
        j = r;
      }
    } else if (TWO_ARG.has(name)) {
      for (let a = 0; a < 2; a++) {
        const k = skipSpaces(s, j);
        if (s[k] !== "{") break;
        const e = readBraceGroup(s, k);
        if (e < 0) break;
        j = e;
      }
    } else if (ONE_ARG.has(name)) {
      let k = skipSpaces(s, j);
      if (s[k] === "[") {
        const e = s.indexOf("]", k);
        if (e > 0) k = e + 1;
      }
      k = skipSpaces(s, k);
      if (s[k] === "{") {
        const e = readBraceGroup(s, k);
        if (e > 0) j = e;
      }
    }
    return readSubSup(s, j);
  }

  // 2) Basis + subskrip/superskrip (mis. x_{1}, x^2, H_2).
  if (isAlnum(ch)) {
    const k = skipSpaces(s, i + 1);
    if (s[k] !== "_" && s[k] !== "^") return i;
    const after = skipSpaces(s, k + 1);
    const braced = s[after] === "{";
    if (!braced) {
      // Bentuk telanjang: hindari merusak snake_case / nilai_max.
      if (isLetter(prevChar)) return i;
      if (!isAlnum(s[after] || "")) return i;
    }
    const e = readSubSup(s, i + 1);
    return e > i + 1 ? e : i;
  }

  return i;
}

/** Bungkus tiap atom LaTeX telanjang di sebuah segmen teks dengan `$...$`. */
function wrapBareLatex(seg: string): string {
  if (!seg || (!seg.includes("\\") && !/[_^]/.test(seg))) return seg;
  let out = "";
  let i = 0;
  const n = seg.length;
  while (i < n) {
    const prev = i > 0 ? seg[i - 1] : "";
    const end = matchAtom(seg, i, prev);
    if (end > i) {
      out += "$" + seg.slice(i, end) + "$";
      i = end;
    } else {
      out += seg[i];
      i++;
    }
  }
  return out;
}

/**
 * Proses tiap segmen di luar tag HTML & di luar rumus `$...$` yang sudah ada:
 * decode entitas (mode teks polos), rapikan konektor, dan bungkus LaTeX telanjang.
 */
function preprocess(input: string, escapeText: boolean): string {
  const parts = input.split(/(<[^>]+>|\$\$[\s\S]+?\$\$|\$[^\n$]+?\$)/g);
  for (let i = 0; i < parts.length; i += 2) {
    let seg = parts[i];
    if (!seg) continue;
    if (escapeText) seg = decodeEntities(seg);
    seg = deSpaceConnectors(seg);
    seg = wrapBareLatex(seg);
    parts[i] = seg;
  }
  return parts.join("");
}

/* ── Render KaTeX ───────────────────────────────────────────────────────── */

function renderOne(latex: string, displayMode: boolean): string {
  // LaTeX dari impor sering ter-escape HTML (extractor docx meng-`esc()` rumus:
  // `>` -> `&gt;`, `&` -> `&amp;`, nbsp -> `&amp;nbsp;`). KaTeX butuh bentuk
  // mentah, jadi decode dulu — bila tidak, `&`/`&gt;` membuat KaTeX gagal total
  // dan menampilkan rumus mentah berwarna merah.
  let tex = deSpaceConnectors(decodeEntities(latex)).trim();
  // Derajat: `\circ` / `°` setelah angka harus superskrip (170° bukan 170∘).
  // Hanya yang mengikuti angka — agar komposisi fungsi `f \circ g` tak berubah.
  tex = tex
    .replace(/(\d)\s*\\circ(?![a-zA-Z])/g, "$1^{\\circ}")
    .replace(/(\d)\s*°/g, "$1^{\\circ}");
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

  const work = preprocess(input, escapeText);
  if (!work.includes("$")) return escapeText ? escHtml(work) : work;

  const re = /\$\$([\s\S]+?)\$\$|\$([^\n$]+?)\$/g;
  let out = "";
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(work))) {
    const before = work.slice(last, m.index);
    out += escapeText ? escHtml(before) : before;
    if (m[1] !== undefined) out += renderOne(m[1], true);
    else out += renderOne(m[2], false);
    last = re.lastIndex;
  }
  const tail = work.slice(last);
  out += escapeText ? escHtml(tail) : tail;
  return out;
}
