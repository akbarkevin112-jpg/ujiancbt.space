import type { ParsedQuestion, ParsedOption, ImportSource } from "./types";
import { detectJenis, letterAt, looksLikeEssayAnswer, parseKeyList, parseAnswerList } from "./detect-type";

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

  // Kode semantik Benar/Salah (termasuk singkatan satu huruf "B"/"S") dicek LEBIH
  // DULU: "B" kebetulan juga valid sebagai huruf posisi opsi ke-2 ("Salah"), tapi
  // maksud penulis pada soal benar/salah nyaris selalu "Benar" (opsi pertama).
  // Tanpa ini, "Kunci: B" tersimpan sebagai kunci "Salah" (kebalik), dan
  // "Kunci: S" tidak dikenali sama sekali (di luar rentang huruf posisi) sehingga
  // soal gagal validasi "tepat satu kunci benar" dan tidak ikut tersimpan.
  const truthy = new Set(["benar", "true", "ya", "b"]);
  const falsy = new Set(["salah", "false", "tidak", "s"]);
  const wanted = truthy.has(raw) ? truthy : falsy.has(raw) ? falsy : null;
  if (wanted) {
    const byText = options.find((o) => wanted.has(o.teks.trim().toLowerCase()));
    if (byText) return byText.key;
  }

  const asLetter = raw.toUpperCase();
  if (/^[A-J]$/.test(asLetter) && options.some((o) => o.key === asLetter)) {
    return asLetter;
  }

  return null;
}

/** Baris yang "berakhir seperti pertanyaan" (penanda batas stem → opsi). */
function endsLikeStem(line: string): boolean {
  return /(\?|…|\.\.\.|:)\s*$/.test(line);
}

/**
 * ADITIF & AMAN: hanya untuk soal yang TIDAK punya opsi berlabel sama sekali
 * (kalau ada, fungsi ini langsung keluar — soal PG normal tak tersentuh).
 *
 * Pola yang ditangani: penulis lupa memberi label A./B./C. pada opsi, sehingga
 * opsi tertulis sebagai baris-baris polos antara stem dan "Kunci: <huruf>".
 * Contoh:
 *   48. ... Jenis error apakah ini?
 *   Syntax Error            <- mestinya A.
 *   Runtime Error           <- mestinya B.
 *   ...
 *   Kunci: D
 * Sinyal andal = kunci berupa SATU huruf A–E + ada 2–6 baris kandidat setelah
 * baris stem yang berakhir "?"/"…"/":". Baris-baris itu dijadikan opsi A,B,C…
 */
function inferUnlabeledOptions(b: RawQuestion): void {
  if (b.options.length > 0 || b.pairs.length > 0 || b.tipeRaw) return;
  if (!b.kunciRaw) return;
  const km = b.kunciRaw.trim().match(/^([A-Ea-e])$/);
  if (!km) return; // kunci bukan huruf tunggal A–E → biarkan (isian/essay sungguhan)
  const kunciIdx = km[1].toUpperCase().charCodeAt(0) - 64; // A=1..E=5

  const lines = b.teks_soal.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (lines.length < 3) return; // butuh minimal stem + 2 opsi

  let boundary = lines.findIndex(endsLikeStem);
  if (boundary < 0) boundary = 0; // fallback: baris pertama = stem
  const candidates = lines.slice(boundary + 1);
  if (candidates.length < 2 || candidates.length > 6) return; // di luar rentang opsi wajar → aman: lewati
  if (candidates.length < kunciIdx) return; // kunci > jumlah opsi → data tak konsisten, jangan tebak

  b.options = candidates.map((teks, i) => ({ key: String.fromCharCode(65 + i), teks }));
  b.teks_soal = lines.slice(0, boundary + 1).join("\n");
}

/**
 * Rakit ParsedQuestion final dari potongan mentah — dipakai bersama oleh parser
 * teks (Word/PDF) dan CSV agar deteksi jenis & penyusunan opsi konsisten.
 */
export function buildQuestion(b: RawQuestion): ParsedQuestion {
  inferUnlabeledOptions(b); // hanya berefek bila soal tak punya opsi berlabel
  const optionTexts = b.options.map((o) => o.teks.trim());
  const keyList = parseKeyList(b.kunciRaw);

  const jenis = detectJenis({
    tipeRaw: b.tipeRaw,
    optionTexts,
    keyList,
    pairCount: b.pairs.length,
    // "Kunci:" berisi pembahasan panjang pada soal tanpa opsi = essay, bukan isian.
    hasAnswerLabel: b.hasAnswerLabel && !looksLikeEssayAnswer(b.kunciRaw),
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
