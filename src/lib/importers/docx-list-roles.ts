/**
 * Tandai peran paragraf berpenomoran otomatis Word SEBELUM dikonversi mammoth.
 *
 * mammoth hanya tahu "daftar bernomor vs bullet" — format huruf (a, b, c) vs
 * angka (1, 2, 3) hilang. Padahal itulah petunjuk paling andal di file soal guru:
 *  - paragraf berpenomoran HURUF  → opsi jawaban          → penanda [[LR:O]]
 *  - daftar ANGKA level-0 yang item-itemnya berselang-seling dengan paragraf lain
 *    (opsi, "Kunci:", "Bobot:") → nomor soal              → penanda [[LR:Q]]
 * Daftar angka yang item-itemnya berurutan (pernyataan 1, 2, 3 di dalam satu soal)
 * TIDAK ditandai, jadi tetap menjadi bagian teks soal.
 *
 * Penanda disisipkan sebagai teks di awal paragraf; parser struktural membacanya
 * lalu membuangnya, jalur lain membuangnya lewat stripListRoleMarkers(). Paragraf
 * di dalam tabel/kotak teks tidak ditandai (agar penanda tak ikut ke HTML tabel).
 * Gagal membaca apa pun → buffer asli dikembalikan (nol regresi).
 */
import JSZip from "jszip";
import { DOMParser, XMLSerializer } from "@xmldom/xmldom";

const W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

export type ListRole = "Q" | "O";
export const LIST_ROLE_PREFIX = /^\s*\[\[LR:([QO])\]\]\s*/;
const LIST_ROLE_ANY = /\[\[LR:[QO]\]\]/g;

/** Buang semua penanda peran dari teks/HTML (jalur literal, tabel, hasil akhir). */
export function stripListRoleMarkers<T extends string | null | undefined>(text: T): T {
  return (typeof text === "string" ? text.replace(LIST_ROLE_ANY, "") : text) as T;
}

const LETTER_FMTS = new Set(["lowerLetter", "upperLetter"]);
const DECIMAL_FMTS = new Set([
  "decimal",
  "decimalZero",
  "decimalEnclosedParen",
  "decimalEnclosedFullstop",
  "decimalFullWidth",
  "decimalHalfWidth",
]);

/** Tipe minimal node DOM (xmldom). */
interface Node {
  nodeType: number;
  tagName?: string;
  parentNode: Node | null;
  firstChild: Node | null;
  nextSibling: Node | null;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  getElementsByTagName(name: string): { length: number; item(i: number): Node | null };
  insertBefore(node: Node, ref: Node | null): Node;
  appendChild(node: Node): Node;
}
interface Doc extends Node {
  createElementNS(ns: string, name: string): Node;
  createTextNode(text: string): Node;
}

function list(nodes: { length: number; item(i: number): Node | null }): Node[] {
  const out: Node[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes.item(i);
    if (n) out.push(n);
  }
  return out;
}

function firstChild(node: Node, tag: string): Node | null {
  for (let c = node.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.tagName === tag) return c;
  return null;
}

function hasAncestor(node: Node, tags: string[]): boolean {
  for (let p = node.parentNode; p; p = p.parentNode) if (p.tagName && tags.includes(p.tagName)) return true;
  return false;
}

/** (numId, ilvl) → numFmt dari numbering.xml, termasuk override per w:num. */
function readNumberingFormats(numXml: string): (numId: string, ilvl: string) => string | null {
  const doc = new DOMParser().parseFromString(numXml, "text/xml") as unknown as Doc;
  const levelFmts = (el: Node): Map<string, string> => {
    const map = new Map<string, string>();
    for (const lvl of list(el.getElementsByTagName("w:lvl"))) {
      const fmt = firstChild(lvl, "w:numFmt")?.getAttribute("w:val");
      map.set(lvl.getAttribute("w:ilvl") ?? "0", fmt ?? "");
    }
    return map;
  };

  const abstractFmts = new Map<string, Map<string, string>>();
  for (const abs of list(doc.getElementsByTagName("w:abstractNum"))) {
    abstractFmts.set(abs.getAttribute("w:abstractNumId") ?? "", levelFmts(abs));
  }
  const numAbstract = new Map<string, string>();
  const numOverrides = new Map<string, Map<string, string>>();
  for (const num of list(doc.getElementsByTagName("w:num"))) {
    const id = num.getAttribute("w:numId") ?? "";
    numAbstract.set(id, firstChild(num, "w:abstractNumId")?.getAttribute("w:val") ?? "");
    const overrides = new Map<string, string>();
    for (const ov of list(num.getElementsByTagName("w:lvlOverride"))) {
      const lvl = firstChild(ov, "w:lvl");
      const fmt = lvl ? firstChild(lvl, "w:numFmt")?.getAttribute("w:val") : null;
      if (fmt) overrides.set(ov.getAttribute("w:ilvl") ?? "0", fmt);
    }
    if (overrides.size) numOverrides.set(id, overrides);
  }

  return (numId, ilvl) =>
    numOverrides.get(numId)?.get(ilvl) ?? abstractFmts.get(numAbstract.get(numId) ?? "")?.get(ilvl) ?? null;
}

/**
 * Tentukan peran tiap paragraf (indeks urutan dokumen). Murni — bisa dites dengan
 * daftar paragraf sintetis.
 */
export function decideListRoles(
  paragraphs: { numId: string | null; ilvl: string; fmt: string | null; skip: boolean }[]
): Map<number, ListRole> {
  const roles = new Map<number, ListRole>();
  const decimalByNum = new Map<string, number[]>();

  paragraphs.forEach((p, i) => {
    if (p.skip || !p.numId || p.numId === "0" || !p.fmt) return;
    if (LETTER_FMTS.has(p.fmt)) roles.set(i, "O");
    else if (DECIMAL_FMTS.has(p.fmt) && p.ilvl === "0") {
      const idxs = decimalByNum.get(p.numId) ?? [];
      idxs.push(i);
      decimalByNum.set(p.numId, idxs);
    }
  });

  for (const idxs of decimalByNum.values()) {
    if (idxs.length < 3) continue;
    const gaps = idxs.slice(1).map((v, k) => v - idxs[k]);
    const spread = gaps.filter((g) => g > 1).length;
    // Nomor soal: hampir selalu ada opsi/kunci di antara dua nomor.
    if (spread >= Math.ceil(gaps.length * 0.6)) for (const i of idxs) roles.set(i, "Q");
  }
  return roles;
}

export async function annotateListRoles(buffer: Buffer): Promise<Buffer> {
  try {
    const zip = await JSZip.loadAsync(buffer);
    const docFile = zip.file("word/document.xml");
    const numFile = zip.file("word/numbering.xml");
    if (!docFile || !numFile) return buffer;

    const [docXml, numXml] = await Promise.all([docFile.async("string"), numFile.async("string")]);
    const fmtOf = readNumberingFormats(numXml);
    const doc = new DOMParser().parseFromString(docXml, "text/xml") as unknown as Doc;
    const paras = list(doc.getElementsByTagName("w:p"));

    const infos = paras.map((p) => {
      const numPr = firstChild(firstChild(p, "w:pPr") ?? p, "w:numPr");
      const numId = numPr ? firstChild(numPr, "w:numId")?.getAttribute("w:val") ?? null : null;
      const ilvl = numPr ? firstChild(numPr, "w:ilvl")?.getAttribute("w:val") ?? "0" : "0";
      return {
        numId,
        ilvl,
        fmt: numId ? fmtOf(numId, ilvl) : null,
        skip: hasAncestor(p, ["w:tc", "w:txbxContent"]),
      };
    });

    const roles = decideListRoles(infos);
    if (roles.size === 0) return buffer;

    for (const [i, role] of roles) {
      const p = paras[i];
      const run = doc.createElementNS(W_NS, "w:r");
      const t = doc.createElementNS(W_NS, "w:t");
      t.setAttribute("xml:space", "preserve");
      t.appendChild(doc.createTextNode(`[[LR:${role}]]`));
      run.appendChild(t);
      const pPr = firstChild(p, "w:pPr");
      p.insertBefore(run, pPr ? pPr.nextSibling : p.firstChild);
    }

    zip.file("word/document.xml", new XMLSerializer().serializeToString(doc as never));
    return (await zip.generateAsync({ type: "nodebuffer" })) as Buffer;
  } catch (e) {
    console.error("Penanda daftar Word dilewati:", e);
    return buffer;
  }
}
