"use client";

// Kalkulator kapasitas — estimasi "kapan harus naik dari free tier".
// 100% client-side (cuma perhitungan, tanpa server/DB). Angka = perkiraan kasar
// berdasar asumsi yang bisa disesuaikan; pastikan dengan meter Usage Supabase/Vercel.

import { useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-field";

const IMG: Record<string, { label: string; egressMb: number }> = {
  teks: { label: "Teks saja", egressMb: 0.25 },
  campur: { label: "Campur gambar", egressMb: 0.75 },
  banyak: { label: "Banyak gambar", egressMb: 1.5 },
};

const QUESTIONS = 25; // asumsi rata-rata soal/ujian
const DB_KB_PER_EXAM = 22; // jawaban + sesi + index per student-exam
const FREE = { egressMb: 5000, dbMb: 500, realtimeMsg: 2_000_000 }; // batas Supabase free

type Level = "aman" | "mepet" | "naik";
const ORDER: Record<Level, number> = { aman: 0, mepet: 1, naik: 2 };
const fromPct = (p: number): Level => (p >= 1 ? "naik" : p >= 0.7 ? "mepet" : "aman");
const fromMonths = (m: number): Level => (m < 6 ? "naik" : m < 18 ? "mepet" : "aman");
const fromConc = (n: number): Level => (n > 500 ? "naik" : n > 300 ? "mepet" : "aman");

function fmt(n: number, digits = 0): string {
  return n.toLocaleString("id-ID", { maximumFractionDigits: digits });
}

const TONE: Record<Level, { fill: string; text: string; bg: string; border: string }> = {
  aman: { fill: "var(--color-success-fg)", text: "var(--color-success-fg)", bg: "var(--color-success-bg)", border: "var(--color-success)" },
  mepet: { fill: "var(--color-warning-fg)", text: "var(--color-warning-fg)", bg: "var(--color-warning-bg)", border: "var(--color-warning)" },
  naik: { fill: "var(--color-danger-fg)", text: "var(--color-danger-fg)", bg: "var(--color-danger-bg)", border: "var(--color-danger)" },
};

function Bar({ value, max, level }: { value: number; max: number; level: Level }) {
  const pct = Math.min(100, max > 0 ? (value / max) * 100 : 0);
  return (
    <div className="h-2 overflow-hidden rounded-full bg-[var(--color-surface)]">
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: TONE[level].fill }} />
    </div>
  );
}

function NumField({ label, value, onChange, suffix }: { label: string; value: number; onChange: (n: number) => void; suffix?: string }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">{label}</label>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          min={0}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
          className="!py-2"
        />
        {suffix && <span className="shrink-0 text-xs text-[var(--color-text-muted)]">{suffix}</span>}
      </div>
    </div>
  );
}

export default function CapacityCalculator() {
  const [open, setOpen] = useState(false);
  const [schools, setSchools] = useState(3);
  const [studentsPerSchool, setStudentsPerSchool] = useState(150);
  const [examsPerMonth, setExamsPerMonth] = useState(5);
  const [imgKey, setImgKey] = useState("campur");
  const [peakConcurrent, setPeakConcurrent] = useState(150);

  const studentExams = schools * studentsPerSchool * examsPerMonth;
  const egressMb = studentExams * (IMG[imgKey]?.egressMb ?? 0.75);
  const dbGrowthMb = (studentExams * DB_KB_PER_EXAM) / 1024;
  const monthsToFull = dbGrowthMb > 0 ? FREE.dbMb / dbGrowthMb : Infinity;
  const realtimeMsg = studentExams * QUESTIONS;

  const egressLevel = fromPct(egressMb / FREE.egressMb);
  const realtimeLevel = fromPct(realtimeMsg / FREE.realtimeMsg);
  const dbLevel = fromMonths(monthsToFull);
  const concLevel = fromConc(peakConcurrent);

  const overall = [egressLevel, realtimeLevel, dbLevel, concLevel].reduce((a, b) => (ORDER[a] >= ORDER[b] ? a : b), "aman" as Level);

  const verdict = {
    aman: { title: "✅ Aman di free tier", desc: "Pemakaian masih jauh dari batas. Tetap pantau meter Usage saat musim ujian." },
    mepet: { title: "⚠️ Mepet — siapkan upgrade", desc: "Mendekati batas free tier. Pantau Usage tiap minggu & siapkan Supabase Pro sebelum kepentok." },
    naik: { title: "🔴 Sudah harus naik", desc: "Sudah/akan melewati batas free tier. Naik ke Supabase Pro ($25/bln: 8GB DB, 250GB egress, tanpa pause). Kalau peserta serempak >300, atur gelombang atau pindah region Singapura." },
  }[overall];

  if (!open) {
    return (
      <Card padding="sm">
        <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center justify-between gap-2 text-left">
          <span className="flex items-center gap-2 text-sm font-bold">
            <span aria-hidden>🧮</span> Kalkulator Kapasitas — kapan harus naik dari free tier
          </span>
          <span className="text-xs text-[var(--color-text-muted)]">Buka ▾</span>
        </button>
      </Card>
    );
  }

  return (
    <Card padding="sm">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <span aria-hidden>🧮</span> Kalkulator Kapasitas
        </h2>
        <button type="button" onClick={() => setOpen(false)} className="text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text)]">
          Tutup ▴
        </button>
      </div>

      {/* Input */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <NumField label="Sekolah aktif" value={schools} onChange={setSchools} />
        <NumField label="Siswa / sekolah" value={studentsPerSchool} onChange={setStudentsPerSchool} />
        <NumField label="Ujian / siswa·bln" value={examsPerMonth} onChange={setExamsPerMonth} />
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--color-text-muted)]">Pemakaian gambar</label>
          <Select value={imgKey} onChange={(e) => setImgKey(e.target.value)} className="!py-2 !text-sm">
            {Object.entries(IMG).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </Select>
        </div>
        <NumField label="Peserta serempak (puncak)" value={peakConcurrent} onChange={setPeakConcurrent} />
      </div>

      <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
        {fmt(studentExams)} sesi ujian-siswa / bulan (asumsi ~{QUESTIONS} soal/ujian).
      </p>

      {/* Hasil */}
      <div className="mt-4 space-y-3">
        <Metric
          label="Egress Supabase / bulan"
          value={`${egressMb >= 1000 ? `${fmt(egressMb / 1000, 1)} GB` : `${fmt(egressMb)} MB`} / 5 GB`}
          level={egressLevel}
          bar={<Bar value={egressMb} max={FREE.egressMb} level={egressLevel} />}
        />
        <Metric
          label="Pesan realtime / bulan (jika selalu dipantau live)"
          value={`${fmt(realtimeMsg)} / 2 jt`}
          level={realtimeLevel}
          bar={<Bar value={realtimeMsg} max={FREE.realtimeMsg} level={realtimeLevel} />}
        />
        <Metric
          label="Pertumbuhan DB / bulan"
          value={
            monthsToFull === Infinity
              ? `${fmt(dbGrowthMb, 1)} MB/bln`
              : `${fmt(dbGrowthMb, 1)} MB/bln · penuh 500 MB dalam ~${fmt(monthsToFull, 1)} bln`
          }
          level={dbLevel}
          bar={<Bar value={monthsToFull === Infinity ? 0 : 18 - Math.min(18, monthsToFull)} max={18} level={dbLevel} />}
        />
        <Metric
          label="Peserta serempak per ujian"
          value={`${fmt(peakConcurrent)} (nyaman ≤300, mulai berat ~500)`}
          level={concLevel}
          bar={<Bar value={peakConcurrent} max={500} level={concLevel} />}
        />
      </div>

      {/* Vonis */}
      <div
        className="mt-4 rounded-lg border p-3"
        style={{ backgroundColor: TONE[overall].bg, borderColor: `color-mix(in srgb, ${TONE[overall].border} 40%, transparent)` }}
      >
        <p className="text-sm font-bold" style={{ color: TONE[overall].text }}>{verdict.title}</p>
        <p className="mt-1 text-xs text-[var(--color-text)]">{verdict.desc}</p>
      </div>

      <p className="mt-2 text-[11px] text-[var(--color-text-muted)]">
        Perkiraan kasar — pastikan dengan <strong>Supabase → Usage</strong> (Egress &amp; Database size) dan <strong>Vercel → Usage</strong>. Egress siswa tak pakai akun Auth (masuk via token), jadi MAU bukan kendala.
      </p>
    </Card>
  );
}

function Metric({ label, value, level, bar }: { label: string; value: string; level: Level; bar: ReactNode }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-xs text-[var(--color-text-muted)]">{label}</span>
        <span className="text-xs font-semibold" style={{ color: TONE[level].text }}>{value}</span>
      </div>
      {bar}
    </div>
  );
}
