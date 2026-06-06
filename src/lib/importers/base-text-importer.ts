import type { ParsedQuestion, ImportSource } from "./types";
import { buildQuestion } from "./build-question";

const soalRegex = /^(?:nomor\s+|no\.?\s+)?(\d+)[.)]\s*(.*)$/i;
const opsiRegex = /^([A-Ja-j])[.)]\s*(.*)$/;
const tipeRegex = /^tipe\s*:\s*(.+)$/i;
const bobotRegex = /^(?:bobot|poin|skor)\s*:\s*(\d+(?:[.,]\d+)?)/i;
const pasanganRegex = /^pasangan\s*:\s*(.*)$/i;
const kunciRegex = /^(?:kunci|jawaban|answer)\s*:\s*(.*)$/i;
const pairRegex = /^(.+?)\s*=>?\s*(.+)$/;
const imgRegex = /\[\[IMG:(\d+)\]\]/g;
// Penanda tabel (hasil ekstraksi Fase 2) yang berdiri sendiri di satu baris.
const tblLineRegex = /^\[\[TBL:\d+\]\]$/;
// Soal yang masih merujuk tabel stimulus sebelumnya (mis. "isi rumpang", "tabel").
const tableRefRegex = /tabel|rumpang/i;

interface PairRaw {
  left: string;
  right: string;
}

interface OptionRaw {
  key: string;
  teks: string;
  gambarRef?: number;
}

interface Building {
  nomor: number | null;
  source: ImportSource;
  teksParts: string[];
  gambarRef?: number;
  tipeRaw: string | null;
  bobot: number | null;
  options: OptionRaw[];
  kunciRaw: string | null;
  hasAnswerLabel: boolean;
  pairs: PairRaw[];
  context: "soal" | "opsi" | "pasangan" | null;
  currentOptionKey: string | null;
}

/** Tarik referensi gambar pertama dari sebuah teks; kembalikan teks bersih + ref. */
function extractImageRef(text: string): { text: string; ref: number | null } {
  let ref: number | null = null;
  const cleaned = text.replace(imgRegex, (_m, n) => {
    if (ref === null) ref = parseInt(n, 10);
    return " ";
  });
  return { text: cleaned.replace(/\s+/g, " ").trim(), ref };
}

function finalizeQuestion(b: Building): ParsedQuestion {
  return buildQuestion({
    nomor: b.nomor,
    source: b.source,
    teks_soal: b.teksParts.join("\n").trim(),
    gambarRef: b.gambarRef,
    tipeRaw: b.tipeRaw,
    bobot: b.bobot,
    options: b.options.map((o) => ({ key: o.key, teks: o.teks, gambarRef: o.gambarRef })),
    kunciRaw: b.kunciRaw,
    hasAnswerLabel: b.hasAnswerLabel,
    pairs: b.pairs,
  });
}

export function parseTextToQuestions(text: string, source: ImportSource): ParsedQuestion[] {
  const lines = text.split(/\r?\n/);
  const questions: ParsedQuestion[] = [];
  let b: Building | null = null;
  // Tabel stimulus: ditahan agar tak tertelan ke opsi, lalu di-prepend sebagai
  // stem soal berikutnya. `sticky` diwariskan ke soal lanjutan yang masih
  // merujuk tabel (mis. "rumpang nomor 4") agar satu tabel bisa dipakai
  // beberapa soal sekaligus.
  let pendingTables: string[] = [];
  let stickyTables: string[] = [];

  const routeRef = (ref: number | null) => {
    if (ref === null || !b) return;
    if (b.context === "opsi" && b.currentOptionKey) {
      const opt = b.options.find((o) => o.key === b!.currentOptionKey);
      if (opt && opt.gambarRef === undefined) opt.gambarRef = ref;
    } else if (b.gambarRef === undefined) {
      b.gambarRef = ref;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Soal baru
    const soalMatch = line.match(soalRegex);
    if (soalMatch) {
      if (b) questions.push(finalizeQuestion(b));
      const { text: stem, ref } = extractImageRef(soalMatch[2]);
      // Stimulus tabel di awal stem: tabel sebelum soal ini, atau tabel sticky
      // bila soal ini masih merujuk tabel yang sama.
      const lead: string[] = [];
      if (pendingTables.length > 0) {
        lead.push(...pendingTables);
        stickyTables = [...pendingTables];
        pendingTables = [];
      } else if (stickyTables.length > 0 && tableRefRegex.test(soalMatch[2])) {
        lead.push(...stickyTables);
      } else {
        stickyTables = [];
      }
      b = {
        nomor: parseInt(soalMatch[1], 10),
        source,
        teksParts: [...lead, ...(stem ? [stem] : [])],
        gambarRef: ref ?? undefined,
        tipeRaw: null,
        bobot: null,
        options: [],
        kunciRaw: null,
        hasAnswerLabel: false,
        pairs: [],
        context: "soal",
        currentOptionKey: null,
      };
      continue;
    }

    if (!b) continue;

    // Penanda Tipe
    const tipeMatch = line.match(tipeRegex);
    if (tipeMatch) {
      b.tipeRaw = tipeMatch[1].trim();
      continue;
    }

    // Penanda Bobot
    const bobotMatch = line.match(bobotRegex);
    if (bobotMatch) {
      b.bobot = parseFloat(bobotMatch[1].replace(",", "."));
      continue;
    }

    // Penanda Pasangan (menjodohkan)
    const pasanganMatch = line.match(pasanganRegex);
    if (pasanganMatch) {
      b.context = "pasangan";
      b.currentOptionKey = null;
      const inline = pasanganMatch[1].trim();
      if (inline) {
        const pm = inline.match(pairRegex);
        if (pm) b.pairs.push({ left: pm[1].trim(), right: pm[2].trim() });
      }
      continue;
    }

    // Kunci / Jawaban / Answer
    const kunciMatch = line.match(kunciRegex);
    if (kunciMatch) {
      b.kunciRaw = kunciMatch[1].trim();
      b.hasAnswerLabel = true;
      b.context = null;
      b.currentOptionKey = null;
      continue;
    }

    // Baris pasangan (saat konteks pasangan)
    if (b.context === "pasangan") {
      const pm = line.match(pairRegex);
      if (pm) {
        b.pairs.push({ left: pm[1].trim(), right: pm[2].trim() });
        continue;
      }
      // bukan pasangan valid -> abaikan
      continue;
    }

    // Opsi A. / A)
    const opsiMatch = line.match(opsiRegex);
    if (opsiMatch) {
      const key = opsiMatch[1].toUpperCase();
      const { text: optText, ref } = extractImageRef(opsiMatch[2]);
      const existing = b.options.find((o) => o.key === key);
      if (existing) {
        existing.teks = optText;
        if (ref !== null && existing.gambarRef === undefined) existing.gambarRef = ref;
      } else {
        b.options.push({ key, teks: optText, gambarRef: ref ?? undefined });
      }
      b.context = "opsi";
      b.currentOptionKey = key;
      continue;
    }

    // Penanda tabel berdiri sendiri: JANGAN ditelan ke opsi/stem soal ini.
    // Tahan untuk dijadikan stimulus (stem) soal berikutnya.
    if (tblLineRegex.test(line)) {
      pendingTables.push(line);
      continue;
    }

    // Baris lanjutan (teks soal / opsi) + kemungkinan gambar inline
    const { text: cleaned, ref } = extractImageRef(line);
    routeRef(ref);
    if (!cleaned) continue;

    if (b.context === "opsi" && b.currentOptionKey) {
      const opt = b.options.find((o) => o.key === b!.currentOptionKey);
      if (opt) opt.teks = opt.teks ? `${opt.teks}\n${cleaned}` : cleaned;
    } else {
      // default: anggap lanjutan teks soal
      b.teksParts.push(cleaned);
    }
  }

  if (b) questions.push(finalizeQuestion(b));
  return questions;
}
