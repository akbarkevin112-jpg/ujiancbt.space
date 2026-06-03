/**
 * Util roster peserta (E2). Murni & deterministik — dipakai oleh server action
 * roster maupun validasi login siswa. Tidak menyentuh DB/IO.
 */

/** Normalisasi nama untuk pencocokan: trim, lowercase, rapatkan spasi ganda. */
export function normalizeRosterName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Bentuk tampilan rapi sebuah nama (trim + rapatkan spasi, kapitalisasi asli dipertahankan). */
export function cleanRosterName(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/**
 * Parse blok teks daftar nama (satu nama per baris) → array nama rapi, unik
 * (case-insensitive), tanpa baris kosong.
 */
export function parseRosterNames(text: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const nama = cleanRosterName(rawLine);
    if (!nama) continue;
    const key = normalizeRosterName(nama);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(nama);
  }
  return result;
}
