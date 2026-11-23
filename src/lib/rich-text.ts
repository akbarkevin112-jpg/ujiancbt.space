/**
 * Konversi teks soal ke HTML untuk editor (TipTap).
 *
 * Soal hasil import disimpan sebagai teks biasa dengan enter ("\n"), misalnya dialog
 * "Dr. Nia: ...\nDev: ...". Bila teks itu dimuat apa adanya, editor membacanya sebagai
 * HTML sehingga semua enter dianggap spasi; begitu disimpan, seluruh dialog menyatu
 * jadi satu paragraf. Di sini enter diubah jadi baris baru editor sebelum dimuat:
 * baris berurutan -> <br>, baris kosong -> paragraf baru.
 */

/** Tag blok HTML: baris yang diawali tag ini dibiarkan apa adanya (mis. tabel hasil import). */
const BLOCK_START = /^<(p|div|table|ul|ol|h[1-6]|blockquote|pre|figure)\b/i;

/** HTML buatan editor tidak pernah berisi enter; hanya teks biasa (hasil import/lama) yang perlu diubah. */
export function toEditorHtml(value: string): string {
  if (!value || !value.includes("\n")) return value;

  const blocks: string[] = [];
  let lines: string[] = [];
  const flush = () => {
    if (lines.length) blocks.push(`<p>${lines.join("<br>")}</p>`);
    lines = [];
  };

  for (const raw of value.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }
    if (BLOCK_START.test(line.trim())) {
      flush();
      blocks.push(line.trim());
      continue;
    }
    lines.push(line);
  }
  flush();
  return blocks.join("");
}
