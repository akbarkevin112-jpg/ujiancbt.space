// Identitas & kontak resmi layanan — dipakai halaman legal (S&K, Privasi, Refund,
// Kontak, FAQ) dan footer. Sumber tunggal agar konsisten di seluruh situs.

export const LEGAL = {
  brand: "Ujian CBT",
  domain: "ujiancbt.space",
  url: "https://ujiancbt.space",
  /** Pemilik/operator layanan (perorangan). */
  operator: "Kevin Akbar Maulana",
  email: "halo@ujiancbt.space",
  /** Nomor telepon / WhatsApp yang dipajang. */
  phone: "0881-0363-91654",
  /** Nomor untuk tautan wa.me (format internasional tanpa +). */
  whatsapp: "62881036391654",
  address: "Jln. Ahmad Yani Timur, Garut, Jawa Barat, 44182",
  /** Tanggal berlaku terakhir dokumen legal. */
  updated: "3 Juli 2026",
} as const;

export const LEGAL_LINKS = [
  { href: "/faq", label: "FAQ" },
  { href: "/syarat-ketentuan", label: "Syarat & Ketentuan" },
  { href: "/kebijakan-privasi", label: "Kebijakan Privasi" },
  { href: "/refund-policy", label: "Kebijakan Pengembalian Dana" },
  { href: "/kontak", label: "Kontak" },
] as const;

export function waLink(text?: string): string {
  const base = `https://wa.me/${LEGAL.whatsapp}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
