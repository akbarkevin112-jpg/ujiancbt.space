import type { ParsedQuestion, ParsedJenis } from "./types";
import { letterAt, looksLikeBenarSalah, looksLikeEssayAnswer, normalizeJenis, parseAnswerList } from "./detect-type";
import { LIST_ROLE_PREFIX, stripListRoleMarkers, type ListRole } from "./docx-list-roles";

/** Pemisah baris dari <br> (Shift+Enter) di dalam satu paragraf. */
const LINE_SEP = "\uE00B";
/** Baris sesudah <br> yang jelas bukan lanjutan kalimat: opsi berhuruf / Kunci / Bobot / Tipe. */
const LINE_TRIGGER = /^(?:[A-J][.)]\s+\S|(?:kunci|jawaban|answer|bobot|poin|skor|tipe)\b\s*[:.=])/i;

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
  /** Untuk <li>: true bila berasal dari <ol> (opsi), false bila <ul> (stimulus). */
  ordered: boolean;
  /** Id <ol> tempat <li> ini berada langsung (0 = bukan di dalam <ol>). */
  olId: number;
  /** true bila <li> ini SATU-SATUNYA item di <ol>-nya (pola soal auto-numbering). */
  solo: boolean;
  /** Peran dari format penomoran Word (lihat docx-list-roles): Q = nomor soal, O = opsi. */
  role: ListRole | null;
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
  const listStack: string[] = []; // jenis daftar terkini: "ol" | "ul"
  const listIdStack: number[] = []; // id <ol> sejajar listStack (0 untuk <ul>)
  const olItemCount = new Map<number, number>(); // jumlah <li> langsung per <ol>
  let olSeq = 0;
  let para: Ctx | null = null;
  let boldDepth = 0;

  const newCtx = (): Ctx => ({ parts: [], allLen: 0, boldLen: 0, imgRef: null });
  const cur = (): Ctx | null => (liStack.length ? liStack[liStack.length - 1] : para);

  const emit = (kind: "li" | "p", c: Ctx, depth: number) => {
    const segs = decode(c.parts.join(""))
      .split(LINE_SEP)
      .map((s) => s.replace(/\s+/g, " ").trim());
    let role: ListRole | null = null;
    const rm = segs[0].match(LIST_ROLE_PREFIX);
    if (rm) {
      role = rm[1] as ListRole;
      segs[0] = segs[0].slice(rm[0].length).trim();
    }
    // Satu paragraf berisi stem + "A. …" + "Kunci: …" yang dipisah Shift+Enter →
    // pecah jadi blok sendiri-sendiri (selain itu baris tetap digabung seperti dulu).
    const splitAt = segs.findIndex((s, i) => i > 0 && LINE_TRIGGER.test(s));
    const text = (splitAt > 0 ? segs.slice(0, splitAt) : segs).filter(Boolean).join("\n");
    const tail = splitAt > 0 ? segs.slice(splitAt).filter(Boolean) : [];
    if (!text && c.imgRef === null && tail.length === 0) return;
    const ordered = listStack.length ? listStack[listStack.length - 1] === "ol" : true;
    const olId = listIdStack.length ? listIdStack[listIdStack.length - 1] : 0;
    if (text || c.imgRef !== null) {
      if (kind === "li" && ordered && olId > 0) olItemCount.set(olId, (olItemCount.get(olId) ?? 0) + 1);
      blocks.push({ kind, text, bold: c.allLen > 0 && c.boldLen / c.allLen >= 0.6, depth, imgRef: c.imgRef, ordered, olId, solo: false, role });
    }
    for (const line of tail) {
      blocks.push({ kind: "p", text: line, bold: false, depth, imgRef: null, ordered, olId: 0, solo: false, role: null });
    }
  };

  const addText = (t: string) => {
    const c = cur();
    if (!c) return;
    const clean = t.replace(/\s+/g, " ");
    c.parts.push(clean);
    // Penanda peran daftar bukan isi teks → jangan ikut menghitung proporsi bold.
    const len = stripListRoleMarkers(clean).trim().length;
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
      const c = cur();
      if (c) c.parts.push(LINE_SEP);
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
      if (!isClose) {
        // Daftar bersarang: emit dulu teks induk (stem) sebelum anak-anaknya.
        if (liStack.length > 0) {
          const parent = liStack[liStack.length - 1];
          emit("li", parent, liStack.length - 1);
          parent.emitted = true;
          parent.parts = [];
          parent.allLen = 0;
          parent.boldLen = 0;
          parent.imgRef = null;
        }
        listStack.push(name);
        listIdStack.push(name === "ol" ? ++olSeq : 0);
      } else {
        listStack.pop();
        listIdStack.pop();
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
  // Tandai <li> yang menjadi satu-satunya item di <ol>-nya (pola soal auto-numbering).
  for (const blk of blocks) {
    if (blk.kind === "li" && blk.ordered && blk.olId > 0) blk.solo = olItemCount.get(blk.olId) === 1;
  }
  return blocks;
}

const KUNCI_HEADER = /^kunci\s*jawaban\s*:?\s*$/i; // heading penuh "KUNCI JAWABAN"
const ANSWER_ONLY = /^(jawaban|kunci)\s*:?\s*$/i; // standalone "Jawaban"/"Kunci" -> kunci bila sudah banyak soal
const INLINE_KEY = /^(?:kunci|jawaban|answer)\s*[:.\-]?\s*([A-Ja-jSs])(?![a-z])/i;
const TIPE_LINE = /^tipe\s*[:.]?\s*(.+)$/i;
// "Bobot : 3" / "Poin: 2,5" di bawah soal → bobot soal (bukan teks soal berikutnya).
const BOBOT_LINE = /^(?:bobot|poin|skor)\s*[:.=]?\s*(\d+(?:[.,]\d+)?)\s*(?:poin)?\s*$/i;
// "Kunci : <teks>" / "Jawaban: <teks>" yang bukan sekadar satu huruf.
const KUNCI_TEXT_LINE = /^(?:kunci(?:\s+jawaban)?|jawaban|answer)\s*[:.]\s*(.+)$/i;
// Akhiran elipsis, termasuk titik berspasi ". . . ." yang lazim di soal Word.
const ELLIPSIS_END = /(?:\.[ \t]*){2,}$|…[.…\s]*$/;
// Elipsis di tengah kalimat lalu masih ada teks (soal rumpang).
const ELLIPSIS_MID = /(?:\.\s?){3,}\s*\S|\.{2}\s*\S|…\s*\S/;
const ANSWER_PAIR = /(\d{1,3})\s*[.):]\s*([A-Ea-eSs])(?![a-z])/g;

const LEADIN_WORDS = /\b(perhatikan|cermati|bacalah|amatilah|amati|simak|jodohkan|pasangkan|lengkapi|isilah|berikut ini)\b/i;
function wordCount(t: string): number {
  return t.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Item daftar PENDEK yang berakhir elipsis (mis. "I prefer …. than …") — pada
 * <ol> flat-list ini opsi tanpa label, BUKAN stem soal baru. Dibatasi pendek &
 * bukan akhiran "?"/":" agar stem sungguhan (panjang / bertanya) tak ikut.
 */
function looksLikeShortOption(text: string): boolean {
  const t = text.trim();
  return ELLIPSIS_END.test(t) && !/[?:]\s*$/.test(t) && wordCount(t) <= 8;
}

/** Baris pengantar/label stimulus (mis. "Perhatikan gambar berikut!" / "Ciri-ciri awan:") -> milik soal berikutnya. */
function isLeadIn(text: string): boolean {
  const t = text.trim();
  if (t.length > 180) return false;
  if (/\?$/.test(t)) return false; // pertanyaan = stem
  if (/!$/.test(t)) return true; // pengantar selalu diakhiri "!"
  // label/intro pendek diakhiri ":" (mis. "Ciri-ciri awan:", "Perhatikan karya berikut:")
  if (/:$/.test(t) && (LEADIN_WORDS.test(t) || wordCount(t) <= 4)) return true;
  // kalimat instruksi yang DIAWALI kata pengantar (mis. "Perhatikan gambar di bawah."),
  // selama pendek dan tidak diakhiri elipsis (yang menandakan stem).
  if (
    wordCount(t) <= 12 &&
    /^(perhatikan|cermati|bacalah|amatilah|amati|simak|pelajari)\b/i.test(t) &&
    !ELLIPSIS_END.test(t)
  ) {
    return true;
  }
  return false;
}

/** Kata penutup khas kalimat soal (stem) walau tanpa tanda elipsis. */
const STEM_TAIL = /\b(adalah|ialah|yaitu|yakni|disebut|dimaksud|kecuali)[\s.…:)]*$/i;

function isStem(text: string): boolean {
  const t = text.trim();
  if (t.length < 8) return false;
  if (isLeadIn(t)) return false; // pengantar bukan stem
  if (/[?]$/.test(t)) return true;
  if (ELLIPSIS_END.test(t)) return true; // ".." "..." "…" "…." ". . . ."
  if (/:$/.test(t)) return true; // ":" bukan lead-in -> stem (mis. opsi langsung di bawah)
  if (t.length >= 24 && STEM_TAIL.test(t)) return true; // "... tersebut adalah" tanpa elipsis
  // Soal rumpang (cloze): elipsis di TENGAH kalimat lalu masih ada teks lanjutan,
  // mis. "...data memenuhi aspek… dalam proses verifikasi." -> tetap stem.
  if (t.length >= 24 && ELLIPSIS_MID.test(t)) return true;
  return false;
}

/** Opsi berhuruf eksplisit ("A. teks" / "B) teks"); satu blok bisa berisi banyak opsi (dipisah <br/>). */
const OPT_START = /^[A-J][.)]\s+\S/;
function splitLetterOptions(text: string): string[] | null {
  if (!OPT_START.test(text)) return null;
  const re = /(?:^|\s)([A-J])[.)]\s+/g;
  const marks: { at: number; from: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) marks.push({ at: m.index, from: m.index + m[0].length });
  if (!marks.length) return null;
  const out: string[] = [];
  for (let i = 0; i < marks.length; i++) {
    const end = i + 1 < marks.length ? marks[i + 1].at : text.length;
    const t = text.slice(marks[i].from, end).trim();
    if (t) out.push(t);
  }
  return out.length ? out : null;
}

/** Baris kop/judul dokumen (bukan bagian soal). */
const HEADER_NOISE = /^(petunjuk|bagian\s|jumlah\s+soal|cara\s+(menjawab|mengerjakan|pengisian)|penting\s*:|soal\s+(pilihan|essay|uraian|isian)|[a-z]\.\s+soal\b|selamat\s+mengerjakan|mata\s+pelajaran|tahun\s+(ajaran|pelajaran)|nama\b|kelas\b|hari\s*\/?\s*tanggal|waktu\b|asesmen|penilaian\s+(sumatif|akhir|tengah)|ulangan|ujian\s+(akhir|tengah|sekolah|nasional)|sumatif|carilah\s+solusi)/i;
function isHeaderNoise(text: string): boolean {
  // Buang penomoran daftar di awal ("1.", "2)") agar baris petunjuk bernomor
  // (mis. "1. Jumlah Soal : ...", "2. Waktu : ...") tetap terdeteksi sbg kop.
  // Hanya berlaku untuk baris NON-stem (stem sudah ditangani lebih dulu).
  const t = text.trim().replace(/^\d{1,2}[.)]\s+/, "");
  return HEADER_NOISE.test(t);
}

/**
 * Normalisasi teks untuk membandingkan opsi vs jawaban (deteksi duplikat).
 * Tanda +/−/×/^ dan pangkat DIPERTAHANKAN: "3x⁴ + 3x³" ≠ "−3x⁴ − 3x³". Hanya
 * huruf besar-kecil, spasi, dan tanda baca akhir yang diabaikan.
 */
function normText(s: string): string {
  return s
    .toLowerCase()
    .replace(/[−–—]/g, "-")
    .replace(/\s+/g, "")
    .replace(/[.,;:!]+$/, "");
}

/** Baris yang kemungkinan besar potongan tabel/angka (bukan kalimat preamble). */
function isTableJunk(text: string): boolean {
  // hanya baris murni angka/simbol (mis. sel tabel "10.000") yang dibuang.
  return /^[\d.,\sRp%–\-=+()]+$/i.test(text.trim());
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
  /** true bila gambarRef berasal dari gambar lepas (bukan gambar di baris teks soal). */
  gambarFromLoose: boolean;
  /** Gambar tanpa teks sesudah stem, sebelum ada opsi teks (bisa = opsi bergambar). */
  looseImgs: number[];
  tipeRaw: string | null;
  inlineKey: string | null;
  /** true bila inlineKey adalah POSISI opsi (dari teks opsi / "A. …"), bukan kode B/S. */
  inlineKeyPositional: boolean;
  /** "Kunci: <teks>" pada soal tanpa opsi (isian singkat / pembahasan esai). */
  answerText: string | null;
  bobot: number | null;
  options: RawOpt[];
}

/** Soal ber-kunci huruf yang opsinya berupa ≥2 gambar (tanpa teks opsi). */
function hasImageOptions(q: RawQ): boolean {
  return q.options.length === 0 && q.inlineKey !== null && q.looseImgs.length >= 2;
}

export function parseDocxStructured(html: string): ParsedQuestion[] {
  const blocks = tokenizeBlocks(html);
  const raws: RawQ[] = [];
  const answerMap = new Map<number, string>();
  let cur: RawQ | null = null;
  let counter = 0;
  let inAnswerKey = false;
  let preamble: string[] = []; // teks paragraf antar-soal -> diawalan ke stem berikutnya
  let pendingImg: number | null = null; // gambar antar-soal -> milik stem berikutnya
  let awaitingStem = false; // setelah pengantar/intro: blok berikut = stimulus stem, bukan opsi
  let curOlId = 0; // id <ol> tempat stem soal aktif berada (untuk deteksi opsi flat-list)
  let curFromRole = false; // soal aktif dimulai dari nomor soal Word ([[LR:Q]])
  // Dokumen yang opsinya berupa daftar huruf Word: <li> tanpa peran sebelum opsi =
  // isi soal (mis. pernyataan 1, 2, 3), bukan opsi.
  const docHasOptionRoles = blocks.some((blk) => blk.role === "O");
  const stemListNo = new Map<number, number>(); // nomor ulang item daftar di dalam stem, per <ol>
  const stemLine = (blk: Block): string => {
    if (blk.kind !== "li" || !blk.ordered || blk.olId === 0 || /^\(?\d{1,2}[.)]/.test(blk.text)) return blk.text;
    const n = (stemListNo.get(blk.olId) ?? 0) + 1;
    stemListNo.set(blk.olId, n);
    return `${n}) ${blk.text}`;
  };

  const push = () => {
    if (cur && cur.stem) raws.push(cur);
    cur = null;
  };

  for (const b of blocks) {
    if (
      (KUNCI_HEADER.test(b.text) && b.text.length < 40) ||
      (ANSWER_ONLY.test(b.text) && counter >= 10)
    ) {
      // Blok kunci/jawaban (di akhir dokumen) -> berhenti membuat soal.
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

    // Gambar tanpa teks.
    if (!b.text) {
      if (b.imgRef !== null) {
        if (preamble.length > 0 || awaitingStem) {
          // sedang menunggu stem berikutnya -> gambar milik soal berikutnya
          if (pendingImg === null) pendingImg = b.imgRef;
        } else if (cur) {
          if (cur.options.length > 0) {
            const last = cur.options[cur.options.length - 1];
            if (last.imgRef === null) last.imgRef = b.imgRef;
          } else {
            // Bisa gambar stimulus soal ATAU opsi bergambar (diputuskan di assemble).
            cur.looseImgs.push(b.imgRef);
            if (cur.gambarRef === null) {
              cur.gambarRef = b.imgRef;
              cur.gambarFromLoose = true;
            }
          }
        }
      }
      continue;
    }

    // Baris bobot ("Bobot : 3") → bobot soal aktif; jangan bocor ke teks soal berikutnya.
    const bm = b.text.match(BOBOT_LINE);
    if (bm && b.text.length < 30) {
      if (cur) cur.bobot = parseFloat(bm[1].replace(",", "."));
      continue;
    }

    // Baris kunci inline (di bawah soal).
    const ik = b.text.match(INLINE_KEY);
    if (ik && cur && b.text.length < 24) {
      cur.inlineKey = ik[1].toUpperCase();
      continue;
    }
    // "Kunci : <teks>" yang lebih panjang: huruf di depan ("C. Usus halus") → kunci
    // huruf; teks yang sama dengan salah satu opsi → kunci opsi itu; soal tanpa
    // opsi → jawaban isian / pembahasan esai. Tidak pernah masuk ke teks soal.
    const kt = b.text.match(KUNCI_TEXT_LINE);
    if (kt && cur && !inAnswerKey) {
      const val = kt[1].trim();
      const letter = val.match(/^([A-Ja-j])(?:[.)]\s|\s*$)/);
      if (letter && (cur.options.length > 0 || cur.looseImgs.length >= 2)) {
        cur.inlineKey = letter[1].toUpperCase();
        cur.inlineKeyPositional = true;
      } else if (cur.options.length > 0) {
        // "Kunci: False" / "Kunci: Usus halus" → opsi yang teksnya sama.
        const idx = cur.options.findIndex((o) => normText(o.teks) === normText(val));
        if (idx >= 0) {
          cur.inlineKey = letterAt(idx);
          cur.inlineKeyPositional = true;
        }
      } else {
        cur.answerText = val;
      }
      continue;
    }
    // Penanda Tipe inline.
    const tp = b.text.match(TIPE_LINE);
    if (tp && cur && b.text.length < 40) {
      cur.tipeRaw = tp[1].trim();
      continue;
    }

    const startQuestion = (rawFirstText: string, imgRef: number | null, olId: number): RawQ => {
      push();
      // Nomor soal yang diketik manual ("2. Berikut ini…") bukan bagian teks soal.
      const firstText = rawFirstText.replace(/^\d{1,3}\s*[.)]\s+/, "");
      const stem = (preamble.length ? `${preamble.join("\n")}\n${firstText}`.trim() : firstText).replace(
        /^\d{1,3}\s*[.)]\s+/,
        ""
      );
      const gRef = pendingImg !== null ? pendingImg : imgRef;
      preamble = [];
      pendingImg = null;
      awaitingStem = false;
      curOlId = olId;
      curFromRole = false;
      return {
        nomor: ++counter,
        stem,
        gambarRef: gRef,
        gambarFromLoose: false,
        looseImgs: [],
        tipeRaw: null,
        inlineKey: null,
        inlineKeyPositional: false,
        answerText: null,
        bobot: null,
        options: [],
      };
    };

    // Peran dari format daftar Word — lebih andal daripada menebak dari tanda baca:
    // nomor soal (angka) selalu memulai soal baru; item berhuruf selalu opsi, walau
    // teksnya berakhir "?" (mis. "Do I usually clean the house?").
    if (b.role === "Q" && !isHeaderNoise(b.text)) {
      cur = startQuestion(b.text, b.imgRef, b.olId);
      curFromRole = true;
      continue;
    }
    if (b.role === "O" && cur) {
      cur.options.push({ teks: b.text, bold: b.bold, imgRef: b.imgRef });
      continue;
    }
    // Sesudah nomor soal Word & sebelum opsi berhuruf: blok tanpa peran (pengantar,
    // pernyataan bernomor, kalimat tanya) = bagian teks soal.
    if (docHasOptionRoles && curFromRole && cur && cur.options.length === 0 && b.role === null && !splitLetterOptions(b.text)) {
      cur.stem = `${cur.stem}\n${stemLine(b)}`.trim();
      if (cur.gambarRef === null && b.imgRef !== null) cur.gambarRef = b.imgRef;
      continue;
    }

    // Auto-numbering: <li> TUNGGAL di <ol>-nya = batas soal baru (stem/intro soal).
    // Andalkan STRUKTUR (bukan tebak akhiran) → stem berakhir "!"/titik/tanpa tanda
    // baca pun tetap memulai soal yang benar.
    if (b.kind === "li" && b.ordered && b.solo && !isHeaderNoise(b.text)) {
      cur = startQuestion(b.text, b.imgRef, b.olId);
      continue;
    }

    // Soal baru dimulai (belum ada opsi) & ini paragraf prosa (stimulus/dialog/
    // pengantar/pertanyaan) → gabungkan ke stem; JANGAN pecah jadi soal baru.
    // (Dulu tiap baris dialog ber-"?" memecah soal, dan pengantar "!" menelan opsi.)
    if (cur && cur.options.length === 0 && b.kind === "p" && !splitLetterOptions(b.text)) {
      cur.stem = `${cur.stem}\n${b.text}`.trim();
      if (cur.gambarRef === null && b.imgRef !== null) cur.gambarRef = b.imgRef;
      continue;
    }

    // Opsi flat-list tanpa label yang kebetulan berakhir elipsis ("I prefer …"):
    // item pendek sesudah stem dalam <ol> yang SAMA = opsi, bukan stem baru.
    if (
      b.kind === "li" &&
      b.ordered &&
      cur &&
      cur.inlineKey === null &&
      curOlId > 0 &&
      b.olId === curOlId &&
      looksLikeShortOption(b.text)
    ) {
      cur.options.push({ teks: b.text, bold: b.bold, imgRef: b.imgRef });
      continue;
    }

    if (isStem(b.text)) {
      cur = startQuestion(b.text, b.imgRef, b.kind === "li" ? b.olId : 0);
      continue;
    }

    // Pengantar/label ("...!" / "Ciri-ciri:") -> mulai menyusun stem soal berikutnya.
    if (isLeadIn(b.text)) {
      if (!isHeaderNoise(b.text)) preamble.push(b.text);
      awaitingStem = true;
      continue;
    }

    // Selagi menunggu stem (setelah pengantar): semua blok = stimulus stem, bukan opsi.
    if (awaitingStem) {
      if (!isTableJunk(b.text) && !isHeaderNoise(b.text)) preamble.push(stemLine(b));
      continue;
    }

    // Opsi berhuruf eksplisit ("A. ..."), baik di <p> maupun <li>.
    const letterOpts = cur ? splitLetterOptions(b.text) : null;
    if (letterOpts && cur) {
      for (const t of letterOpts) {
        const n = normText(t);
        const dup = n.length > 3 ? cur.options.findIndex((o) => normText(o.teks) === n) : -1;
        if (dup >= 0 && cur.options.length >= 2) {
          // teks identik dgn opsi yang ada -> ini kolom "Jawaban" (kunci), bukan opsi baru
          cur.inlineKey = letterAt(dup);
        } else {
          cur.options.push({ teks: t, bold: b.bold, imgRef: null });
        }
      }
      continue;
    }

    if (b.kind === "li" && b.ordered) {
      if (!cur) continue; // bullet sebelum soal pertama -> abaikan
      // Soal sebelumnya sudah ber-kunci (lengkap) → <li> ini = stem soal flat-list
      // baru (mis. "I ___ breakfast every morning." yang tak berakhir tanda tanya).
      if (cur.inlineKey !== null && (cur.options.length > 0 || hasImageOptions(cur))) {
        cur = startQuestion(b.text, b.imgRef, b.olId);
        continue;
      }
      // >=5 opsi + item panjang: kemungkinan preamble soal berikutnya yang ikut ternomori.
      if (cur.options.length >= 5 && b.text.length > 40) {
        if (!isTableJunk(b.text)) preamble.push(b.text);
      } else {
        cur.options.push({ teks: b.text, bold: b.bold, imgRef: b.imgRef });
      }
    } else if (cur && cur.options.length === 0) {
      // Paragraf sebelum opsi -> lanjutan teks soal.
      cur.stem = `${cur.stem}\n${b.text}`.trim();
      if (cur.gambarRef === null && b.imgRef !== null) cur.gambarRef = b.imgRef;
    } else if (!isTableJunk(b.text) && !isHeaderNoise(b.text) && !(!cur && b.bold && b.text.length < 70)) {
      // Paragraf prosa (cur null sebelum soal pertama, atau setelah opsi) -> preamble.
      // Lewati kop/judul dokumen & judul tebal sebelum soal pertama.
      preamble.push(b.text);
    }
  }
  push();

  return raws.map((q) => assemble(q, answerMap));
}

function assemble(q: RawQ, answerMap: Map<number, string>): ParsedQuestion {
  // Opsi bergambar: gambar lepas sesudah stem menjadi opsi A, B, C… sesuai urutan
  // dokumen (huruf daftar Word yang kosong hanyalah label).
  let rawOptions = q.options;
  let gambarRef = q.gambarRef;
  if (hasImageOptions(q)) {
    rawOptions = q.looseImgs.slice(0, 10).map((imgRef) => ({ teks: "", bold: false, imgRef }));
    if (q.gambarFromLoose) gambarRef = null;
  }
  q = { ...q, options: rawOptions, gambarRef };

  const optTexts = q.options.map((o) => o.teks);
  const boldKeys = q.options.map((o, i) => (o.bold ? letterAt(i) : null)).filter((k): k is string => !!k);
  const explicit = normalizeJenis(q.tipeRaw);

  let jenis: ParsedJenis = "pilihan_ganda";
  if (q.options.length === 0) {
    // Tanpa opsi: "Kunci: <jawaban singkat>" → isian singkat; pembahasan panjang
    // atau tanpa kunci → essay (kunci esai tidak ikut ditampilkan ke siswa).
    jenis =
      explicit === "essay" || !q.answerText || looksLikeEssayAnswer(q.answerText) ? "essay" : "isian_singkat";
  } else if (looksLikeBenarSalah(optTexts)) {
    jenis = "benar_salah";
  } else if (boldKeys.length >= 2) {
    jenis = "ganda_kompleks";
  }

  // Sumber kunci: inline > bold > peta blok akhir.
  let keyLetters: string[] = [];
  let keyFromBold = false;
  if (q.inlineKey) keyLetters = [q.inlineKey];
  else if (boldKeys.length > 0) {
    keyLetters = boldKeys;
    keyFromBold = true;
  } else if (answerMap.has(q.nomor)) keyLetters = [answerMap.get(q.nomor)!];

  // Benar/Salah: "Kunci: B/S" (inline) atau tabel kunci akhir ("1. B") ditulis
  // dengan kode semantik Benar/Salah, BUKAN huruf posisi opsi — beda dari huruf
  // tebal (keyFromBold) yang memang sudah merepresentasikan posisi opsi asli.
  // Tanpa normalisasi ini, "B" (maksud: Benar) terbaca sbg posisi opsi ke-2
  // ("Salah", kebalik), dan "S" (Salah) tak dikenali sama sekali → soal gagal
  // validasi "tepat satu kunci benar" dan tidak ikut tersimpan.
  if (jenis === "benar_salah" && !keyFromBold && !q.inlineKeyPositional) {
    keyLetters = keyLetters.map((k) => (k.toUpperCase() === "S" ? letterAt(1) : letterAt(0)));
  }

  if (jenis === "isian_singkat") {
    const jawaban = parseAnswerList(q.answerText);
    return {
      nomor: q.nomor,
      jenis,
      teks_soal: q.stem,
      gambarRef: q.gambarRef ?? undefined,
      options: jawaban.map((a, i) => ({ key: letterAt(i), teks: a, is_correct: true })),
      kunci: null,
      jawaban,
      bobot: q.bobot,
      source: "docx",
    };
  }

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
    bobot: q.bobot,
    source: "docx",
  };
}
