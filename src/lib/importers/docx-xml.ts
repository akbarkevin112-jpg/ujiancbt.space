/**
 * Extractor .docx -> HTML yang MEMPERTAHANKAN rumus Word (OMML).
 *
 * mammoth membuang `<m:oMath>` tanpa jejak (paragraf rumus-only ikut hilang),
 * sehingga soal matematika rusak. Modul ini membaca `word/document.xml`
 * langsung lalu menghasilkan HTML yang kompatibel dengan parser struktural &
 * literal yang sudah ada — kini rumus ikut sebagai `$latex$` inline.
 *
 * AKTIF HANYA bila dokumen memang memuat OMML. Selain itu kembalikan null agar
 * pemanggil tetap memakai mammoth (NOL regresi untuk dokumen non-matematika).
 */
import JSZip from "jszip";
import { DOMParser } from "@xmldom/xmldom";
import { latexFromOmmlNode } from "./omml-latex";

export interface ExtractedImage {
  buffer: Buffer;
  contentType: string;
}
export interface DocxXmlResult {
  html: string;
  images: ExtractedImage[];
}

/** Tipe minimal node DOM (xmldom) yang kita pakai — hindari ketergantungan tipe DOM penuh. */
interface El {
  nodeType: number;
  tagName?: string;
  textContent: string | null;
  firstChild: El | null;
  nextSibling: El | null;
  getAttribute(name: string): string | null;
  getElementsByTagName(name: string): { length: number; item(i: number): El | null };
}

const EXT_CONTENT_TYPE: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  bmp: "image/bmp",
  webp: "image/webp",
  tif: "image/tiff",
  tiff: "image/tiff",
  emf: "image/emf",
  wmf: "image/wmf",
  svg: "image/svg+xml",
};
const IMAGE_EXT = new Set(Object.keys(EXT_CONTENT_TYPE));

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Bersihkan teks sumber Word: entitas HTML yang ikut sebagai teks literal
 * (penulis mengetik `&nbsp;` / paste dari web) dan non-breaking space jadi spasi
 * biasa, agar tidak tersimpan dua-kali ter-escape (`&amp;nbsp;`).
 */
function cleanSourceText(s: string): string {
  if (!s) return s;
  let r = s.split(String.fromCharCode(0xa0)).join(" ");
  if (r.includes("&")) {
    r = r
      .replace(/&amp;/gi, "&")
      .replace(/&nbsp;/gi, " ")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, String.fromCharCode(34))
      .replace(/&(?:#39|apos);/gi, String.fromCharCode(39))
      .replace(/&#(d+);/g, (_m, d) => { const cp = parseInt(d, 10); return cp === 0xa0 ? " " : Number.isFinite(cp) ? String.fromCodePoint(cp) : ""; })
      .replace(/&#x([0-9a-f]+);/gi, (_m, h) => { const cp = parseInt(h, 16); return cp === 0xa0 ? " " : Number.isFinite(cp) ? String.fromCodePoint(cp) : ""; });
  }
  return r;
}

function elemChildren(node: El): El[] {
  const out: El[] = [];
  for (let c = node.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) out.push(c);
  return out;
}
function firstChildTag(node: El, tag: string): El | null {
  for (let c = node.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.tagName === tag) return c;
  return null;
}
function tagged(node: El, name: string): El[] {
  const list = node.getElementsByTagName(name);
  const out: El[] = [];
  for (let i = 0; i < list.length; i++) {
    const it = list.item(i);
    if (it) out.push(it);
  }
  return out;
}

/** rId gambar dari sebuah <w:drawing>/<w:pict> (a:blip atau v:imagedata). */
function findImageRid(node: El): string | null {
  for (const b of tagged(node, "a:blip")) {
    const rid = b.getAttribute("r:embed") || b.getAttribute("r:link");
    if (rid) return rid;
  }
  for (const v of tagged(node, "v:imagedata")) {
    const rid = v.getAttribute("r:id") || v.getAttribute("r:href");
    if (rid) return rid;
  }
  return null;
}

export async function docxXmlToHtml(buffer: Buffer): Promise<DocxXmlResult | null> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    return null;
  }
  const docFile = zip.file("word/document.xml");
  if (!docFile) return null;

  const xml = await docFile.async("string");
  // Gerbang: tanpa OMML, serahkan ke mammoth (nol regresi).
  if (!/<m:oMath[\s>]/.test(xml)) return null;

  let doc: El;
  try {
    doc = new DOMParser().parseFromString(xml, "text/xml") as unknown as El;
  } catch {
    return null;
  }
  const bodyList = doc.getElementsByTagName("w:body");
  const body = bodyList.item(0);
  if (!body) return null;

  // --- Pra-muat media (rId -> buffer) dari relationships ---
  const mediaByRid = new Map<string, ExtractedImage>();
  const relsFile = zip.file("word/_rels/document.xml.rels");
  if (relsFile) {
    const relsXml = await relsFile.async("string");
    const re = /<Relationship\b[^>]*?Id="([^"]+)"[^>]*?Target="([^"]+)"[^>]*?>/g;
    let m: RegExpExecArray | null;
    const targets: { rid: string; path: string }[] = [];
    while ((m = re.exec(relsXml))) {
      const rid = m[1];
      const target = m[2];
      const ext = (target.split(".").pop() || "").toLowerCase();
      if (!IMAGE_EXT.has(ext)) continue;
      if (/^https?:/i.test(target)) continue; // gambar eksternal -> lewati
      const path = target.replace(/^\//, "").replace(/^word\//, "");
      targets.push({ rid, path });
    }
    await Promise.all(
      targets.map(async ({ rid, path }) => {
        const file = zip.file(`word/${path}`) || zip.file(path);
        if (!file) return;
        const buf = Buffer.from(await file.async("nodebuffer"));
        const ext = (path.split(".").pop() || "").toLowerCase();
        mediaByRid.set(rid, { buffer: buf, contentType: EXT_CONTENT_TYPE[ext] || "image/png" });
      })
    );
  }

  const images: ExtractedImage[] = [];
  const idxByRid = new Map<string, number>();
  function imageMarker(rid: string): string {
    const media = mediaByRid.get(rid);
    if (!media) return "";
    let idx = idxByRid.get(rid);
    if (idx === undefined) {
      idx = images.push(media) - 1;
      idxByRid.set(rid, idx);
    }
    return `<img src="[[IMG:${idx}]]" />`;
  }

  function isBold(rPr: El | null): boolean {
    if (!rPr) return false;
    const b = firstChildTag(rPr, "w:b");
    if (!b) return false;
    const v = b.getAttribute("w:val");
    return !(v === "false" || v === "0" || v === "off");
  }

  function renderRun(r: El): string {
    const rPr = firstChildTag(r, "w:rPr");
    const bold = isBold(rPr);
    let content = "";
    for (const c of elemChildren(r)) {
      switch (c.tagName) {
        case "w:t":
          content += esc(cleanSourceText(c.textContent || ""));
          break;
        case "w:tab":
          content += " ";
          break;
        case "w:br":
        case "w:cr":
          content += "<br />";
          break;
        case "w:noBreakHyphen":
          content += "-";
          break;
        case "w:drawing":
        case "w:pict":
        case "w:object": {
          const rid = findImageRid(c);
          if (rid) content += imageMarker(rid);
          break;
        }
        default:
          break; // w:rPr, w:sym, dll -> abaikan
      }
    }
    // Pangkat/indeks berformat Word (bukan Equation) → <sup>/<sub>; diubah ke
    // karakter Unicode oleh convertSupSubHtml di pemanggil.
    const vAlign = rPr ? firstChildTag(rPr, "w:vertAlign")?.getAttribute("w:val") : null;
    if (content.trim() && (vAlign === "superscript" || vAlign === "subscript")) {
      content = vAlign === "superscript" ? `<sup>${content}</sup>` : `<sub>${content}</sub>`;
    }
    return bold && content.trim() ? `<strong>${content}</strong>` : content;
  }

  const RECURSE_INLINE = new Set([
    "w:hyperlink",
    "w:ins",
    "w:smartTag",
    "w:sdt",
    "w:sdtContent",
    "w:fldSimple",
  ]);

  function renderParaInner(p: El): string {
    let out = "";
    for (const c of elemChildren(p)) {
      const tag = c.tagName;
      if (tag === "w:pPr") continue;
      if (tag === "w:r") {
        out += renderRun(c);
      } else if (tag === "m:oMath") {
        const l = latexFromOmmlNode(c);
        if (l) out += ` $${esc(l)}$ `;
      } else if (tag === "m:oMathPara") {
        for (const mo of elemChildren(c)) {
          if (mo.tagName === "m:oMath") {
            const l = latexFromOmmlNode(mo);
            if (l) out += ` $${esc(l)}$ `;
          }
        }
      } else if (tag === "w:drawing" || tag === "w:pict" || tag === "w:object") {
        const rid = findImageRid(c);
        if (rid) out += imageMarker(rid);
      } else if (tag && RECURSE_INLINE.has(tag)) {
        out += renderParaInner(c);
      }
    }
    return out;
  }

  function hasNumPr(p: El): boolean {
    const pPr = firstChildTag(p, "w:pPr");
    return !!pPr && !!firstChildTag(pPr, "w:numPr");
  }

  // --- Bangun HTML ---
  let html = "";
  let listOpen = false;
  const openList = () => {
    if (!listOpen) {
      html += "<ol>";
      listOpen = true;
    }
  };
  const closeList = () => {
    if (listOpen) {
      html += "</ol>";
      listOpen = false;
    }
  };

  function emitParagraph(p: El) {
    const inner = renderParaInner(p).replace(/\s+/g, " ").trim();
    const textPart = inner.replace(/<[^>]+>/g, "").trim();
    const hasImg = inner.includes("[[IMG:");
    if (!textPart && !hasImg) return; // paragraf benar-benar kosong -> lewati
    if (hasNumPr(p)) {
      openList();
      html += `<li>${inner}</li>`;
    } else {
      closeList();
      html += `<p>${inner}</p>`;
    }
  }

  function emitTable(tbl: El) {
    closeList();
    html += "<table>";
    for (const row of elemChildren(tbl)) {
      if (row.tagName !== "w:tr") continue;
      html += "<tr>";
      for (const cell of elemChildren(row)) {
        if (cell.tagName !== "w:tc") continue;
        html += "<td>";
        for (const para of tagged(cell, "w:p")) {
          const inner = renderParaInner(para).replace(/\s+/g, " ").trim();
          if (inner) html += `<p>${inner}</p>`;
        }
        html += "</td>";
      }
      html += "</tr>";
    }
    html += "</table>";
  }

  function walkContainer(node: El) {
    for (const c of elemChildren(node)) {
      const tag = c.tagName;
      if (tag === "w:p") emitParagraph(c);
      else if (tag === "w:tbl") emitTable(c);
      else if (tag === "w:sdt") {
        const content = firstChildTag(c, "w:sdtContent");
        if (content) walkContainer(content);
      }
      // w:sectPr & lain-lain -> lewati
    }
  }

  walkContainer(body);
  closeList();

  if (!html.trim()) return null;
  return { html, images };
}
