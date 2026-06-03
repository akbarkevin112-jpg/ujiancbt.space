import type { ParsedQuestion, ParsedOption, ImportSource } from "./types";
import {
  detectJenis,
  letterAt,
  parseKeyList,
  parseAnswerList,
} from "./detect-type";

const soalRegex = /^(?:nomor\s+|no\.?\s+)?(\d+)[.)]\s*(.*)$/i;
const opsiRegex = /^([A-Ja-j])[.)]\s*(.*)$/;
const tipeRegex = /^tipe\s*:\s*(.+)$/i;
const bobotRegex = /^(?:bobot|poin|skor)\s*:\s*(\d+(?:[.,]\d+)?)/i;
const pasanganRegex = /^pasangan\s*:\s*(.*)$/i;
const kunciRegex = /^(?:kunci|jawaban|answer)\s*:\s*(.*)$/i;
const pairRegex = /^(.+?)\s*=>?\s*(.+)$/;
const imgRegex = /\[\[IMG:(\d+)\]\]/g;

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

function resolveBenarSalahKey(kunciRaw: string | null, options: ParsedOption[]): string | null {
  if (!kunciRaw) return null;
  const raw = kunciRaw.trim().toLowerCase();

  // Kunci berupa huruf langsung (A/B).
  const asLetter = raw.toUpperCase();
  if (/^[A-J]$/.test(asLetter) && options.some((o) => o.key === asLetter)) {
    return asLetter;
  }

  const truthy = new Set(["benar", "true", "ya"]);
  const falsy = new Set(["salah", "false", "tidak"]);
  const wanted = truthy.has(raw) ? truthy : falsy.has(raw) ? falsy : null;
  if (!wanted) return null;

  const match = options.find((o) => wanted.has(o.teks.trim().toLowerCase()));
  return match?.key ?? null;
}

function finalizeQuestion(b: Building): ParsedQuestion {
  const optionTexts = b.options.map((o) => o.teks.trim());
  const keyList = parseKeyList(b.kunciRaw);

  const jenis = detectJenis({
    tipeRaw: b.tipeRaw,
    optionTexts,
    keyList,
    pairCount: b.pairs.length,
    hasAnswerLabel: b.hasAnswerLabel,
  });

  let options: ParsedOption[] = [];
  let kunci: string | null = null;
  let kunci_list: string[] | undefined;
  let jawaban: string[] | undefined;

  if (jenis === "menjodohkan") {
    options = b.pairs.map((p, i) => ({
      key: letterAt(i),
      teks: p.left,
      pasangan: p.right,
      is_correct: true,
    }));
  } else if (jenis === "isian_singkat") {
    jawaban = parseAnswerList(b.kunciRaw);
    options = jawaban.map((a, i) => ({ key: letterAt(i), teks: a, is_correct: true }));
  } else if (jenis === "essay") {
    options = [];
  } else if (jenis === "benar_salah") {
    options = b.options.map((o) => ({ key: o.key, teks: o.teks, gambarRef: o.gambarRef }));
    kunci = resolveBenarSalahKey(b.kunciRaw, options);
    options.forEach((o) => (o.is_correct = o.key === kunci));
  } else if (jenis === "ganda_kompleks") {
    kunci_list = keyList;
    options = b.options.map((o) => ({
      key: o.key,
      teks: o.teks,
      gambarRef: o.gambarRef,
      is_correct: keyList.includes(o.key),
    }));
  } else {
    // pilihan_ganda
    kunci = keyList[0] ?? null;
    options = b.options.map((o) => ({
      key: o.key,
      teks: o.teks,
      gambarRef: o.gambarRef,
      is_correct: o.key === kunci,
    }));
  }

  return {
    nomor: b.nomor,
    jenis,
    teks_soal: b.teksParts.join("\n").trim(),
    gambarRef: b.gambarRef,
    options,
    kunci,
    kunci_list,
    jawaban,
    bobot: b.bobot,
    source: b.source,
  };
}

export function parseTextToQuestions(text: string, source: ImportSource): ParsedQuestion[] {
  const lines = text.split(/\r?\n/);
  const questions: ParsedQuestion[] = [];
  let b: Building | null = null;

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
      b = {
        nomor: parseInt(soalMatch[1], 10),
        source,
        teksParts: stem ? [stem] : [],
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
