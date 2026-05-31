import type { ParsedQuestion, ImportSource } from "./types";

export function parseTextToQuestions(text: string, source: ImportSource): ParsedQuestion[] {
  const lines = text.split(/\r?\n/);
  const questions: ParsedQuestion[] = [];

  let currentQuestion: Partial<ParsedQuestion> | null = null;
  let currentOptionKey: string | null = null;
  let currentContext: "soal" | "opsi" | null = null;

  const soalRegex = /^(?:Nomor\s+)?(\d+)(?:\.|\))\s+(.*)/i;
  const opsiRegex = /^([a-e])(?:\.|\))\s+(.*)/i;
  const kunciRegex = /^(?:Kunci|Jawaban|Answer)\s*:\s*([a-e])/i;
  const bobotRegex = /^(?:Bobot|Skor|Poin)\s*:\s*([\d.]+)/i;

  for (let line of lines) {
    line = line.trim();
    if (!line) continue;

    const soalMatch = line.match(soalRegex);
    if (soalMatch) {
      if (currentQuestion) {
        questions.push(currentQuestion as ParsedQuestion);
      }

      currentQuestion = {
        nomor: parseInt(soalMatch[1], 10),
        teks_soal: soalMatch[2],
        options: [],
        kunci: null,
        bobot: null,
        source,
      };
      currentContext = "soal";
      currentOptionKey = null;
      continue;
    }

    if (!currentQuestion) continue;

    const kunciMatch = line.match(kunciRegex);
    if (kunciMatch) {
      currentQuestion.kunci = kunciMatch[1].toUpperCase();
      currentContext = null;
      continue;
    }

    const bobotMatch = line.match(bobotRegex);
    if (bobotMatch) {
      currentQuestion.bobot = parseFloat(bobotMatch[1]);
      currentContext = null;
      continue;
    }

    const opsiMatch = line.match(opsiRegex);
    if (opsiMatch) {
      const key = opsiMatch[1].toUpperCase();
      const teks = opsiMatch[2];

      const existingOpt = currentQuestion.options!.find(o => o.key === key);
      if (existingOpt) {
        existingOpt.teks = teks;
      } else {
        currentQuestion.options!.push({ key, teks });
      }

      currentOptionKey = key;
      currentContext = "opsi";
      continue;
    }

    if (currentContext === "soal") {
      currentQuestion.teks_soal += "\n" + line;
    } else if (currentContext === "opsi" && currentOptionKey) {
      const opt = currentQuestion.options!.find((o) => o.key === currentOptionKey);
      if (opt) {
        opt.teks += "\n" + line;
      }
    }
  }

  if (currentQuestion) {
    questions.push(currentQuestion as ParsedQuestion);
  }

  return questions;
}
