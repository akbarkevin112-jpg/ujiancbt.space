/**
 * Resolusi id referensi dari beberapa kandidat nilai sel (urut prioritas).
 * Menerima nilai berupa **ID numerik** ("20") ATAU **nama** ("Pramuka" → dicari
 * di peta nama→id). Toleran terhadap variasi template buatan sekolah.
 * Kembalikan null bila tak ada kandidat yang cocok.
 */
export function resolveRefId(
  values: (string | null | undefined)[],
  nameToId: Map<string, number>
): number | null {
  for (const v of values) {
    const s = (v ?? "").trim();
    if (!s) continue;
    if (/^\d+$/.test(s)) return parseInt(s, 10); // ID numerik langsung
    const byName = nameToId.get(s.toLowerCase()); // atau cocokkan via NAMA
    if (byName != null) return byName;
  }
  return null;
}
