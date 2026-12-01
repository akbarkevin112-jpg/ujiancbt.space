import type { ParsedJenis } from "./types";

/** Huruf opsi ke-i (0 -> "A", 1 -> "B", ...). */
export function letterAt(index: number): string {
  return String.fromCharCode(65 + index);
}

/** Sinonim penanda `Tipe:` -> jenis kanonik. Case-insensitive. */
export function normalizeJenis(raw: string | null | undefined): ParsedJenis | null {
  if (!raw) return null;
  const s = raw
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");

  const table: Record<string, ParsedJenis> = {
    pg: "pilihan_ganda",
    "pilihan ganda": "pilihan_ganda",
    pilgan: "pilihan_ganda",
    gk: "ganda_kompleks",
    "ganda kompleks": "ganda_kompleks",
    kompleks: "ganda_kompleks",
    "pilihan ganda kompleks": "ganda_kompleks",
    essay: "essay",
    esai: "essay",
    uraian: "essay",
    bs: "benar_salah",
    "benar salah": "benar_salah",
    "benar/salah": "benar_salah",
    "true false": "benar_salah",
    isian: "isian_singkat",
    "isian singkat": "isian_singkat",
    "jawaban singkat": "isian_singkat",
    singkat: "isian_singkat",
    menjodohkan: "menjodohkan",
    jodohkan: "menjodohkan",
    matching: "menjodohkan",
    pasangkan: "menjodohkan",
    pasangan: "menjodohkan",
  };

  return table[s] ?? null;
}

const TRUE_FALSE_WORDS = new Set(["benar", "salah", "true", "false", "ya", "tidak"]);

/** Parse string kunci jadi daftar huruf opsi (A–J). Mendukung "A, C", "A C", "A dan C". */
export function parseKeyList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .replace(/\bdan\b/gi, " ")
    .replace(/&/g, " ")
    .split(/[\s,;/]+/)
    .map((t) => t.trim().toUpperCase())
    .filter((t) => /^[A-J]$/.test(t));
}

/** Pisahkan alternatif jawaban isian: "jakarta | DKI Jakarta". */
export function parseAnswerList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  return raw
    .split("|")
    // Guru kadang menulis tipe soal di baris kunci: "Kunci: poster (isian singkat)".
    // Label itu bukan bagian jawaban — kalau ikut, siswa yang menjawab "poster" dinilai salah.
    .map((t) => t.trim().replace(/\s*\((?:isian(?:\s+singkat)?|jawaban\s+singkat|singkat)\)\s*$/i, "").trim())
    .filter((t) => {
      const key = t.toLowerCase();
      if (t.length === 0 || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

/**
 * "Kunci:" pada soal TANPA opsi yang isinya penjelasan/pembahasan (bukan
 * jawaban singkat) → soal uraian (essay), bukan isian singkat. Mis.
 * "W = F × s = 48 Joule" atau "1) Kerongkongan; 2) Lambung; …".
 */
export function looksLikeEssayAnswer(raw: string | null | undefined): boolean {
  const text = (raw ?? "").trim();
  if (!text) return false;
  if (/[=;]/.test(text) || /\n/.test(text)) return true;
  return parseAnswerList(text).some((alt) => alt.length > 40 || alt.split(/\s+/).length > 5);
}

export function looksLikeBenarSalah(optionTexts: string[]): boolean {
  if (optionTexts.length !== 2) return false;
  return optionTexts.every((t) => TRUE_FALSE_WORDS.has(t.trim().toLowerCase()));
}

export interface DetectInput {
  tipeRaw: string | null;
  optionTexts: string[];
  keyList: string[];
  pairCount: number;
  hasAnswerLabel: boolean; // ada "Kunci:" / "Jawaban:" / "Answer:"
}

/**
 * Tentukan jenis soal: penanda `Tipe:` menang; bila tidak ada, pakai heuristik.
 */
export function detectJenis(input: DetectInput): ParsedJenis {
  const explicit = normalizeJenis(input.tipeRaw);
  if (explicit) return explicit;

  const { optionTexts, keyList, pairCount, hasAnswerLabel } = input;

  if (pairCount > 0) return "menjodohkan";

  if (optionTexts.length === 0) {
    // Tanpa opsi: ada label jawaban -> isian singkat; selain itu -> essay.
    return hasAnswerLabel ? "isian_singkat" : "essay";
  }

  if (looksLikeBenarSalah(optionTexts)) return "benar_salah";

  if (keyList.length >= 2) return "ganda_kompleks";

  return "pilihan_ganda";
}
