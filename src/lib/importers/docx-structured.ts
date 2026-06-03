import type { ParsedQuestion, ParsedJenis } from "./types";
import { letterAt, looksLikeBenarSalah } from "./detect-type";

/**
 * Parser khusus dokumen Word ber-"auto-numbering" (nomor/huruf dari format
 * daftar, bukan diketik manual). Membaca STRUKTUR daftar mammoth, bukan teks
 * polos. Mendeteksi:
 *  - soal vs opsi via pola akhiran stem (?, ..., :, dsb)
 *  - kunci dari: opsi yang dicetak tebal (bold), baris `Kunci: X`, atau blok
 *    "KUNCI JAWABAN" di akhir (peta nomor -> huruf).
 */

interface Ctx {
  parts: string[];
  allLen: number;
  boldLen: number;
  imgRef: number | null;
  emitted?: boolean;
}

interface Block {
  kind: "li" | "p";
  text: string;
  bold: boolean;
  depth: number;
  imgRef: number | null;
}

const ENTITIES: Record<string, string> = {
  "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&apos;": "'",
};

function decode(s: string): string {
  return s
    .replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;|&apos;/gi, (m) => ENTITIES[m.toLowerCase()] ?? m)
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(parseInt(n, 10)));
}

function tokenizeBlocks(html: string): Block[] {
  const blocks: Block[] = [];
  const liStack: Ctx[] = [];
  let para: Ctx | null = null;
  let boldDepth = 0;

  const newCtx = (): Ctx => ({ parts: [], allLen: 0, boldLen: 0, imgRef: null });
  const cur = (): Ctx | null => (liStack.length ? liStack[liStack.length - 1] : para);

  const emit = (kind: "li" | "p", c: Ctx, depth: number) => {
    const text = decode(c.parts.join("")).replace(/\s+/g, " ").trim();
    if (!text && c.imgRef === null) return;
    blocks.push({ kind, text, bold: c.allLen > 0 && c.boldLen / c.allLen >= 0.6, depth, imgRef: c.imgRef });
  };

  const addText = (t: string) => {
    const c = cur();
    if (!c) return;
    const clean = t.replace(/\s+/g, " ");
    c.parts.push(clean);
    const len = clean.trim().length;
    c.allLen += len;
    if (boldDepth > 0) c.boldLen += len;
  };

  const tokens = html.match(/<[^>]+>|[^<]+/g) || [];
  for (const tok of tokens) {
    if (tok[0] !== "<") {
      addText(tok);
      continue;
    }
    const isClose = tok[1] === "/";
    const name = tok.replace(/^<\/?\s*/, "").match(/^[a-z0-9]+/i)?.[0]?.toLowerCase();
    if (!name) continue;

    if (name === "strong" || name === "b") {
      boldDepth = isClose ? Math.max(0, boldDepth - 1) : boldDepth + 1;
      continue;
    }
    if (name === "br") {
      addText(" ");
      continue;
    }
    if (name === "img") {
      const m = tok.match(/\[\[IMG:(\d+)\]\]/);
      const c = cur();
      if (c && m && c.imgRef === null) c.imgRef = parseInt(m[1], 10);
      continue;
    }
    if (name === "li") {
      if (!isClose) {
        liStack.push(newCtx());
      } else {
        const c = liStack.pop();
        if (c && !(c.emitted && c.parts.join("").trim() === "")) emit("li", c, liStack.length);
      }
      continue;
    }
    if (name === "ol" || name === "ul") {
      // Daftar bersarang: emit dulu teks induk (stem) sebelum anak-anaknya.
      if (!isClose && liStack.length > 0) {
        const parent = liStack[liStack.length - 1];
        emit("li", parent, liStack.length - 1);
        parent.emitted = true;
        parent.parts = [];
        parent.allLen = 0;
        parent.boldLen = 0;
        parent.imgRef = null;
      }
      continue;
    }
    if (name === "p" || name === "tr" || /^h[1-6]$/.test(name)) {
      if (!isClose) {
        if (liStack.length === 0) para = newCtx();
      } else if (liStack.length === 0 && para) {
        emit("p", para, 0);
        para = null;
      }
      continue;
    }
    if ((name === "td" || name === "th") && isClose) {
      addText(" ");
      continue;
    }
    // em, i, span, table, tbody, thead, a, dll -> teks mengalir.
  }
  if (para) emit("p", para, 0);
  return blocks;
}

const KUNCI_HEADER = /kunci\s*jawaban/i;
const INLINE_KEY = /^(?:kunci|jawaban|answer)\s*[:.\-]?\s*([A-Ja-j])(?![a-z])/i;
const TIPE_LINE = /^tipe\s*[:.]?\s*(.+)$/i;
const ANSWER_PAIR = /(\d{1,3})\s*[.):]\s*([A-Ea-e])(?![a-z])/g;

function isStem(text: string): boolean {
  const t = text.trim();
  if (t.length < 8) return false;
  return /[?:]$/.test(t) || /\.{2,}$/.test(t) || /…$/.test(t);
}

/** Baris yang kemungkinan besar potongan tabel/angka (bukan kalimat preamble). */
function isTableJunk(text: string): boolean {
  const t = text.trim();
  if (/^[\d.,\sRp%–\-=+()]+$/i.test(t)) return true;
  return t.split(/\s+/).length <= 3;
}

interface RawOpt {
  teks: string;
  bold: boolean;
  imgRef: number | null;
}
interface RawQ {
  nomor: number;
  stem: string;
  gambarRef: number | null;
  tipeRaw: string | null;
  inlineKey: string | null;
  options: RawOpt[];
}

export function parseDocxStructured(html: string): ParsedQuestion[] {
  const blocks = tokenizeBlocks(html);
  const raws: RawQ[] = [];
  const answerMap = new Map<number, string>();
  let cur: RawQ | null = null;
  let counter = 0;
  let inAnswerKey = false;
  let preamble: string[] = []; // teks paragraf antar-soal -> diawalan ke stem berikutnya

  const push = () => {
    if (cur && cur.stem) raws.push(cur);
    cur = null;
  };

  for (const b of blocks) {
    if (KUNCI_HEADER.test(b.text) && b.text.length < 40) {
      push();
      inAnswerKey = true;
      continue;
    }
    if (inAnswerKey) {
      let m: RegExpExecArray | null;
      ANSWER_PAIR.lastIndex = 0;
      while ((m = ANSWER_PAIR.exec(b.text))) answerMap.set(parseInt(m[1], 10), m[2].toUpperCase());
      continue;
    }

    // Gambar tanpa teks -> milik soal/opsi berjalan.
    if (!b.text) {
      if (b.imgRef !== null && cur) {
        if (cur.options.length > 0) {
          const last = cur.options[cur.options.length - 1];
          if (last.imgRef === null) last.imgRef = b.imgRef;
        } else if (cur.gambarRef === null) {
          cur.gambarRef = b.imgRef;
        }
      }
      continue;
    }

    // Baris kunci inline (di bawah soal).
    const ik = b.text.match(INLINE_KEY);
    if (ik && cur && b.text.length < 24) {
      cur.inlineKey = ik[1].toUpperCase();
      continue;
    }
    // Penanda Tipe inline.
    const tp = b.text.match(TIPE_LINE);
    if (tp && cur && b.text.length < 40) {
      cur.tipeRaw = tp[1].trim();
      continue;
    }

    if (isStem(b.text)) {
      push();
      const stem = preamble.length ? `${preamble.join(" ")} ${b.text}`.trim() : b.text;
      preamble = [];
      cur = { nomor: ++counter, stem, gambarRef: b.imgRef, tipeRaw: null, inlineKey: null, options: [] };
      continue;
    }

    if (!cur) continue; // sebelum soal pertama (judul/petunjuk) -> abaikan

    if (b.kind === "li") {
      // Opsi jawaban (item daftar). Tapi bila sudah ada >=5 opsi dan datang
      // item panjang, kemungkinan itu preamble soal berikutnya yang ikut
      // ternomori (mis. kalimat "Perhatikan data tabel ...").
      if (cur.options.length >= 5 && b.text.length > 40) {
        if (!isTableJunk(b.text)) preamble.push(b.text);
      } else {
        cur.options.push({ teks: b.text, bold: b.bold, imgRef: b.imgRef });
      }
    } else if (cur.options.length === 0) {
      // Paragraf sebelum opsi -> lanjutan teks soal.
      cur.stem = `${cur.stem} ${b.text}`.trim();
      if (cur.gambarRef === null && b.imgRef !== null) cur.gambarRef = b.imgRef;
    } else if (!isTableJunk(b.text)) {
      // Paragraf setelah opsi -> preamble untuk soal berikutnya.
      preamble.push(b.text);
    }
  }
  push();

  return raws.map((q) => assemble(q, answerMap));
}

function assemble(q: RawQ, answerMap: Map<number, string>): ParsedQuestion {
  const optTexts = q.options.map((o) => o.teks);
  const boldKeys = q.options.map((o, i) => (o.bold ? letterAt(i) : null)).filter((k): k is string => !!k);

  let jenis: ParsedJenis = "pilihan_ganda";
  if (q.options.length === 0) {
    jenis = "essay";
  } else if (looksLikeBenarSalah(optTexts)) {
    jenis = "benar_salah";
  } else if (boldKeys.length >= 2) {
    jenis = "ganda_kompleks";
  }

  // Sumber kunci: inline > bold > peta blok akhir.
  let keyLetters: string[] = [];
  if (q.inlineKey) keyLetters = [q.inlineKey];
  else if (boldKeys.length > 0) keyLetters = boldKeys;
  else if (answerMap.has(q.nomor)) keyLetters = [answerMap.get(q.nomor)!];

  const options = q.options.map((o, i) => ({
    key: letterAt(i),
    teks: o.teks,
    gambarRef: o.imgRef ?? undefined,
    is_correct: keyLetters.includes(letterAt(i)),
  }));

  return {
    nomor: q.nomor,
    jenis,
    teks_soal: q.stem,
    gambarRef: q.gambarRef ?? undefined,
    options,
    kunci: jenis === "ganda_kompleks" ? null : keyLetters[0] ?? null,
    kunci_list: jenis === "ganda_kompleks" ? keyLetters : undefined,
    bobot: null,
    source: "docx",
  };
}
