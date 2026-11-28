/**
 * Pangkat & indeks dari format Word (superscript/subscript, bukan Equation).
 *
 * Teks soal ditampilkan sebagai teks polos (+ `$LaTeX$`), jadi tag <sup>/<sub>
 * tidak bisa dipakai. Ubah ke karakter Unicode bila semua karakternya punya
 * padanan (x⁴, A⁻¹, Bᵀ, H₂O) — tampil benar di halaman siswa, editor, Excel, PDF.
 * Selain itu ditulis `^{…}` / `_{…}`, yang otomatis dirender MathText sebagai
 * pangkat/indeks.
 */

const SUP: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
  "+": "⁺", "-": "⁻", "−": "⁻", "–": "⁻", "=": "⁼", "(": "⁽", ")": "⁾",
  a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ", f: "ᶠ", g: "ᵍ", h: "ʰ", i: "ⁱ", j: "ʲ", k: "ᵏ", l: "ˡ", m: "ᵐ",
  n: "ⁿ", o: "ᵒ", p: "ᵖ", r: "ʳ", s: "ˢ", t: "ᵗ", u: "ᵘ", v: "ᵛ", w: "ʷ", x: "ˣ", y: "ʸ", z: "ᶻ",
  A: "ᴬ", B: "ᴮ", D: "ᴰ", E: "ᴱ", G: "ᴳ", H: "ᴴ", I: "ᴵ", J: "ᴶ", K: "ᴷ", L: "ᴸ", M: "ᴹ", N: "ᴺ",
  O: "ᴼ", P: "ᴾ", R: "ᴿ", T: "ᵀ", U: "ᵁ", V: "ⱽ", W: "ᵂ",
  "°": "°",
};

const SUB: Record<string, string> = {
  "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
  "+": "₊", "-": "₋", "−": "₋", "–": "₋", "=": "₌", "(": "₍", ")": "₎",
  a: "ₐ", e: "ₑ", h: "ₕ", i: "ᵢ", j: "ⱼ", k: "ₖ", l: "ₗ", m: "ₘ", n: "ₙ", o: "ₒ", p: "ₚ",
  r: "ᵣ", s: "ₛ", t: "ₜ", u: "ᵤ", v: "ᵥ", x: "ₓ",
};

function mapAll(text: string, table: Record<string, string>): string | null {
  let out = "";
  for (const ch of text) {
    const mapped = table[ch];
    if (mapped === undefined) return null;
    out += mapped;
  }
  return out;
}

const decode = (s: string) =>
  s
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, "&");

const encode = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** "4" → "⁴" (atau "^{n-1}" bila tak semua karakter punya superscript Unicode). */
export function toSuperscript(text: string): string {
  const t = text.trim();
  if (!t) return "";
  return mapAll(t, SUP) ?? `^{${t}}`;
}

/** "2" → "₂" (atau "_{max}" bila tak semua karakter punya subscript Unicode). */
export function toSubscript(text: string): string {
  const t = text.trim();
  if (!t) return "";
  return mapAll(t, SUB) ?? `_{${t}}`;
}

/** Kebalikan tabel: "²" → "2", "⁻" → "-" (entri pertama menang). */
function invert(table: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [plain, script] of Object.entries(table)) {
    if (plain !== script && !(script in out)) out[script] = plain;
  }
  return out;
}

const SUP_INV = invert(SUP);
const SUB_INV = invert(SUB);

/**
 * Untuk editor opsi (tombol x² / x₂): jadikan teks terpilih pangkat/indeks, atau
 * kembalikan ke teks biasa bila semuanya sudah pangkat/indeks (toggle seperti Word).
 * Spasi di tepi dipertahankan; karakter tanpa padanan Unicode → `^{…}` / `_{…}`.
 */
export function toggleScript(text: string, kind: "sup" | "sub"): string {
  const table = kind === "sup" ? SUP : SUB;
  const inv = kind === "sup" ? SUP_INV : SUB_INV;
  const core = text.trim();
  if (!core) return text;
  const lead = text.slice(0, text.indexOf(core));
  const trail = text.slice(lead.length + core.length);

  const chars = [...core];
  if (chars.every((ch) => ch === " " || inv[ch] !== undefined)) {
    return lead + chars.map((ch) => inv[ch] ?? ch).join("") + trail;
  }

  let mapped = "";
  for (const ch of chars) {
    // Spasi & karakter yang sudah pangkat/indeks dibiarkan.
    const m = ch === " " || inv[ch] !== undefined ? ch : table[ch];
    if (m === undefined) {
      mapped = kind === "sup" ? `^{${core}}` : `_{${core}}`;
      break;
    }
    mapped += m;
  }
  return lead + mapped + trail;
}

/**
 * Ganti <sup>…</sup> / <sub>…</sub> di HTML hasil konversi Word dengan teks
 * pangkat/indeks. Catatan kaki (<sup> berisi tautan) dibiarkan apa adanya.
 */
export function convertSupSubHtml(html: string): string {
  if (!html || !/<su[bp]\b/i.test(html)) return html;
  return html.replace(/<(sup|sub)\b[^>]*>([\s\S]*?)<\/\1>/gi, (whole, tag: string, inner: string) => {
    if (/<a\b/i.test(inner) || /\[\[IMG:/.test(inner)) return whole;
    // Tag di dalam (mis. <strong>) dibuang; hanya isinya yang dikonversi.
    const text = decode(inner.replace(/<[^>]+>/g, ""));
    if (!text.trim()) return "";
    const converted = tag.toLowerCase() === "sup" ? toSuperscript(text) : toSubscript(text);
    return encode(converted);
  });
}
