"use client";

import { useMemo, useState } from "react";
import MathText from "@/components/ui/MathText";

interface Formula {
  subject: string;
  topic: string;
  name: string;
  latex: string;
  keywords?: string;
}

// Koleksi rumus lintas mapel. `latex` dirender dengan KaTeX.
const FORMULAS: Formula[] = [
  // ============ MATEMATIKA — Geometri ============
  { subject: "Matematika", topic: "Geometri", name: "Luas Lingkaran", latex: "A = \\pi r^2" },
  { subject: "Matematika", topic: "Geometri", name: "Keliling Lingkaran", latex: "K = 2\\pi r" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Persegi", latex: "L = s^2" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Persegi Panjang", latex: "L = p \\times l" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Segitiga", latex: "L = \\tfrac{1}{2} \\times a \\times t" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Trapesium", latex: "L = \\tfrac{(a+b)}{2} \\times t" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Jajargenjang", latex: "L = a \\times t" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Belah Ketupat / Layang-layang", latex: "L = \\tfrac{d_1 \\times d_2}{2}" },
  { subject: "Matematika", topic: "Geometri", name: "Teorema Pythagoras", latex: "c^2 = a^2 + b^2" },
  { subject: "Matematika", topic: "Geometri", name: "Volume Kubus", latex: "V = s^3" },
  { subject: "Matematika", topic: "Geometri", name: "Volume Balok", latex: "V = p \\times l \\times t" },
  { subject: "Matematika", topic: "Geometri", name: "Volume Tabung", latex: "V = \\pi r^2 t" },
  { subject: "Matematika", topic: "Geometri", name: "Volume Kerucut", latex: "V = \\tfrac{1}{3}\\pi r^2 t" },
  { subject: "Matematika", topic: "Geometri", name: "Volume Bola", latex: "V = \\tfrac{4}{3}\\pi r^3" },
  { subject: "Matematika", topic: "Geometri", name: "Volume Limas", latex: "V = \\tfrac{1}{3} \\cdot L_{alas} \\cdot t" },
  { subject: "Matematika", topic: "Geometri", name: "Volume Prisma", latex: "V = L_{alas} \\cdot t" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Permukaan Bola", latex: "L = 4\\pi r^2" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Permukaan Tabung", latex: "L = 2\\pi r (r + t)" },

  // ============ MATEMATIKA — Aljabar ============
  { subject: "Matematika", topic: "Aljabar", name: "Rumus Kuadrat (ABC)", latex: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}", keywords: "abc akar persamaan kuadrat" },
  { subject: "Matematika", topic: "Aljabar", name: "Diskriminan", latex: "D = b^2 - 4ac" },
  { subject: "Matematika", topic: "Aljabar", name: "Jumlah Akar", latex: "x_1 + x_2 = -\\tfrac{b}{a}" },
  { subject: "Matematika", topic: "Aljabar", name: "Hasil Kali Akar", latex: "x_1 \\cdot x_2 = \\tfrac{c}{a}" },
  { subject: "Matematika", topic: "Aljabar", name: "Kuadrat Jumlah", latex: "(a+b)^2 = a^2 + 2ab + b^2" },
  { subject: "Matematika", topic: "Aljabar", name: "Kuadrat Selisih", latex: "(a-b)^2 = a^2 - 2ab + b^2" },
  { subject: "Matematika", topic: "Aljabar", name: "Selisih Kuadrat", latex: "a^2 - b^2 = (a+b)(a-b)" },

  // ============ MATEMATIKA — Eksponen & Logaritma ============
  { subject: "Matematika", topic: "Eksponen & Log", name: "Perkalian Pangkat", latex: "a^m \\cdot a^n = a^{m+n}" },
  { subject: "Matematika", topic: "Eksponen & Log", name: "Pembagian Pangkat", latex: "\\frac{a^m}{a^n} = a^{m-n}" },
  { subject: "Matematika", topic: "Eksponen & Log", name: "Pangkat dari Pangkat", latex: "(a^m)^n = a^{m \\cdot n}" },
  { subject: "Matematika", topic: "Eksponen & Log", name: "Pangkat Negatif", latex: "a^{-n} = \\frac{1}{a^n}" },
  { subject: "Matematika", topic: "Eksponen & Log", name: "Logaritma Perkalian", latex: "{}^a\\log(xy) = {}^a\\log x + {}^a\\log y" },
  { subject: "Matematika", topic: "Eksponen & Log", name: "Logaritma Pembagian", latex: "{}^a\\log\\tfrac{x}{y} = {}^a\\log x - {}^a\\log y" },
  { subject: "Matematika", topic: "Eksponen & Log", name: "Logaritma Pangkat", latex: "{}^a\\log x^n = n \\cdot {}^a\\log x" },

  // ============ MATEMATIKA — Trigonometri ============
  { subject: "Matematika", topic: "Trigonometri", name: "Definisi sin cos tan", latex: "\\sin\\theta=\\tfrac{de}{mi},\\ \\cos\\theta=\\tfrac{sa}{mi},\\ \\tan\\theta=\\tfrac{de}{sa}", keywords: "depan samping miring sindemi" },
  { subject: "Matematika", topic: "Trigonometri", name: "Identitas Dasar", latex: "\\sin^2\\theta + \\cos^2\\theta = 1" },
  { subject: "Matematika", topic: "Trigonometri", name: "Aturan Sinus", latex: "\\frac{a}{\\sin A} = \\frac{b}{\\sin B} = \\frac{c}{\\sin C}" },
  { subject: "Matematika", topic: "Trigonometri", name: "Aturan Kosinus", latex: "c^2 = a^2 + b^2 - 2ab\\cos C" },
  { subject: "Matematika", topic: "Trigonometri", name: "Luas Segitiga (Trigonometri)", latex: "L = \\tfrac{1}{2}ab\\sin C" },

  // ============ MATEMATIKA — Barisan & Deret ============
  { subject: "Matematika", topic: "Barisan & Deret", name: "Suku ke-n Aritmetika", latex: "U_n = a + (n-1)b" },
  { subject: "Matematika", topic: "Barisan & Deret", name: "Jumlah n Suku Aritmetika", latex: "S_n = \\tfrac{n}{2}(a + U_n)" },
  { subject: "Matematika", topic: "Barisan & Deret", name: "Suku ke-n Geometri", latex: "U_n = a\\,r^{n-1}" },
  { subject: "Matematika", topic: "Barisan & Deret", name: "Jumlah n Suku Geometri", latex: "S_n = \\frac{a(r^n - 1)}{r - 1}" },
  { subject: "Matematika", topic: "Barisan & Deret", name: "Deret Geometri Tak Hingga", latex: "S_\\infty = \\frac{a}{1 - r}" },

  // ============ MATEMATIKA — Kalkulus ============
  { subject: "Matematika", topic: "Kalkulus", name: "Turunan Pangkat", latex: "\\frac{d}{dx}x^n = n\\,x^{n-1}" },
  { subject: "Matematika", topic: "Kalkulus", name: "Integral Pangkat", latex: "\\int x^n\\, dx = \\frac{x^{n+1}}{n+1} + C" },

  // ============ STATISTIKA ============
  { subject: "Statistika", topic: "Pemusatan", name: "Rata-rata (Mean)", latex: "\\bar{x} = \\frac{\\sum x_i}{n}" },
  { subject: "Statistika", topic: "Pemusatan", name: "Rata-rata Data Kelompok", latex: "\\bar{x} = \\frac{\\sum f_i x_i}{\\sum f_i}" },
  { subject: "Statistika", topic: "Penyebaran", name: "Jangkauan", latex: "J = x_{maks} - x_{min}" },
  { subject: "Statistika", topic: "Penyebaran", name: "Varians", latex: "s^2 = \\frac{\\sum (x_i - \\bar{x})^2}{n}" },
  { subject: "Statistika", topic: "Penyebaran", name: "Simpangan Baku", latex: "s = \\sqrt{\\frac{\\sum (x_i - \\bar{x})^2}{n}}", keywords: "standar deviasi" },

  // ============ FISIKA — Kinematika ============
  { subject: "Fisika", topic: "Kinematika", name: "Kecepatan", latex: "v = \\frac{s}{t}" },
  { subject: "Fisika", topic: "Kinematika", name: "Percepatan", latex: "a = \\frac{\\Delta v}{\\Delta t}" },
  { subject: "Fisika", topic: "Kinematika", name: "GLBB — Kecepatan", latex: "v_t = v_0 + a\\,t" },
  { subject: "Fisika", topic: "Kinematika", name: "GLBB — Jarak", latex: "s = v_0 t + \\tfrac{1}{2}a t^2" },
  { subject: "Fisika", topic: "Kinematika", name: "GLBB — Tanpa Waktu", latex: "v_t^2 = v_0^2 + 2as" },

  // ============ FISIKA — Dinamika & Energi ============
  { subject: "Fisika", topic: "Dinamika", name: "Hukum Newton II", latex: "\\sum F = m \\cdot a" },
  { subject: "Fisika", topic: "Dinamika", name: "Berat Benda", latex: "w = m \\cdot g" },
  { subject: "Fisika", topic: "Dinamika", name: "Gaya Gesek", latex: "f = \\mu N" },
  { subject: "Fisika", topic: "Usaha & Energi", name: "Usaha", latex: "W = F \\cdot s" },
  { subject: "Fisika", topic: "Usaha & Energi", name: "Energi Kinetik", latex: "E_k = \\tfrac{1}{2}mv^2" },
  { subject: "Fisika", topic: "Usaha & Energi", name: "Energi Potensial", latex: "E_p = m\\,g\\,h" },
  { subject: "Fisika", topic: "Usaha & Energi", name: "Daya", latex: "P = \\frac{W}{t}" },
  { subject: "Fisika", topic: "Momentum", name: "Momentum", latex: "p = m \\cdot v" },
  { subject: "Fisika", topic: "Momentum", name: "Impuls", latex: "I = F \\cdot \\Delta t" },

  // ============ FISIKA — Fluida, Gelombang ============
  { subject: "Fisika", topic: "Fluida", name: "Tekanan", latex: "P = \\frac{F}{A}" },
  { subject: "Fisika", topic: "Fluida", name: "Tekanan Hidrostatis", latex: "P_h = \\rho\\,g\\,h" },
  { subject: "Fisika", topic: "Fluida", name: "Hukum Archimedes", latex: "F_a = \\rho_f \\cdot V \\cdot g" },
  { subject: "Fisika", topic: "Gelombang", name: "Cepat Rambat Gelombang", latex: "v = \\lambda f" },
  { subject: "Fisika", topic: "Gelombang", name: "Periode & Frekuensi", latex: "T = \\frac{1}{f}" },

  // ============ FISIKA — Listrik & Optik ============
  { subject: "Fisika", topic: "Listrik", name: "Hukum Ohm", latex: "V = I \\cdot R" },
  { subject: "Fisika", topic: "Listrik", name: "Daya Listrik", latex: "P = V \\cdot I" },
  { subject: "Fisika", topic: "Listrik", name: "Energi Listrik", latex: "W = V\\,I\\,t" },
  { subject: "Fisika", topic: "Listrik", name: "Hambatan Seri", latex: "R_s = R_1 + R_2 + R_3" },
  { subject: "Fisika", topic: "Listrik", name: "Hambatan Paralel", latex: "\\frac{1}{R_p} = \\frac{1}{R_1} + \\frac{1}{R_2}" },
  { subject: "Fisika", topic: "Listrik", name: "Hukum Coulomb", latex: "F = k\\frac{q_1 q_2}{r^2}" },
  { subject: "Fisika", topic: "Optik", name: "Persamaan Lensa/Cermin", latex: "\\frac{1}{f} = \\frac{1}{s} + \\frac{1}{s'}" },
  { subject: "Fisika", topic: "Optik", name: "Perbesaran Bayangan", latex: "M = \\left|\\frac{s'}{s}\\right| = \\frac{h'}{h}" },

  // ============ FISIKA — Kalor ============
  { subject: "Fisika", topic: "Kalor", name: "Kalor", latex: "Q = m\\,c\\,\\Delta T" },
  { subject: "Fisika", topic: "Kalor", name: "Kalor Laten", latex: "Q = m\\,L" },
  { subject: "Fisika", topic: "Kalor", name: "Pemuaian Panjang", latex: "\\Delta L = L_0\\,\\alpha\\,\\Delta T" },

  // ============ KIMIA ============
  { subject: "Kimia", topic: "Mol", name: "Mol dari Massa", latex: "n = \\frac{m}{Mr}" },
  { subject: "Kimia", topic: "Mol", name: "Mol Gas (STP)", latex: "n = \\frac{V}{22{,}4}" },
  { subject: "Kimia", topic: "Mol", name: "Jumlah Partikel", latex: "N = n \\times N_A" },
  { subject: "Kimia", topic: "Konsentrasi", name: "Molaritas", latex: "M = \\frac{n}{V}" },
  { subject: "Kimia", topic: "Konsentrasi", name: "Pengenceran", latex: "M_1 V_1 = M_2 V_2" },
  { subject: "Kimia", topic: "Gas", name: "Hukum Gas Ideal", latex: "PV = nRT" },
  { subject: "Kimia", topic: "Gas", name: "Hukum Boyle", latex: "P_1 V_1 = P_2 V_2" },
  { subject: "Kimia", topic: "Asam Basa", name: "pH", latex: "pH = -\\log[H^+]" },
  { subject: "Kimia", topic: "Asam Basa", name: "pOH", latex: "pOH = -\\log[OH^-]" },
  { subject: "Kimia", topic: "Asam Basa", name: "Hubungan pH & pOH", latex: "pH + pOH = 14" },
  { subject: "Kimia", topic: "Asam Basa", name: "[H⁺] Asam Lemah", latex: "[H^+] = \\sqrt{K_a \\cdot M}" },

  // ============ EKONOMI ============
  { subject: "Ekonomi", topic: "Keuangan", name: "Bunga Tunggal", latex: "B = M \\cdot i \\cdot t", keywords: "bunga modal" },
  { subject: "Ekonomi", topic: "Keuangan", name: "Bunga Majemuk", latex: "M_n = M_0 (1 + i)^n" },
  { subject: "Ekonomi", topic: "Mikro", name: "Elastisitas Permintaan", latex: "E_d = \\frac{\\%\\Delta Q}{\\%\\Delta P}" },
  { subject: "Ekonomi", topic: "Makro", name: "Pendapatan Nasional (Pengeluaran)", latex: "Y = C + I + G + (X - M)" },
];

const SUBJECTS = ["Semua", "Matematika", "Statistika", "Fisika", "Kimia", "Ekonomi"];

export default function FormulaSheetExtension() {
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("Semua");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FORMULAS.filter((f) => {
      if (subject !== "Semua" && f.subject !== subject) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.topic.toLowerCase().includes(q) ||
        f.subject.toLowerCase().includes(q) ||
        (f.keywords ?? "").toLowerCase().includes(q)
      );
    });
  }, [search, subject]);

  return (
    <div className="flex h-full w-full min-h-0 flex-col">
      <input
        type="text"
        placeholder="Cari rumus (mis. luas, ohm, mol, ABC)..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="mb-2 w-full shrink-0 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="mb-2 flex shrink-0 gap-1 overflow-x-auto pb-1">
        {SUBJECTS.map((s) => (
          <button
            key={s}
            onClick={() => setSubject(s)}
            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
              subject === s
                ? "bg-[var(--color-primary)] text-white"
                : "bg-[var(--color-surface-light)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {s}
          </button>
        ))}
      </div>
      <p className="mb-1 shrink-0 text-center text-[10px] text-[var(--color-text-muted)]">
        {filtered.length} dari {FORMULAS.length} rumus
      </p>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {filtered.map((f, i) => (
          <div key={i} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2.5">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--color-text)]">{f.name}</p>
              <span className="shrink-0 rounded-full bg-[var(--color-surface)] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
                {f.subject} · {f.topic}
              </span>
            </div>
            <div className="overflow-x-auto py-1 text-[var(--color-text)]">
              <MathText as="div" text={`$$${f.latex}$$`} />
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">Rumus tidak ditemukan.</p>
        )}
      </div>
    </div>
  );
}
