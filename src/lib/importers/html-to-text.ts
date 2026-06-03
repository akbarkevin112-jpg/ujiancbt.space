/**
 * Ubah HTML hasil mammoth menjadi teks baris-per-baris, sambil mempertahankan
 * penanda gambar `[[IMG:n]]` (disisipkan lewat atribut <img>) pada posisinya.
 * Tidak menambah dependency — cukup regex.
 */

const BR = /<br\s*\/?>/gi;
const BLOCK_CLOSE = /<\/(p|div|h[1-6]|li|tr|table|ul|ol|blockquote|section|article)>/gi;

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(parseInt(n, 10)));
}

export function htmlToTextWithMarkers(html: string): string {
  if (!html) return "";
  let s = html;

  // <img> -> ambil penanda [[IMG:n]] dari atributnya (src/alt), selain itu buang.
  s = s.replace(/<img\b[^>]*>/gi, (tag) => {
    const m = tag.match(/\[\[IMG:(\d+)\]\]/);
    return m ? ` ${m[0]} ` : " ";
  });

  // Akhir blok -> newline; sel tabel -> spasi (hindari kolom menyatu).
  s = s.replace(BR, "\n").replace(BLOCK_CLOSE, "\n");
  s = s.replace(/<\/(td|th)>/gi, " ");

  // Buang sisa tag.
  s = s.replace(/<[^>]+>/g, "");

  s = decodeEntities(s);

  // Normalisasi spasi tiap baris, rapikan baris kosong berlebih.
  s = s.replace(/\r/g, "");
  s = s
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n");
  s = s.replace(/\n{3,}/g, "\n\n");

  return s.trim();
}
