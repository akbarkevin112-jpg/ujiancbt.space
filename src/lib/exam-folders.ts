/**
 * Aturan folder ujian (murni, tanpa DB) — dipakai server action dan daftar ujian.
 * Folder mengelompokkan ujian semua mapel, mis. "ASAS 2026".
 */

export const FOLDER_NAME_MAX = 80;

/** Nilai filter khusus: ujian yang belum dimasukkan ke folder mana pun. */
export const NO_FOLDER = "__tanpa_folder__";

/** Rapikan nama folder: buang spasi tepi & ganda. Null bila kosong atau terlalu panjang. */
export function normalizeFolderName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const nama = raw.replace(/\s+/g, " ").trim();
  if (!nama || nama.length > FOLDER_NAME_MAX) return null;
  return nama;
}

/** Filter folder: "all" = semua ujian, NO_FOLDER = tanpa folder, selain itu = id folder. */
export function matchesFolder(exam: { folder_id?: string | null }, filter: string): boolean {
  if (filter === "all") return true;
  if (filter === NO_FOLDER) return !exam.folder_id;
  return exam.folder_id === filter;
}

/** Jumlah ujian per folder (kunci = id folder, NO_FOLDER untuk yang tanpa folder). */
export function countByFolder(exams: Array<{ folder_id?: string | null }>): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const e of exams) {
    const key = e.folder_id || NO_FOLDER;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}
