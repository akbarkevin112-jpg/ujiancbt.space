// Urut & ketuntasan untuk tabel rekap hasil ujian (fungsi murni, bisa dites).

export type SortField = "nama" | "score" | "kelas";
export type SortOrder = "asc" | "desc";
export type Ketuntasan = "ALL" | "tuntas" | "belum" | "pending";

/** Tuntas / belum tuntas berdasar KKM; siswa tanpa nilai (esai belum dinilai / belum selesai) = pending. */
export function ketuntasanOf(score: number | null | undefined, kkm: number): Exclude<Ketuntasan, "ALL"> {
  if (score === null || score === undefined) return "pending";
  return score >= kkm ? "tuntas" : "belum";
}

/** Urutkan hasil; siswa tanpa nilai selalu di bawah saat urut nilai, nilai sama → urut nama. */
export function sortResults<T extends { nama: string; kelas: string; score: number | null }>(
  rows: T[],
  field: SortField,
  order: SortOrder
): T[] {
  const dir = order === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (field === "score") {
      const aNull = a.score === null || a.score === undefined;
      const bNull = b.score === null || b.score === undefined;
      if (aNull !== bNull) return aNull ? 1 : -1;
      const diff = aNull ? 0 : ((a.score as number) - (b.score as number)) * dir;
      return diff !== 0 ? diff : a.nama.localeCompare(b.nama, "id");
    }
    const key = field === "kelas" ? "kelas" : "nama";
    const cmp = a[key].localeCompare(b[key], "id", { numeric: true }) * dir;
    return cmp !== 0 ? cmp : a.nama.localeCompare(b.nama, "id");
  });
}
