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
// Pembuka blok STIMULUS yang muncul SETELAH opsi → milik soal berikutnya, bukan
// lanjutan opsi terakhir (mis. "Perhatikan teks berikut!", "Bacalah ...").
const stimulusOpenerRegex = /^(perhatikan|bacalah|baca|cermati|simak|amati|tirukan|lengkapi)\b|berikut\s*!?$/i;
// Soal yang merujuk balik ke stimulus sebelumnya (tabel/teks/dialog) → ikut
// menerima stimulus yang sama (stimulus dipakai beberapa soal berurutan).
const stimulusRefRegex = /\btabel\b|\brumpang\b|\btersebut\b|\bdi atas\b|\bdi bawah\b|\bdialog\b|\bkutipan\b|\bparagraf\b|\bwacana\b/i;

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
  // STIMULUS (tabel ATAU teks spt dialog) yang muncul SETELAH opsi: ditahan agar
  // tak tertelan ke opsi terakhir, lalu di-prepend sebagai stem soal berikutnya.
  // `sticky` diwariskan ke soal-soal lanjutan yang masih merujuk stimulus itu
  // (mis. "dialog tersebut", "tabel rumpang") agar satu stimulus dipakai beberapa
  // soal berurutan. `capturing` = sedang menampung baris-baris stimulus.
  let pendingStimulus: string[] = [];
  let stickyStimulus: string[] = [];
  let capturing = false;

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
      capturing = false; // soal baru mulai → berhenti menampung stimulus
      const { text: stem, ref } = extractImageRef(soalMatch[2]);
      // Stimulus di awal stem: stimulus tepat sebelum soal ini, ATAU stimulus
      // sticky bila soal ini masih merujuknya ("dialog tersebut"/"tabel").
      const lead: string[] = [];
      if (pendingStimulus.length > 0) {
        lead.push(...pendingStimulus);
        stickyStimulus = [...pendingStimulus];
        pendingStimulus = [];
      } else if (stickyStimulus.length > 0 && stimulusRefRegex.test(soalMatch[2])) {
        lead.push(...stickyStimulus);
      } else {
        stickyStimulus = [];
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

    // Sedang menampung stimulus pasca-opsi (mis. dialog) → tahan semua baris ke
    // buffer sampai soal berikutnya. Nomor soal sudah ditangani di atas.
    if (capturing) {
      pendingStimulus.push(line);
      continue;
    }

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

    // Penanda tabel berdiri sendiri: JANGAN ditelan ke opsi. Tahan sbg stimulus
    // soal berikutnya, dan mulai menampung (tabel bisa diikuti teks penjelas).
    if (tblLineRegex.test(line)) {
      pendingStimulus.push(line);
      capturing = true;
      continue;
    }

    // Pembuka stimulus SETELAH opsi (mis. "Perhatikan teks berikut!" + dialog):
    // ini milik soal BERIKUTNYA, bukan lanjutan opsi terakhir. Mulai menampung.
    if (b.context === "opsi" && stimulusOpenerRegex.test(line)) {
      pendingStimulus.push(line);
      capturing = true;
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
