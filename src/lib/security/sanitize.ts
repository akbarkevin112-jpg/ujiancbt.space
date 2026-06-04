import sanitizeHtml from "sanitize-html";

/**
 * Sanitasi rich-text soal/opsi yang dirender via `dangerouslySetInnerHTML`
 * (mode HTML) agar tidak bisa menyuntik skrip/handler berbahaya (stored XSS).
 *
 * HANYA dipakai di server (impor `sanitize-html` jangan sampai ke bundle klien).
 * Dipanggil saat MENULIS soal (create/update/import) sehingga data tersimpan
 * bersih, dan saat MEMBACA di jalur ujian siswa (lindungi data lama).
 *
 * Segmen rumus (`$...$` / `$$...$$`) DILINDUNGI dari sanitizer supaya LaTeX yang
 * memuat `<`, `>`, `&` tidak rusak. Konten rumus aman karena saat render hanya
 * diproses KaTeX (yang meng-escape input tak valid), bukan disisipkan sbg HTML.
 */

const MATH_RE = /\$\$[\s\S]+?\$\$|\$[^\n$]+?\$/g;

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "div", "span", "b", "strong", "i", "em", "u", "s", "del", "ins", "mark",
    "sub", "sup", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote",
    "code", "pre", "hr", "table", "thead", "tbody", "tfoot", "tr", "td", "th", "img", "a",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    img: ["src", "alt", "width", "height"],
    span: ["style", "class"],
    div: ["style", "class"],
    p: ["style", "class"],
    td: ["style", "colspan", "rowspan"],
    th: ["style", "colspan", "rowspan"],
    table: ["style", "class"],
    ol: ["start", "type"],
    "*": ["class"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["http", "https", "data"] },
  allowedStyles: {
    "*": {
      color: [/.*/],
      "background-color": [/.*/],
      "text-align": [/^(left|right|center|justify)$/],
      "font-weight": [/^(normal|bold|bolder|lighter|\d{3})$/],
      "font-style": [/^(normal|italic|oblique)$/],
      "text-decoration": [/.*/],
      "font-size": [/^\d+(\.\d+)?(px|em|rem|%)$/],
    },
  },
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer nofollow" }),
  },
  disallowedTagsMode: "discard",
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function sanitizeRichText(input: string | null | undefined): string {
  if (!input) return input ?? "";

  // Token penanda rumus: ASCII + nonce acak per panggilan → anti-tabrakan dgn
  // teks nyata (mis. "RM0") dan dipertahankan apa adanya oleh sanitizer.
  const nonce = "MJXMATH" + Math.random().toString(36).slice(2, 12);

  const math: string[] = [];
  const guarded = input.replace(MATH_RE, (m) => {
    const token = `${nonce}${math.length}X`;
    math.push(m);
    return token;
  });

  let clean = sanitizeHtml(guarded, OPTIONS);

  if (math.length > 0) {
    const restoreRe = new RegExp(`${escapeRegExp(nonce)}(\\d+)X`, "g");
    clean = clean.replace(restoreRe, (_m, i: string) => math[Number(i)] ?? "");
  }
  return clean;
}
