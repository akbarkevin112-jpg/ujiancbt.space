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

export interface RosterEntryInput {
  nama: string;
  /** Nomor absen yang ditulis di depan nama ("1. Andi", "1<Tab>Andi"), bila ada. */
  no: number | null;
}

// "1. Andi", "1) Andi", "1 - Andi", "1<Tab>Andi" (salin kolom No & Nama dari Excel).
const NUMBERED_LINE = /^(\d{1,4})\s*(?:[.)\-:]\s*|\s+)(\S.*)$/;
// Baris judul kolom yang ikut tersalin dari Excel, mis. "No  Nama" / "Nama Siswa".
const HEADER_LINE = /^(?:no\.?\s*(?:absen)?\s*)?(?:nama(?:\s+(?:siswa|lengkap|peserta))?)$/i;

/**
 * Parse blok teks daftar nama (satu nama per baris) → entri rapi, unik
 * (case-insensitive), tanpa baris kosong. Nomor di depan nama dibaca sebagai
 * nomor absen dan dibuang dari nama.
 */
export function parseRosterEntries(text: string): RosterEntryInput[] {
  const seen = new Set<string>();
  const result: RosterEntryInput[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || HEADER_LINE.test(cleanRosterName(line))) continue;
    const match = NUMBERED_LINE.exec(line);
    const nama = cleanRosterName(match ? match[2] : line);
    if (!nama) continue;
    const key = normalizeRosterName(nama);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({ nama, no: match ? Number(match[1]) : null });
  }
  return result;
}

/**
 * Nomor absen hasil impor, per nama ternormalisasi.
 * - Biasa: nomor yang ditulis dipakai apa adanya (juga untuk nama lama); nama
 *   baru tanpa nomor diberi nomor setelah nomor terbesar.
 * - `urutUlang`: urutan daftar menjadi nomor absen kelas; nama lama yang tidak
 *   ada di daftar ditaruh di belakang (urut nomor lamanya).
 */
export function planRosterNumbers(
  existing: { nama: string; no_absen?: number | null }[],
  entries: RosterEntryInput[],
  urutUlang: boolean
): Map<string, number> {
  const numberFor = new Map<string, number>();
  const existingKeys = new Set(existing.map((r) => normalizeRosterName(r.nama)));

  if (urutUlang) {
    entries.forEach((e, i) => numberFor.set(normalizeRosterName(e.nama), e.no ?? i + 1));
    let next = Math.max(entries.length, ...entries.map((e) => e.no ?? 0));
    const listed = new Set(entries.map((e) => normalizeRosterName(e.nama)));
    existing
      .filter((r) => !listed.has(normalizeRosterName(r.nama)))
      .sort(
        (a, b) =>
          (a.no_absen ?? Number.POSITIVE_INFINITY) - (b.no_absen ?? Number.POSITIVE_INFINITY) ||
          a.nama.localeCompare(b.nama, "id")
      )
      .forEach((r) => numberFor.set(normalizeRosterName(r.nama), ++next));
    return numberFor;
  }

  let next = Math.max(0, ...existing.map((r) => r.no_absen ?? 0), ...entries.map((e) => e.no ?? 0));
  for (const e of entries) if (e.no !== null) numberFor.set(normalizeRosterName(e.nama), e.no);
  for (const e of entries) {
    const key = normalizeRosterName(e.nama);
    if (!existingKeys.has(key) && !numberFor.has(key)) numberFor.set(key, ++next);
  }
  return numberFor;
}

/** Seperti parseRosterEntries, tetapi hanya namanya. */
export function parseRosterNames(text: string): string[] {
  return parseRosterEntries(text).map((entry) => entry.nama);
}
