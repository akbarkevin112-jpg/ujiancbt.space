/**
 * Pertahankan tabel saat impor Word: pipeline importer berbasis TEKS (memipihkan
 * HTML jadi baris), jadi tabel akan hilang. Pola solusi meniru penanda gambar
 * `[[IMG:n]]`: sebelum dipipihkan, tiap blok <table> diganti penanda `[[TBL:n]]`
 * (teks polos yang lolos parser), lalu setelah soal terbentuk, penanda diswap
 * kembali menjadi HTML tabel di dalam `teks_soal`.
 *
 * Keamanan akhir tetap dijamin `sanitizeRichText` saat finalisasi impor
 * (src/app/actions/import.ts) — di sini cukup normalisasi ringan + class.
 */

const TABLE_RE = /<table\b[^>]*>[\s\S]*?<\/table>/gi;
const TBL_MARKER_RE = /\[\[TBL:(\d+)\]\]/g;

/** Beri class .cbt-table pada tag <table> pembuka agar tampil bergaris (selaras editor). */
function withTableClass(tableHtml: string): string {
  return tableHtml.replace(/^<table\b[^>]*>/i, '<table class="cbt-table">');
}

/**
 * Ganti tiap <table>…</table> di HTML dengan penanda `[[TBL:n]]` (dibungkus <p>
 * agar tetap blok di kedua strategi parser), kembalikan HTML hasil + daftar HTML
 * tabel terurut indeks.
 */
export function extractTablesToMarkers(html: string): { html: string; tables: string[] } {
  if (!html || html.indexOf("<table") === -1) return { html: html ?? "", tables: [] };
  const tables: string[] = [];
  const out = html.replace(TABLE_RE, (match) => {
    const idx = tables.push(withTableClass(match)) - 1;
    return `<p>[[TBL:${idx}]]</p>`;
  });
  return { html: out, tables };
}

/** Swap penanda `[[TBL:n]]` pada teks menjadi HTML tabel. Penanda tak dikenal dibuang. */
export function reinsertTables(text: string | null | undefined, tables: string[]): string {
  if (!text) return text ?? "";
  if (tables.length === 0 || text.indexOf("[[TBL:") === -1) return text;
  return text.replace(TBL_MARKER_RE, (_m, i: string) => tables[Number(i)] ?? "");
}

/** Terapkan reinsert ke teks_soal + teks opsi tiap soal (in-place) — dipakai importer. */
export function reinsertTablesIntoQuestions<
  T extends { teks_soal: string; options?: { teks: string }[] }
>(questions: T[], tables: string[]): void {
  if (tables.length === 0) return;
  for (const q of questions) {
    q.teks_soal = reinsertTables(q.teks_soal, tables);
    for (const o of q.options ?? []) {
      o.teks = reinsertTables(o.teks, tables);
    }
  }
}
