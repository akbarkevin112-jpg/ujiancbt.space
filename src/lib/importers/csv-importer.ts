import type { ParsedQuestion } from "./types";

export function parseCsvToQuestions(rows: Record<string, string>[]): ParsedQuestion[] {
  return rows.map((r) => {
    const normalizeKey = (value: string) => value.replace(/^\uFEFF/, "").trim().toLowerCase();
    const get = (key: string) => {
      const matchedKey = Object.keys(r).find((candidate) => normalizeKey(candidate) === key);
      return matchedKey ? r[matchedKey] : "";
    };

    const options = [];
    if (get("opsi_a")) options.push({ key: "A", teks: get("opsi_a").trim() });
    if (get("opsi_b")) options.push({ key: "B", teks: get("opsi_b").trim() });
    if (get("opsi_c")) options.push({ key: "C", teks: get("opsi_c").trim() });
    if (get("opsi_d")) options.push({ key: "D", teks: get("opsi_d").trim() });
    if (get("opsi_e")) options.push({ key: "E", teks: get("opsi_e").trim() });

    const nomorStr = get("nomor")?.trim();
    const nomor = nomorStr ? parseInt(nomorStr, 10) : null;
    
    let bobot = null;
    if (get("bobot")?.trim()) {
      bobot = parseFloat(get("bobot").trim());
    }

    return {
      nomor: isNaN(nomor as number) ? null : nomor,
      teks_soal: get("teks_soal")?.trim() || "",
      options,
      kunci: get("kunci")?.trim() || null,
      bobot,
      source: "csv"
    };
  });
}
