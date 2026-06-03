import type { ParsedQuestion } from "./types";
import { buildQuestion, type RawOption, type RawPair } from "./build-question";
import { normalizeJenis } from "./detect-type";

const OPTION_LETTERS = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];

export function parseCsvToQuestions(rows: Record<string, string>[]): ParsedQuestion[] {
  return rows.map((r) => {
    const normalizeKey = (value: string) => value.replace(/^﻿/, "").trim().toLowerCase();
    const get = (key: string) => {
      const matchedKey = Object.keys(r).find((candidate) => normalizeKey(candidate) === key);
      return matchedKey ? (r[matchedKey] ?? "").trim() : "";
    };

    const tipeRaw = get("tipe") || null;
    const jenisHint = normalizeJenis(tipeRaw);

    const options: RawOption[] = [];
    const pairs: RawPair[] = [];

    for (const letter of OPTION_LETTERS) {
      const teks = get(`opsi_${letter}`);
      const gambar = get(`opsi_${letter}_gambar`);
      if (!teks && !gambar) continue;

      // Menjodohkan: tiap sel opsi berisi "Kiri = Kanan".
      if (jenisHint === "menjodohkan" && teks) {
        const m = teks.match(/^(.+?)\s*=>?\s*(.+)$/);
        if (m) {
          pairs.push({ left: m[1].trim(), right: m[2].trim() });
          continue;
        }
      }

      options.push({ key: letter.toUpperCase(), teks, gambar: gambar || null });
    }

    const nomorStr = get("nomor");
    const nomorParsed = nomorStr ? parseInt(nomorStr, 10) : NaN;

    const bobotStr = get("bobot");
    const bobot = bobotStr ? parseFloat(bobotStr) : null;

    const kunci = get("kunci");
    const jawaban = get("jawaban");

    return buildQuestion({
      nomor: isNaN(nomorParsed) ? null : nomorParsed,
      source: "csv",
      teks_soal: get("teks_soal"),
      gambar: get("gambar_url") || null,
      tipeRaw,
      bobot: bobot !== null && isNaN(bobot) ? null : bobot,
      options,
      kunciRaw: kunci || jawaban || null,
      hasAnswerLabel: !!(kunci || jawaban),
      pairs,
    });
  });
}
