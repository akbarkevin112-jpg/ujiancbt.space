// Helper kecil untuk membangun tautan wa.me (klik → buka WhatsApp dgn pesan terisi).

/** Bangun URL wa.me. `number` boleh berisi spasi/strip; akan dibersihkan ke digit. */
export function buildWaLink(number: string, text: string): string {
  const num = (number || "").replace(/[^0-9]/g, "");
  const base = num ? `https://wa.me/${num}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}
