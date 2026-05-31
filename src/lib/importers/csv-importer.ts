import type { ParsedQuestion } from "./types";

export function parseCsvToQuestions(rows: Record<string, string>[]): ParsedQuestion[] {
  return rows.map((r) => {
    const options = [];
    if (r.opsi_a) options.push({ key: "A", teks: r.opsi_a.trim() });
    if (r.opsi_b) options.push({ key: "B", teks: r.opsi_b.trim() });
    if (r.opsi_c) options.push({ key: "C", teks: r.opsi_c.trim() });
    if (r.opsi_d) options.push({ key: "D", teks: r.opsi_d.trim() });
    if (r.opsi_e) options.push({ key: "E", teks: r.opsi_e.trim() });

    const nomorStr = r.nomor?.trim();
    const nomor = nomorStr ? parseInt(nomorStr, 10) : null;
    
    let bobot = null;
    if (r.bobot?.trim()) {
      bobot = parseFloat(r.bobot.trim());
    }

    return {
      nomor: isNaN(nomor as number) ? null : nomor,
      teks_soal: r.teks_soal?.trim() || "",
      options,
      kunci: r.kunci?.trim() || null,
      bobot,
      source: "csv"
    };
  });
}
