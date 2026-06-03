import type { ParsedQuestion, ParsedOption, ImportSource } from "./types";
import { detectJenis, letterAt, parseKeyList, parseAnswerList } from "./detect-type";

export interface RawOption {
  key: string;
  teks: string;
  gambar?: string | null;
  gambarRef?: number;
}

export interface RawPair {
  left: string;
  right: string;
}

export interface RawQuestion {
  nomor: number | null;
  source?: ImportSource;
  teks_soal: string;
  gambar?: string | null;
  gambarRef?: number;
  tipeRaw: string | null;
  bobot: number | null;
  options: RawOption[];
  kunciRaw: string | null;
  hasAnswerLabel: boolean;
  pairs: RawPair[];
}

function resolveBenarSalahKey(kunciRaw: string | null, options: RawOption[]): string | null {
  if (!kunciRaw) return null;
  const raw = kunciRaw.trim().toLowerCase();

  const asLetter = raw.toUpperCase();
  if (/^[A-J]$/.test(asLetter) && options.some((o) => o.key === asLetter)) {
    return asLetter;
  }

  const truthy = new Set(["benar", "true", "ya"]);
  const falsy = new Set(["salah", "false", "tidak"]);
  const wanted = truthy.has(raw) ? truthy : falsy.has(raw) ? falsy : null;
  if (!wanted) return null;

  return options.find((o) => wanted.has(o.teks.trim().toLowerCase()))?.key ?? null;
}

/**
 * Rakit ParsedQuestion final dari potongan mentah — dipakai bersama oleh parser
 * teks (Word/PDF) dan CSV agar deteksi jenis & penyusunan opsi konsisten.
 */
export function buildQuestion(b: RawQuestion): ParsedQuestion {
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
    kunci = resolveBenarSalahKey(b.kunciRaw, b.options);
    options = b.options.map((o) => ({
      key: o.key,
      teks: o.teks,
      gambar: o.gambar ?? null,
      gambarRef: o.gambarRef,
      is_correct: o.key === kunci,
    }));
  } else if (jenis === "ganda_kompleks") {
    kunci_list = keyList;
    options = b.options.map((o) => ({
      key: o.key,
      teks: o.teks,
      gambar: o.gambar ?? null,
      gambarRef: o.gambarRef,
      is_correct: keyList.includes(o.key),
    }));
  } else {
    // pilihan_ganda
    kunci = keyList[0] ?? null;
    options = b.options.map((o) => ({
      key: o.key,
      teks: o.teks,
      gambar: o.gambar ?? null,
      gambarRef: o.gambarRef,
      is_correct: o.key === kunci,
    }));
  }

  return {
    nomor: b.nomor,
    jenis,
    teks_soal: b.teks_soal.trim(),
    gambar: b.gambar ?? null,
    gambarRef: b.gambarRef,
    options,
    kunci,
    kunci_list,
    jawaban,
    bobot: b.bobot,
    source: b.source,
  };
}
