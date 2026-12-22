// Konten marketing landing page. Angka harga masih DRAFT — sesuaikan nanti.
// Sumber: plan_saas.md §3.

import { SEB_DOWNLOAD } from "@/lib/seb";

export interface PlanTier {
  id: string;
  name: string;
  tagline: string;
  /** Harga dasar per bulan (paket 1 bulan), dalam Rupiah. 0 = gratis. null = custom. */
  monthly: number | null;
  highlight?: boolean;
  badge?: string;
  cta: string;
  features: string[];
}

export const PLANS: PlanTier[] = [
  {
    id: "gratis",
    name: "Gratis",
    tagline: "Gratis selamanya, langsung aktif saat daftar.",
    monthly: 0,
    cta: "Mulai Gratis",
    features: [
      "Langsung aktif, tanpa kartu kredit",
      "20 peserta ujian bersamaan",
      "1 ujian aktif, maks 24 jam • 1 ujian baru/minggu",
      "1 akun guru",
      "50 soal di bank soal",
      "6 jenis soal, internal & eksternal",
      "Anti-cheat & Safe Exam Browser",
      "Monitoring real-time + ruang tunggu",
    ],
  },
  {
    id: "basic",
    name: "Basic",
    tagline: "Untuk sekolah kecil–menengah.",
    monthly: 149000,
    cta: "Pilih Basic",
    features: [
      "150 peserta bersamaan",
      "Ujian tak terbatas",
      "1.000 soal di bank soal",
      "5 akun guru",
      "Import soal Word/PDF/CSV",
      "Randomisasi soal & opsi",
      "Roster peserta, KKM & remedial",
      "Ekspor Excel, PDF & Word",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Paling lengkap untuk pelaksanaan ujian serentak.",
    monthly: 399000,
    highlight: true,
    badge: "Paling Populer",
    cta: "Pilih Pro",
    features: [
      "500 peserta bersamaan",
      "Bank soal & akun guru tak terbatas",
      "Analisis butir soal",
      "27 alat bantu siswa (semua ekstensi)",
      "Berbagi & beri akses edit ujian antar guru",
      "Ruang tunggu + minigame anti-bosan",
      "Logo sekolah (white-label)",
      "Dukungan prioritas (WhatsApp)",
    ],
  },
  {
    id: "institusi",
    name: "Institusi",
    tagline: "Skala besar, dinas, atau yayasan.",
    monthly: null,
    cta: "Hubungi Kami",
    features: [
      "1.000+ peserta bersamaan",
      "White-label penuh + subdomain",
      "SSO / SAML",
      "Dukungan dedicated + SLA",
      "Retensi data custom",
      "Onboarding dibantu tim",
    ],
  },
  // Paket khusus guru mandiri (individu). Ditampilkan terpisah dari paket sekolah.
  {
    id: "guru",
    name: "Guru",
    tagline: "Paket khusus guru mandiri (individu). Tanpa perlu sekolah.",
    monthly: 49000,
    badge: "Untuk Guru",
    cta: "Daftar sebagai Guru Mandiri",
    features: [
      "50 peserta ujian bersamaan",
      "Ujian & bank soal tak terbatas",
      "Import soal Word/PDF/CSV",
      "Randomisasi soal & opsi",
      "Roster peserta, KKM & remedial",
      "Analisis butir soal",
      "Ekspor Excel, PDF & Word",
      "Ruang tunggu + minigame",
    ],
  },
];

/** ID paket guru mandiri (dipisah dari grid paket sekolah). */
export const GURU_PLAN_ID = "guru";

/** Paket Guru efektif: ambil dari config (bila super admin sudah edit), else default kode. */
export function resolveGuruPlan(plans: PlanTier[]): PlanTier {
  return plans.find((p) => p.id === GURU_PLAN_ID) ?? PLANS.find((p) => p.id === GURU_PLAN_ID)!;
}

/** Paket sekolah saja (tanpa paket guru) — untuk grid landing & /admin/langganan sekolah. */
export function schoolPlans(plans: PlanTier[]): PlanTier[] {
  return plans.filter((p) => p.id !== GURU_PLAN_ID);
}

/**
 * Pastikan paket Guru selalu ada di konfigurasi (config DB lama mungkin belum punya).
 * Dipakai server agar guru mandiri tetap bisa berlangganan & harga konsisten.
 */
export function ensureGuruPlan(cfg: PricingConfig): PricingConfig {
  if (cfg.plans.some((p) => p.id === GURU_PLAN_ID)) return cfg;
  const guru = PLANS.find((p) => p.id === GURU_PLAN_ID);
  return guru ? { ...cfg, plans: [...cfg.plans, guru] } : cfg;
}

export interface DurationOption {
  months: number;
  label: string;
  discount: number; // 0–1
  note?: string;
}

export const DURATIONS: DurationOption[] = [
  { months: 1, label: "1 Bulan", discount: 0 },
  // Diskon mulai berlaku dari pembelian 2 bulan (setingkat 3 bulan).
  { months: 2, label: "2 Bulan", discount: 0.05 },
  { months: 3, label: "3 Bulan", discount: 0.05 },
  { months: 6, label: "6 Bulan", discount: 0.12 },
  { months: 12, label: "12 Bulan", discount: 0.2, note: "Paling Hemat" },
];

/**
 * Batas atas durasi custom (pelanggan bebas pilih jumlah bulan, mis. 2, 4, 5).
 * Durasi preset yang lebih panjang dari ini (bila disetel super admin) tetap valid.
 */
export const MAX_CUSTOM_MONTHS = 12;

export function maxDurationMonths(durations: DurationOption[] = DURATIONS): number {
  return Math.max(MAX_CUSTOM_MONTHS, ...durations.map((d) => d.months));
}

/** Durasi sah = bilangan bulat 1..maxDurationMonths — tidak harus sama dengan preset. */
export function isValidDurationMonths(months: number, durations: DurationOption[] = DURATIONS): boolean {
  return Number.isInteger(months) && months >= 1 && months <= maxDurationMonths(durations);
}

/**
 * Diskon durasi berjenjang: ikut preset terpanjang yang <= jumlah bulan.
 * Preset 1/2/3/6/12 → 1 bln 0%, 2–5 bln 5%, 6–11 bln 12%, 12 bln 20%.
 */
export function durationDiscount(months: number, durations: DurationOption[] = DURATIONS): number {
  let best: DurationOption | undefined;
  for (const d of durations) {
    if (d.months <= months && (!best || d.months > best.months)) best = d;
  }
  return best?.discount ?? 0;
}

/**
 * Rentang bulan per tingkat diskon (untuk keterangan "2–5 bln −5%"), hanya yang
 * diskonnya > 0. Preset berurutan dengan diskon sama digabung jadi satu rentang.
 */
export function durationDiscountTiers(
  durations: DurationOption[] = DURATIONS
): { from: number; to: number; discount: number }[] {
  const max = maxDurationMonths(durations);
  const sorted = [...durations].sort((a, b) => a.months - b.months);
  const tiers = sorted
    .map((d, i) => ({ from: d.months, to: Math.min(max, (sorted[i + 1]?.months ?? max + 1) - 1), discount: d.discount }))
    .filter((t) => t.from <= t.to);
  const merged: { from: number; to: number; discount: number }[] = [];
  for (const t of tiers) {
    const last = merged[merged.length - 1];
    if (last && last.discount === t.discount && last.to + 1 === t.from) last.to = t.to;
    else merged.push({ ...t });
  }
  return merged.filter((t) => t.discount > 0);
}

export interface FaqItem {
  q: string;
  a: string;
  /** Tautan tambahan di bawah jawaban (mis. unduhan). */
  links?: { label: string; href: string }[];
}

export const FAQS: FaqItem[] = [
  {
    q: "Ada panduan cara memakainya?",
    a: "Ada. Tersedia video singkat untuk guru, siswa, dan admin sekolah, mulai dari membuat ujian pertama sampai mengunduh rekap nilai.",
    links: [{ label: "Buka Video Panduan", href: "/panduan" }],
  },
  {
    q: "Apakah data ujian & siswa kami aman?",
    a: "Ya. Setiap sekolah punya isolasi data total di level database (Row Level Security). Kunci jawaban, token, dan kode keluar tidak pernah dikirim ke perangkat siswa.",
  },
  {
    q: "Apakah wajib pakai Safe Exam Browser (SEB)?",
    a: "Untuk keamanan maksimal sangat disarankan. Tapi sistem tetap punya lapisan anti-cheat sendiri (kunci fullscreen, blokir pindah tab) walau tanpa SEB. SEB gratis — unduh installernya di bawah, lalu buka file config .seb dari menu Kode SEB.",
    links: [
      { label: "Download SEB untuk Windows", href: SEB_DOWNLOAD.windowsUrl },
      { label: "Situs resmi SEB (Windows/macOS)", href: SEB_DOWNLOAD.officialUrl },
    ],
  },
  {
    q: "Bisa ujian dengan Google Form / Wordwall?",
    a: "Bisa. Pilih tipe ujian Eksternal, tempel link-nya — soal tampil di dalam portal kami yang tetap terpantau dan terkunci.",
  },
  {
    q: "Bagaimana cara pembayarannya?",
    a: "Berlangganan prabayar mulai 1 bulan — pilih 1, 2, 3, 6, 12 bulan, atau tentukan jumlah bulan sendiri (hingga 12 bulan). Diskon berlaku mulai pembelian 2 bulan. Pembayaran manual lewat transfer bank, QRIS, atau e-wallet, lalu konfirmasi cepat via WhatsApp — paket diaktifkan setelah pembayaran kami verifikasi. Semakin panjang durasi, semakin hemat per bulan.",
  },
  {
    q: "Berapa siswa yang bisa ujian bersamaan?",
    a: "Tergantung paket — mulai 20 (Gratis) hingga 1.000+ (Institusi). Ada fitur Ruang Tunggu untuk meratakan beban login serentak.",
  },
  {
    q: "Apakah ada uji coba gratis?",
    a: "Ada. Begitu mendaftar, sekolah langsung mendapat paket Gratis selamanya (maksimal 20 peserta ujian bersamaan) untuk mencoba seluruh alur ujian. Upgrade ke Basic atau Pro kapan saja dari menu Langganan.",
  },
];

export const CONTACT = {
  email: "halo@ujiancbt.space",
  whatsapp: "62881036391654", // WA bisnis 0881-0363-91654 (fallback bila konfig pembayaran kosong)
};

/** Kontak pendampingan langsung untuk sekolah yang baru berlangganan (email sambutan). */
export const PENDAMPINGAN_CONTACT = {
  nama: "Kevin",
  whatsapp: "6287718003215", // 0877-1800-3215
  whatsappDisplay: "0877-1800-3215",
};

export function formatRupiah(n: number): string {
  return "Rp " + n.toLocaleString("id-ID");
}

/**
 * Hitung harga paket untuk sebuah durasi (rumus tunggal dipakai landing,
 * halaman langganan sekolah, dan snapshot server agar tidak pernah beda).
 * Pembulatan per-bulan ke ribuan terdekat (sama seperti PricingSection).
 * monthly null = paket custom (Institusi) → harga null.
 */
export function computePlanPrice(
  monthly: number | null,
  durationMonths: number,
  durations: DurationOption[] = DURATIONS
): { perMonth: number | null; total: number | null } {
  if (monthly == null) return { perMonth: null, total: null };
  if (monthly === 0) return { perMonth: 0, total: 0 };
  const discount = durationDiscount(durationMonths, durations);
  const perMonth = Math.round((monthly * (1 - discount)) / 1000) * 1000;
  return { perMonth, total: perMonth * Math.max(1, durationMonths) };
}

export interface InvoiceItem {
  quantity: number;
  rate: number;
  description: string;
}

/**
 * Rincian invoice langganan: satu baris harga PER BULAN × jumlah bulan, supaya
 * pelanggan melihat harga per bulannya lalu dikali durasi. Total selalu sama
 * dengan computePlanPrice().total. null = paket tanpa harga tetap (gratis/custom).
 */
export function buildSubscriptionInvoiceItems(
  planName: string,
  monthly: number | null,
  months: number,
  durations: DurationOption[] = DURATIONS
): { items: InvoiceItem[]; total: number } | null {
  const { perMonth, total } = computePlanPrice(monthly, months, durations);
  if (perMonth == null || total == null || perMonth <= 0 || monthly == null) return null;
  const discount = durationDiscount(months, durations);
  const note = discount > 0 ? ` - harga normal ${formatRupiah(monthly)}, diskon ${Math.round(discount * 100)}%` : "";
  return {
    items: [{ quantity: Math.max(1, months), rate: perMonth, description: `Langganan Paket ${planName} (per bulan)${note}` }],
    total,
  };
}

/** Konfigurasi harga & paket yang bisa diedit super admin (DB-backed, fallback ke kode). */
export interface PricingConfig {
  plans: PlanTier[];
  durations: DurationOption[];
}

export const DEFAULT_PRICING: PricingConfig = { plans: PLANS, durations: DURATIONS };
