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

/** Teks polos tiap sel sebuah tabel HTML (urut). */
function tableCellValues(tableHtml: string): string[] {
  const cells = tableHtml.match(/<(td|th)\b[\s\S]*?<\/(td|th)>/gi) || [];
  return cells.map((c) =>
    c
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/\s+/g, " ")
      .trim()
  );
}

/**
 * Parse "tabel kunci jawaban" (mis. kolom No. | Jawaban berulang) menjadi peta
 * { nomorSoal -> huruf }. Mendukung tata-letak banyak kolom: sel diratakan lalu
 * tiap pasangan (angka, huruf A–E berurutan) diambil. Mengembalikan {} bila
 * tabel ini bukan tabel kunci.
 */
export function parseAnswerKeyTable(tableHtml: string): Record<number, string> {
  const vals = tableCellValues(tableHtml);
  const map: Record<number, string> = {};
  for (let i = 0; i < vals.length - 1; i++) {
    if (/^\d{1,3}$/.test(vals[i]) && /^[A-Ea-e]$/.test(vals[i + 1])) {
      map[parseInt(vals[i], 10)] = vals[i + 1].toUpperCase();
    }
  }
  return map;
}

interface KeyedQuestion {
  nomor: number | null;
  kunci: string | null;
  kunci_list?: string[];
  options: { key: string; is_correct?: boolean }[];
}

/**
 * Cari tabel kunci jawaban di antara tabel terekstrak, terapkan kuncinya ke soal
 * (HANYA soal yang BELUM punya kunci — tak menimpa kunci dari teks), lalu kosongkan
 * tabel kunci agar tak ikut disisipkan sebagai konten soal. Aman: tabel non-kunci
 * (mis. tabel stimulus) tak tersentuh. Mengembalikan jumlah kunci yang diterapkan.
 */
export function applyAnswerKeyFromTables(questions: KeyedQuestion[], tables: string[]): number {
  let applied = 0;
  for (let t = 0; t < tables.length; t++) {
    const map = parseAnswerKeyTable(tables[t]);
    if (Object.keys(map).length < 5) continue; // bukan tabel kunci (ambang aman)

    tables[t] = ""; // jangan sisipkan tabel kunci sebagai konten
    for (const q of questions) {
      if (q.nomor == null) continue;
      const letter = map[q.nomor];
      if (!letter) continue;
      const hasKey = !!q.kunci || (q.kunci_list?.length ?? 0) > 0;
      if (hasKey) continue; // hormati kunci yang sudah terbaca dari teks
      if (!q.options.some((o) => o.key === letter)) continue; // hanya tipe berbasis huruf
      q.kunci = letter;
      for (const o of q.options) o.is_correct = o.key === letter;
      applied++;
    }
  }
  return applied;
}
