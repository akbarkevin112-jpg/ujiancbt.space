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

  // ============ MATEMATIKA — tambahan ============
  { subject: "Matematika", topic: "Geometri", name: "Luas Juring", latex: "L = \\frac{\\alpha}{360^\\circ}\\,\\pi r^2" },
  { subject: "Matematika", topic: "Geometri", name: "Panjang Busur", latex: "S = \\frac{\\alpha}{360^\\circ}\\,2\\pi r" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Permukaan Kubus", latex: "L = 6 s^2" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Permukaan Balok", latex: "L = 2(pl + pt + lt)" },
  { subject: "Matematika", topic: "Geometri", name: "Luas Permukaan Kerucut", latex: "L = \\pi r (r + s)" },
  { subject: "Matematika", topic: "Geometri", name: "Jumlah Sudut Segi-n", latex: "\\text{Jumlah} = (n-2)\\times 180^\\circ" },
  { subject: "Matematika", topic: "Fungsi", name: "Nilai Mutlak", latex: "|x| = \\begin{cases} x & x \\ge 0 \\\\ -x & x < 0 \\end{cases}" },
  { subject: "Matematika", topic: "Fungsi", name: "Komposisi Fungsi", latex: "(f \\circ g)(x) = f(g(x))" },
  { subject: "Matematika", topic: "Fungsi", name: "Invers Fungsi Linear", latex: "f^{-1}(x) = \\frac{x - b}{a}" },
  { subject: "Matematika", topic: "Trigonometri", name: "Sudut Rangkap (sin)", latex: "\\sin 2\\alpha = 2\\sin\\alpha\\cos\\alpha" },
  { subject: "Matematika", topic: "Trigonometri", name: "Sudut Rangkap (cos)", latex: "\\cos 2\\alpha = \\cos^2\\alpha - \\sin^2\\alpha" },
  { subject: "Matematika", topic: "Trigonometri", name: "Jumlah Dua Sudut (sin)", latex: "\\sin(\\alpha\\pm\\beta) = \\sin\\alpha\\cos\\beta \\pm \\cos\\alpha\\sin\\beta" },
  { subject: "Matematika", topic: "Trigonometri", name: "Jumlah Dua Sudut (cos)", latex: "\\cos(\\alpha\\pm\\beta) = \\cos\\alpha\\cos\\beta \\mp \\sin\\alpha\\sin\\beta" },
  { subject: "Matematika", topic: "Trigonometri", name: "Identitas Sekan", latex: "1 + \\tan^2\\theta = \\sec^2\\theta" },
  { subject: "Matematika", topic: "Matriks", name: "Determinan 2×2", latex: "\\det A = ad - bc" },
  { subject: "Matematika", topic: "Matriks", name: "Invers Matriks 2×2", latex: "A^{-1} = \\frac{1}{ad-bc}\\begin{pmatrix} d & -b \\\\ -c & a \\end{pmatrix}" },
  { subject: "Matematika", topic: "Vektor", name: "Panjang Vektor", latex: "|\\vec{a}| = \\sqrt{x^2 + y^2 + z^2}" },
  { subject: "Matematika", topic: "Vektor", name: "Perkalian Titik (Dot)", latex: "\\vec{a}\\cdot\\vec{b} = |\\vec{a}|\\,|\\vec{b}|\\cos\\theta" },
  { subject: "Matematika", topic: "Peluang", name: "Permutasi", latex: "P(n,r) = \\frac{n!}{(n-r)!}" },
  { subject: "Matematika", topic: "Peluang", name: "Kombinasi", latex: "C(n,r) = \\frac{n!}{r!\\,(n-r)!}" },
  { subject: "Matematika", topic: "Peluang", name: "Peluang Kejadian", latex: "P(A) = \\frac{n(A)}{n(S)}" },
  { subject: "Matematika", topic: "Peluang", name: "Peluang Komplemen", latex: "P(A') = 1 - P(A)" },
  { subject: "Matematika", topic: "Peluang", name: "Frekuensi Harapan", latex: "F_h = P(A)\\times N" },
  { subject: "Matematika", topic: "Kalkulus", name: "Aturan Rantai", latex: "\\frac{dy}{dx} = \\frac{dy}{du}\\cdot\\frac{du}{dx}" },
  { subject: "Matematika", topic: "Kalkulus", name: "Turunan Perkalian", latex: "(uv)' = u'v + uv'" },
  { subject: "Matematika", topic: "Kalkulus", name: "Turunan Pembagian", latex: "\\left(\\frac{u}{v}\\right)' = \\frac{u'v - uv'}{v^2}" },
  { subject: "Matematika", topic: "Kalkulus", name: "Integral Tentu", latex: "\\int_a^b f(x)\\,dx = F(b) - F(a)" },
  { subject: "Matematika", topic: "Eksponen & Log", name: "Mengubah Basis Log", latex: "{}^a\\log b = \\frac{\\log b}{\\log a}" },

  // ============ STATISTIKA — tambahan ============
  { subject: "Statistika", topic: "Pemusatan", name: "Median Data Kelompok", latex: "Me = Tb + \\left(\\frac{\\tfrac{n}{2} - fk}{f}\\right)p" },
  { subject: "Statistika", topic: "Pemusatan", name: "Modus Data Kelompok", latex: "Mo = Tb + \\left(\\frac{d_1}{d_1 + d_2}\\right)p" },
  { subject: "Statistika", topic: "Letak", name: "Kuartil Data Kelompok", latex: "Q_i = Tb + \\left(\\frac{\\tfrac{i\\,n}{4} - fk}{f}\\right)p" },
  { subject: "Statistika", topic: "Penyebaran", name: "Simpangan Rata-rata", latex: "SR = \\frac{\\sum |x_i - \\bar{x}|}{n}" },

  // ============ FISIKA — tambahan ============
  { subject: "Fisika", topic: "Kinematika", name: "Gerak Lurus Beraturan (GLB)", latex: "s = v \\cdot t" },
  { subject: "Fisika", topic: "Gerak Melingkar", name: "Kecepatan Sudut", latex: "\\omega = \\frac{2\\pi}{T} = 2\\pi f" },
  { subject: "Fisika", topic: "Gerak Melingkar", name: "Kecepatan Linear", latex: "v = \\omega r" },
  { subject: "Fisika", topic: "Gerak Melingkar", name: "Percepatan Sentripetal", latex: "a_s = \\frac{v^2}{r} = \\omega^2 r" },
  { subject: "Fisika", topic: "Gravitasi", name: "Gaya Gravitasi Newton", latex: "F = G\\frac{m_1 m_2}{r^2}" },
  { subject: "Fisika", topic: "Elastisitas", name: "Hukum Hooke", latex: "F = k\\,\\Delta x" },
  { subject: "Fisika", topic: "Elastisitas", name: "Energi Potensial Pegas", latex: "E_p = \\tfrac{1}{2}k x^2" },
  { subject: "Fisika", topic: "Getaran", name: "Periode Pegas", latex: "T = 2\\pi\\sqrt{\\frac{m}{k}}" },
  { subject: "Fisika", topic: "Getaran", name: "Periode Bandul", latex: "T = 2\\pi\\sqrt{\\frac{l}{g}}" },
  { subject: "Fisika", topic: "Dinamika Rotasi", name: "Momen Gaya (Torsi)", latex: "\\tau = F \\cdot d = F r \\sin\\theta" },
  { subject: "Fisika", topic: "Momentum", name: "Kekekalan Momentum", latex: "m_1 v_1 + m_2 v_2 = m_1 v_1' + m_2 v_2'" },
  { subject: "Fisika", topic: "Momentum", name: "Koefisien Restitusi", latex: "e = -\\frac{v_1' - v_2'}{v_1 - v_2}" },
  { subject: "Fisika", topic: "Fluida", name: "Persamaan Kontinuitas", latex: "A_1 v_1 = A_2 v_2" },
  { subject: "Fisika", topic: "Fluida", name: "Asas Bernoulli", latex: "P + \\tfrac{1}{2}\\rho v^2 + \\rho g h = \\text{konstan}" },
  { subject: "Fisika", topic: "Termodinamika", name: "Usaha Gas (Tekanan Tetap)", latex: "W = P\\,\\Delta V" },
  { subject: "Fisika", topic: "Termodinamika", name: "Hukum I Termodinamika", latex: "Q = \\Delta U + W" },
  { subject: "Fisika", topic: "Termodinamika", name: "Efisiensi Mesin Carnot", latex: "\\eta = 1 - \\frac{T_r}{T_t}" },
  { subject: "Fisika", topic: "Kalor", name: "Asas Black", latex: "Q_{lepas} = Q_{terima}" },
  { subject: "Fisika", topic: "Listrik", name: "Kapasitas Kapasitor", latex: "C = \\frac{Q}{V}" },
  { subject: "Fisika", topic: "Listrik", name: "Energi Kapasitor", latex: "W = \\tfrac{1}{2}C V^2" },
  { subject: "Fisika", topic: "Listrik", name: "Kuat Medan Listrik", latex: "E = k\\frac{Q}{r^2}" },
  { subject: "Fisika", topic: "Listrik", name: "Potensial Listrik", latex: "V = k\\frac{Q}{r}" },
  { subject: "Fisika", topic: "Listrik", name: "Tegangan Jepit (GGL)", latex: "V = \\varepsilon - I r" },
  { subject: "Fisika", topic: "Magnet", name: "Gaya Lorentz", latex: "F = B I L \\sin\\theta" },
  { subject: "Fisika", topic: "Magnet", name: "GGL Induksi", latex: "\\varepsilon = -N\\frac{d\\Phi}{dt}" },
  { subject: "Fisika", topic: "Magnet", name: "Transformator", latex: "\\frac{V_p}{V_s} = \\frac{N_p}{N_s}" },
  { subject: "Fisika", topic: "Optik", name: "Hukum Snellius", latex: "n_1 \\sin\\theta_1 = n_2 \\sin\\theta_2" },
  { subject: "Fisika", topic: "Optik", name: "Indeks Bias", latex: "n = \\frac{c}{v}" },
  { subject: "Fisika", topic: "Modern", name: "Energi Foton", latex: "E = h f" },
  { subject: "Fisika", topic: "Modern", name: "Kesetaraan Massa-Energi", latex: "E = m c^2" },
  { subject: "Fisika", topic: "Bunyi", name: "Taraf Intensitas Bunyi", latex: "TI = 10\\log\\frac{I}{I_0}" },

  // ============ KIMIA — tambahan ============
  { subject: "Kimia", topic: "Konsentrasi", name: "Persen Massa", latex: "\\%\\,massa = \\frac{massa_{zat}}{massa_{total}}\\times 100\\%" },
  { subject: "Kimia", topic: "Konsentrasi", name: "Molalitas", latex: "m = \\frac{n}{P_{pelarut}\\,(kg)}" },
  { subject: "Kimia", topic: "Konsentrasi", name: "Fraksi Mol", latex: "X_A = \\frac{n_A}{n_{total}}" },
  { subject: "Kimia", topic: "Kesetimbangan", name: "Tetapan Kesetimbangan", latex: "K_c = \\frac{[C]^c [D]^d}{[A]^a [B]^b}" },
  { subject: "Kimia", topic: "Asam Basa", name: "Tetapan Air (Kw)", latex: "K_w = [H^+][OH^-] = 10^{-14}" },
  { subject: "Kimia", topic: "Kelarutan", name: "Hasil Kali Kelarutan (Ksp)", latex: "K_{sp} = [A^+]^m [B^-]^n" },
  { subject: "Kimia", topic: "Termokimia", name: "Hukum Hess", latex: "\\Delta H = \\sum \\Delta H_{produk} - \\sum \\Delta H_{reaktan}" },
  { subject: "Kimia", topic: "Laju Reaksi", name: "Persamaan Laju", latex: "v = k[A]^m [B]^n" },
  { subject: "Kimia", topic: "Elektrokimia", name: "Hukum Faraday I", latex: "m = \\frac{e \\cdot i \\cdot t}{96500}" },
  { subject: "Kimia", topic: "Elektrokimia", name: "Potensial Sel", latex: "E^\\circ_{sel} = E^\\circ_{katoda} - E^\\circ_{anoda}" },
  { subject: "Kimia", topic: "Sifat Koligatif", name: "Penurunan Titik Beku", latex: "\\Delta T_f = K_f \\cdot m" },
  { subject: "Kimia", topic: "Sifat Koligatif", name: "Kenaikan Titik Didih", latex: "\\Delta T_b = K_b \\cdot m" },
  { subject: "Kimia", topic: "Sifat Koligatif", name: "Tekanan Osmotik", latex: "\\pi = M R T" },

  // ============ EKONOMI — tambahan ============
  { subject: "Ekonomi", topic: "Mikro", name: "Fungsi Permintaan", latex: "Q_d = a - bP" },
  { subject: "Ekonomi", topic: "Mikro", name: "Fungsi Penawaran", latex: "Q_s = a + bP" },
  { subject: "Ekonomi", topic: "Mikro", name: "Keseimbangan Pasar", latex: "Q_d = Q_s" },
  { subject: "Ekonomi", topic: "Biaya", name: "Biaya Total", latex: "TC = FC + VC" },
  { subject: "Ekonomi", topic: "Biaya", name: "Biaya Marginal", latex: "MC = \\frac{\\Delta TC}{\\Delta Q}" },
  { subject: "Ekonomi", topic: "Penerimaan", name: "Penerimaan Total", latex: "TR = P \\times Q" },
  { subject: "Ekonomi", topic: "Laba", name: "Laba", latex: "\\pi = TR - TC" },
  { subject: "Ekonomi", topic: "Makro", name: "Pendapatan per Kapita", latex: "PPK = \\frac{GNP}{\\text{jumlah penduduk}}" },
  { subject: "Ekonomi", topic: "Makro", name: "Laju Inflasi", latex: "\\text{Inflasi} = \\frac{IHK_t - IHK_{t-1}}{IHK_{t-1}}\\times 100\\%" },
  { subject: "Ekonomi", topic: "Akuntansi", name: "Persamaan Dasar Akuntansi", latex: "\\text{Harta} = \\text{Utang} + \\text{Modal}" },
  { subject: "Ekonomi", topic: "Akuntansi", name: "Harga Pokok Penjualan", latex: "HPP = Pers_{awal} + Pembelian - Pers_{akhir}" },

  // ============ GEOGRAFI ============
  { subject: "Geografi", topic: "Peta", name: "Skala Peta", latex: "\\text{Skala} = \\frac{\\text{Jarak Peta}}{\\text{Jarak Sebenarnya}}" },
  { subject: "Geografi", topic: "Peta", name: "Kontur Interval", latex: "Ci = \\frac{1}{2000}\\times \\text{penyebut skala}" },
  { subject: "Geografi", topic: "Peta", name: "Kemiringan Lereng", latex: "\\text{Lereng} = \\frac{\\Delta h}{\\text{jarak horizontal}}\\times 100\\%" },

  // ============ FISIKA — tambahan (2) ============
  { subject: "Fisika", topic: "Gerak Melingkar", name: "Gaya Sentripetal", latex: "F_s = \\frac{mv^2}{r}" },
  { subject: "Fisika", topic: "Gerak Melingkar", name: "Frekuensi Putaran", latex: "f = \\frac{n}{t}", keywords: "putaran" },
  { subject: "Fisika", topic: "Kinematika", name: "Gerak Parabola", latex: "x = v_0\\cos\\alpha\\,t,\\quad y = v_0\\sin\\alpha\\,t - \\tfrac{1}{2}g t^2" },
  { subject: "Fisika", topic: "Usaha & Energi", name: "Usaha (Gaya Bersudut)", latex: "W = F\\cos\\theta \\cdot s" },
  { subject: "Fisika", topic: "Dinamika", name: "Gaya pada Bidang Miring", latex: "w_{\\parallel} = mg\\sin\\theta" },
  { subject: "Fisika", topic: "Gravitasi", name: "Percepatan Gravitasi", latex: "g = \\frac{GM}{r^2}" },
  { subject: "Fisika", topic: "Gravitasi", name: "Hukum III Kepler", latex: "\\frac{T^2}{R^3} = \\text{konstan}" },
  { subject: "Fisika", topic: "Dinamika Rotasi", name: "Energi Kinetik Rotasi", latex: "E_k = \\tfrac{1}{2}I\\omega^2" },
  { subject: "Fisika", topic: "Dinamika Rotasi", name: "Momentum Sudut", latex: "L = I\\omega" },
  { subject: "Fisika", topic: "Dinamika Rotasi", name: "Hukum II Newton Rotasi", latex: "\\tau = I\\alpha" },
  { subject: "Fisika", topic: "Kalor", name: "Pemuaian Luas", latex: "\\Delta A = A_0\\,\\beta\\,\\Delta T" },
  { subject: "Fisika", topic: "Kalor", name: "Pemuaian Volume", latex: "\\Delta V = V_0\\,\\gamma\\,\\Delta T" },
  { subject: "Fisika", topic: "Kalor", name: "Perpindahan Kalor Konduksi", latex: "H = \\frac{k A\\,\\Delta T}{L}" },
  { subject: "Fisika", topic: "Termodinamika", name: "Hukum Gabungan Gas", latex: "\\frac{P_1 V_1}{T_1} = \\frac{P_2 V_2}{T_2}" },
  { subject: "Fisika", topic: "Termodinamika", name: "Energi Dalam Gas Ideal", latex: "U = \\tfrac{3}{2}nRT" },
  { subject: "Fisika", topic: "Listrik", name: "Hambatan Kawat", latex: "R = \\rho\\frac{L}{A}" },
  { subject: "Fisika", topic: "Listrik", name: "Daya (Bentuk Lain)", latex: "P = I^2 R = \\frac{V^2}{R}" },
  { subject: "Fisika", topic: "Listrik", name: "Hukum I Kirchhoff", latex: "\\sum I_{masuk} = \\sum I_{keluar}" },
  { subject: "Fisika", topic: "Listrik", name: "Arus Rangkaian Tertutup", latex: "I = \\frac{\\varepsilon}{R + r}" },
  { subject: "Fisika", topic: "Listrik", name: "Kapasitor Paralel", latex: "C_p = C_1 + C_2 + C_3" },
  { subject: "Fisika", topic: "Listrik", name: "Kapasitor Seri", latex: "\\frac{1}{C_s} = \\frac{1}{C_1} + \\frac{1}{C_2}" },
  { subject: "Fisika", topic: "Listrik AC", name: "Reaktansi Induktif", latex: "X_L = \\omega L" },
  { subject: "Fisika", topic: "Listrik AC", name: "Reaktansi Kapasitif", latex: "X_C = \\frac{1}{\\omega C}" },
  { subject: "Fisika", topic: "Listrik AC", name: "Impedansi", latex: "Z = \\sqrt{R^2 + (X_L - X_C)^2}" },
  { subject: "Fisika", topic: "Listrik AC", name: "Frekuensi Resonansi", latex: "f_0 = \\frac{1}{2\\pi\\sqrt{LC}}" },
  { subject: "Fisika", topic: "Gelombang", name: "Bilangan Gelombang", latex: "k = \\frac{2\\pi}{\\lambda}" },
  { subject: "Fisika", topic: "Gelombang", name: "Persamaan Gelombang", latex: "y = A\\sin(\\omega t - kx)" },
  { subject: "Fisika", topic: "Bunyi", name: "Efek Doppler", latex: "f' = \\frac{v \\pm v_p}{v \\mp v_s}\\,f" },
  { subject: "Fisika", topic: "Bunyi", name: "Intensitas Bunyi", latex: "I = \\frac{P}{A}" },
  { subject: "Fisika", topic: "Optik", name: "Kekuatan Lensa (Dioptri)", latex: "P = \\frac{1}{f}" },
  { subject: "Fisika", topic: "Optik", name: "Interferensi Celah Ganda", latex: "d\\sin\\theta = m\\lambda" },
  { subject: "Fisika", topic: "Modern", name: "Efek Fotolistrik", latex: "E_{k,maks} = hf - W_0" },
  { subject: "Fisika", topic: "Modern", name: "Hukum Stefan-Boltzmann", latex: "P = e\\sigma A T^4" },

  // ============ KIMIA — tambahan (2) ============
  { subject: "Kimia", topic: "Konsentrasi", name: "Kadar (ppm)", latex: "ppm = \\frac{massa_{zat}}{massa_{larutan}}\\times 10^6" },
  { subject: "Kimia", topic: "Konsentrasi", name: "Normalitas", latex: "N = M \\times \\text{valensi}" },
  { subject: "Kimia", topic: "Konsentrasi", name: "Molaritas dari Massa Jenis", latex: "M = \\frac{10 \\cdot \\rho \\cdot \\%}{Mr}" },
  { subject: "Kimia", topic: "Stoikiometri", name: "Rumus Molekul", latex: "Mr_{molekul} = n \\times Mr_{empiris}" },
  { subject: "Kimia", topic: "Stoikiometri", name: "Persen Hasil (Yield)", latex: "\\%\\,hasil = \\frac{\\text{hasil nyata}}{\\text{hasil teoritis}}\\times 100\\%" },
  { subject: "Kimia", topic: "Struktur Atom", name: "Elektron Maksimum Kulit", latex: "\\text{maks} = 2n^2" },
  { subject: "Kimia", topic: "Asam Basa", name: "pH Asam Kuat", latex: "pH = -\\log(a \\cdot M)", keywords: "valensi" },
  { subject: "Kimia", topic: "Asam Basa", name: "pOH Basa Kuat", latex: "pOH = -\\log(b \\cdot M)" },
  { subject: "Kimia", topic: "Asam Basa", name: "[OH⁻] Basa Lemah", latex: "[OH^-] = \\sqrt{K_b \\cdot M}" },
  { subject: "Kimia", topic: "Asam Basa", name: "Derajat Ionisasi", latex: "\\alpha = \\sqrt{\\frac{K_a}{M}}" },
  { subject: "Kimia", topic: "Larutan Penyangga", name: "pH Penyangga Asam", latex: "pH = pK_a - \\log\\frac{[asam]}{[garam]}", keywords: "buffer henderson" },
  { subject: "Kimia", topic: "Larutan Penyangga", name: "pOH Penyangga Basa", latex: "pOH = pK_b - \\log\\frac{[basa]}{[garam]}", keywords: "buffer" },
  { subject: "Kimia", topic: "Kesetimbangan", name: "Hubungan Kp dan Kc", latex: "K_p = K_c (RT)^{\\Delta n}" },
  { subject: "Kimia", topic: "Gas", name: "Tekanan Parsial (Dalton)", latex: "P_{total} = \\sum P_i" },
  { subject: "Kimia", topic: "Termokimia", name: "Energi Ikatan", latex: "\\Delta H = \\sum E_{putus} - \\sum E_{bentuk}" },
  { subject: "Kimia", topic: "Laju Reaksi", name: "Laju Rata-rata", latex: "v = \\frac{\\Delta [X]}{\\Delta t}" },
  { subject: "Kimia", topic: "Laju Reaksi", name: "Persamaan Arrhenius", latex: "k = A\\,e^{-E_a / RT}" },
  { subject: "Kimia", topic: "Laju Reaksi", name: "Pengaruh Suhu (Kelipatan)", latex: "v_2 = v_1 \\cdot n^{\\frac{\\Delta T}{10}}" },
  { subject: "Kimia", topic: "Sifat Koligatif", name: "Penurunan Tekanan Uap", latex: "\\Delta P = X_{terlarut}\\cdot P^\\circ" },
  { subject: "Kimia", topic: "Sifat Koligatif", name: "Faktor Van't Hoff (Elektrolit)", latex: "\\Delta T_f = K_f \\cdot m \\cdot i" },
  { subject: "Kimia", topic: "Elektrokimia", name: "Hukum Faraday II", latex: "\\frac{m_1}{m_2} = \\frac{e_1}{e_2}" },

  // ============ FISIKA — tambahan (3) ============
  { subject: "Fisika", topic: "Fluida", name: "Tekanan Mutlak", latex: "P = P_0 + \\rho g h" },
  { subject: "Fisika", topic: "Fluida", name: "Hukum Pascal", latex: "\\frac{F_1}{A_1} = \\frac{F_2}{A_2}" },
  { subject: "Fisika", topic: "Elastisitas", name: "Tegangan (Stress)", latex: "\\sigma = \\frac{F}{A}" },
  { subject: "Fisika", topic: "Elastisitas", name: "Modulus Young", latex: "E = \\frac{F/A}{\\Delta L / L_0}" },
  { subject: "Fisika", topic: "Getaran", name: "GHS — Simpangan", latex: "y = A\\sin\\omega t", keywords: "gerak harmonik" },
  { subject: "Fisika", topic: "Getaran", name: "GHS — Kecepatan", latex: "v = A\\omega\\cos\\omega t" },
  { subject: "Fisika", topic: "Getaran", name: "GHS — Percepatan", latex: "a = -\\omega^2 y" },
  { subject: "Fisika", topic: "Listrik", name: "Kuat Arus Listrik", latex: "I = \\frac{Q}{t}" },
  { subject: "Fisika", topic: "Listrik", name: "Muatan Terkuantisasi", latex: "Q = n e" },
  { subject: "Fisika", topic: "Listrik", name: "Energi Potensial Listrik", latex: "E_p = k\\frac{q_1 q_2}{r}" },
  { subject: "Fisika", topic: "Magnet", name: "Fluks Magnetik", latex: "\\Phi = B A \\cos\\theta" },
  { subject: "Fisika", topic: "Magnet", name: "Induksi Magnet Solenoida", latex: "B = \\mu_0 n I" },
  { subject: "Fisika", topic: "Listrik AC", name: "GGL Induktor", latex: "\\varepsilon = -L\\frac{dI}{dt}" },
  { subject: "Fisika", topic: "Listrik AC", name: "Daya Arus AC", latex: "P = V I \\cos\\varphi" },
  { subject: "Fisika", topic: "Gelombang", name: "Hukum Melde (Dawai)", latex: "v = \\sqrt{\\frac{F}{\\mu}}" },
  { subject: "Fisika", topic: "Bunyi", name: "Frekuensi Dawai / Pipa Organa Terbuka", latex: "f_n = \\frac{n v}{2L}" },
  { subject: "Fisika", topic: "Optik", name: "Perbesaran Lup (Akomodasi Maks)", latex: "M = \\frac{25}{f} + 1" },
  { subject: "Fisika", topic: "Modern", name: "Panjang Gelombang de Broglie", latex: "\\lambda = \\frac{h}{m v}" },
  { subject: "Fisika", topic: "Modern", name: "Hukum Pergeseran Wien", latex: "\\lambda_{maks}\\,T = 2{,}9\\times 10^{-3}" },
  { subject: "Fisika", topic: "Modern", name: "Peluruhan Radioaktif", latex: "N = N_0\\left(\\tfrac{1}{2}\\right)^{t / t_{1/2}}" },

  // ============ KIMIA — tambahan (3) ============
  { subject: "Kimia", topic: "Struktur Atom", name: "Massa Atom Relatif (Isotop)", latex: "Ar = \\frac{\\sum (\\%_i \\cdot massa_i)}{100}" },
  { subject: "Kimia", topic: "Hukum Dasar", name: "Hukum Gay-Lussac (Volume Gas)", latex: "\\frac{V_1}{V_2} = \\frac{koef_1}{koef_2}" },
  { subject: "Kimia", topic: "Hukum Dasar", name: "Hukum Avogadro", latex: "\\frac{V_1}{n_1} = \\frac{V_2}{n_2}" },
  { subject: "Kimia", topic: "Kesetimbangan", name: "Derajat Disosiasi", latex: "\\alpha = \\frac{\\text{mol terurai}}{\\text{mol mula-mula}}" },
  { subject: "Kimia", topic: "Kesetimbangan", name: "Tetapan Kesetimbangan Kp", latex: "K_p = \\frac{(P_{produk})^{koef}}{(P_{reaktan})^{koef}}" },
  { subject: "Kimia", topic: "Hidrolisis", name: "Tetapan Hidrolisis", latex: "K_h = \\frac{K_w}{K_a}" },
  { subject: "Kimia", topic: "Hidrolisis", name: "[H⁺] Garam Bersifat Asam", latex: "[H^+] = \\sqrt{\\frac{K_w}{K_b}\\cdot M}" },
  { subject: "Kimia", topic: "Hidrolisis", name: "[OH⁻] Garam Bersifat Basa", latex: "[OH^-] = \\sqrt{\\frac{K_w}{K_a}\\cdot M}" },
  { subject: "Kimia", topic: "Konsentrasi", name: "Konsentrasi Ion", latex: "[\\text{ion}] = \\text{koefisien}\\times M" },
  { subject: "Kimia", topic: "Konsentrasi", name: "Persen Volume", latex: "\\%V = \\frac{V_{zat}}{V_{larutan}}\\times 100\\%" },

  // ============ BIOLOGI ============
  { subject: "Biologi", topic: "Genetika", name: "Hukum Hardy-Weinberg", latex: "p^2 + 2pq + q^2 = 1" },
  { subject: "Biologi", topic: "Genetika", name: "Frekuensi Alel", latex: "p + q = 1" },
  { subject: "Biologi", topic: "Genetika", name: "Jumlah Macam Gamet", latex: "\\text{gamet} = 2^n", keywords: "heterozigot" },
  { subject: "Biologi", topic: "Genetika", name: "Jumlah Kombinasi F2", latex: "\\text{kombinasi} = 4^n" },
  { subject: "Biologi", topic: "Genetika", name: "Rasio Fenotip Monohibrid", latex: "3 : 1" },
  { subject: "Biologi", topic: "Genetika", name: "Rasio Fenotip Dihibrid", latex: "9 : 3 : 3 : 1" },
  { subject: "Biologi", topic: "Metabolisme", name: "Fotosintesis", latex: "6CO_2 + 6H_2O \\xrightarrow{\\text{cahaya}} C_6H_{12}O_6 + 6O_2" },
  { subject: "Biologi", topic: "Metabolisme", name: "Respirasi Aerob", latex: "C_6H_{12}O_6 + 6O_2 \\to 6CO_2 + 6H_2O" },
  { subject: "Biologi", topic: "Metabolisme", name: "Hasil ATP Respirasi Aerob", latex: "\\text{1 glukosa} = 38\\ \\text{ATP}" },
  { subject: "Biologi", topic: "Ekologi", name: "Kepadatan Populasi", latex: "D = \\frac{\\text{jumlah individu}}{\\text{luas area}}" },
  { subject: "Biologi", topic: "Ekologi", name: "Laju Pertumbuhan Populasi", latex: "r = \\frac{\\Delta N}{\\Delta t}" },
  { subject: "Biologi", topic: "Sel", name: "Indeks Mitosis", latex: "IM = \\frac{\\text{sel membelah}}{\\text{total sel}}\\times 100\\%" },
  { subject: "Biologi", topic: "Sistem Pernapasan", name: "Kapasitas Vital Paru", latex: "KV = VT + IRV + ERV", keywords: "tidal cadangan" },
  { subject: "Biologi", topic: "Sistem Pernapasan", name: "Kapasitas Total Paru", latex: "KTP = KV + VR", keywords: "residu" },
];

const SUBJECTS = ["Semua", "Matematika", "Statistika", "Fisika", "Kimia", "Biologi", "Ekonomi", "Geografi"];

export default function FormulaSheetExtension() {
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("Semua");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rank = (s: string) => {
      const i = SUBJECTS.indexOf(s);
      return i < 0 ? 999 : i;
    };
    return FORMULAS.filter((f) => {
      if (subject !== "Semua" && f.subject !== subject) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.topic.toLowerCase().includes(q) ||
        f.subject.toLowerCase().includes(q) ||
        (f.keywords ?? "").toLowerCase().includes(q)
      );
    }).sort((a, b) => rank(a.subject) - rank(b.subject));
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
