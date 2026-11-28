import { toSubscript, toSuperscript } from "@/lib/importers/sup-sub";

type Mode = "normal" | "sup" | "sub";

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const SKIP = new Set(["style", "script", "head", "title", "meta", "link", "xml", "template"]);

function modeOf(el: Element, inherited: Mode): Mode {
  const tag = el.tagName.toLowerCase();
  if (tag === "sup") return "sup";
  if (tag === "sub") return "sub";
  // Google Docs & sebagian Word menandai pangkat lewat style, bukan tag.
  const va = (el.getAttribute("style") ?? "").match(/vertical-align\s*:\s*([a-z-]+)/i)?.[1]?.toLowerCase();
  if (va === "super") return "sup";
  if (va === "sub") return "sub";
  if (va === "baseline") return "normal";
  return inherited;
}

/**
 * Teks HTML dari clipboard (salin dari Word/Google Docs) → teks satu baris dengan
 * pangkat/indeks Unicode (10²², H₂O). Mengembalikan null bila tidak ada pangkat/
 * indeks, supaya tempel biasa berjalan apa adanya.
 */
export function htmlToScriptText(html: string): string | null {
  if (!html || typeof DOMParser === "undefined") return null;
  if (!/<su[bp]\b|vertical-align\s*:\s*(super|sub)/i.test(html)) return null;

  const doc = new DOMParser().parseFromString(html, "text/html");
  const segments: { mode: Mode; text: string }[] = [];
  const push = (mode: Mode, text: string) => {
    const last = segments[segments.length - 1];
    if (last && last.mode === mode) last.text += text;
    else segments.push({ mode, text });
  };

  const walk = (node: Node, mode: Mode) => {
    if (node.nodeType === TEXT_NODE) {
      push(mode, node.textContent ?? "");
      return;
    }
    if (node.nodeType !== ELEMENT_NODE) return; // komentar (<!--StartFragment-->) dll.
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (SKIP.has(tag) || tag.includes(":")) return; // <o:p>, <w:…> milik Word
    if (tag === "br" || tag === "p" || tag === "div" || tag === "li") push("normal", " ");
    const childMode = modeOf(el, mode);
    for (const child of Array.from(el.childNodes)) walk(child, childMode);
  };
  walk(doc.body, "normal");

  if (!segments.some((s) => s.mode !== "normal" && s.text.trim())) return null;

  const out = segments
    .map(({ mode, text }) => {
      // Spasi HTML (termasuk ganti baris di sumber Word) diringkas jadi satu spasi.
      const flat = text.replace(/[\s ]+/g, " ");
      if (mode === "normal") return flat;
      const core = flat.trim();
      if (!core) return flat;
      const converted = mode === "sup" ? toSuperscript(core) : toSubscript(core);
      return (flat.startsWith(" ") ? " " : "") + converted + (flat.endsWith(" ") ? " " : "");
    })
    .join("");
  return out.replace(/ {2,}/g, " ").trim();
}
