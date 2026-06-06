/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Link from "next/link";
import type { FullExamQuestion, Option } from "@/types";
import MathText from "@/components/ui/MathText";

const TYPE_LABEL: Record<string, string> = {
  pilihan_ganda: "Pilihan Ganda",
  ganda_kompleks: "Ganda Kompleks",
  benar_salah: "Benar / Salah",
  isian_singkat: "Isian Singkat",
  essay: "Essay",
  menjodohkan: "Menjodohkan",
  matriks: "Matriks Benar/Salah",
};

const letter = (i: number) => String.fromCharCode(65 + i);

/** Stem soal — dirender persis seperti layar siswa (HTML + pre-wrap → tabel/rumus tampil). */
function Stem({ html }: { html: string }) {
  return (
    <MathText
      as="div"
      html
      text={html.replace(/(?<!<br\/>)<br\/>(?!<br\/>)/g, " ")}
      className="whitespace-pre-wrap leading-relaxed text-[var(--color-text)] [&_.cbt-table]:my-2"
    />
  );
}

/** Satu opsi pilihan (PG / GK / B-S) seperti dilihat siswa. */
function ChoiceRow({ opt, idx, mark, showKey }: { opt: Option; idx: number; mark: "radio" | "check"; showKey: boolean }) {
  const correct = showKey && opt.is_correct;
  return (
    <div
      className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 ${
        correct
          ? "border-[var(--color-success)]/40 bg-[var(--color-success-bg)]"
          : "border-[var(--color-border)] bg-[var(--color-surface)]"
      }`}
    >
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center border text-[10px] ${
          mark === "radio" ? "rounded-full" : "rounded"
        } border-[var(--color-border)] text-[var(--color-text-muted)]`}
      >
        {correct ? "✓" : ""}
      </span>
      <span className="min-w-0 flex-1 text-[0.95em]">
        <span className="font-semibold text-[var(--color-text-muted)]">{letter(idx)}. </span>
        {opt.teks_pilihan && <MathText text={opt.teks_pilihan} />}
        {opt.gambar && <img src={opt.gambar} alt="" className="mt-1 max-h-32 rounded border border-[var(--color-border)] bg-white object-contain" />}
      </span>
    </div>
  );
}

function QuestionCard({ q, index, showKey }: { q: FullExamQuestion; index: number; showKey: boolean }) {
  const jenis = q.jenis_soal || "pilihan_ganda";
  const opts = q.options ?? [];

  return (
    <article className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-5 shadow-token-sm">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-gradient-brand px-2 text-xs font-bold text-white">
          {index + 1}
        </span>
        <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-text-muted)]">
          {TYPE_LABEL[jenis] ?? jenis}
        </span>
        {q.bobot ? (
          <span className="text-[11px] text-[var(--color-text-muted)]">Bobot {q.bobot}</span>
        ) : null}
      </div>

      <Stem html={q.teks_soal} />
      {q.gambar && (
        <img src={q.gambar} alt="" className="mt-3 max-h-72 w-fit rounded-lg border border-[var(--color-border)] bg-white object-contain" />
      )}

      <div className="mt-4">
        {(jenis === "pilihan_ganda" || jenis === "benar_salah") && (
          <div className="space-y-2">
            {opts.map((o, i) => <ChoiceRow key={o.id} opt={o} idx={i} mark="radio" showKey={showKey} />)}
          </div>
        )}

        {jenis === "ganda_kompleks" && (
          <div className="space-y-2">
            {opts.map((o, i) => <ChoiceRow key={o.id} opt={o} idx={i} mark="check" showKey={showKey} />)}
          </div>
        )}

        {jenis === "isian_singkat" && (
          <div>
            <input
              disabled
              placeholder="Jawaban singkat siswa…"
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-muted)]"
            />
            {showKey && opts.length > 0 && (
              <p className="mt-1.5 text-xs text-[var(--color-success-fg)]">
                Diterima: {opts.map((o) => o.teks_pilihan).filter(Boolean).join(" / ")}
              </p>
            )}
          </div>
        )}

        {jenis === "essay" && (
          <textarea
            disabled
            rows={3}
            placeholder="Jawaban essay siswa… (dinilai manual)"
            className="w-full resize-none rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-muted)]"
          />
        )}

        {jenis === "menjodohkan" && (
          <div className="space-y-2">
            {opts.map((o) => {
              const [left = "", right = ""] = (o.teks_pilihan || "").split("|||");
              return (
                <div key={o.id} className="flex items-center gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5">
                  <MathText as="span" text={left} className="flex-1 text-[0.95em] font-medium" />
                  <span className="text-[var(--color-text-muted)]">→</span>
                  <span className="flex-1">
                    {showKey ? (
                      <span className="text-[0.95em] font-semibold text-[var(--color-success-fg)]">{right}</span>
                    ) : (
                      <span className="inline-block w-full rounded-md border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-1.5 text-[0.85em] text-[var(--color-text-muted)]">
                        — pilih pasangan —
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {jenis === "matriks" && (
          <div className="overflow-x-auto">
            <table className="cbt-table w-full text-[0.9em]">
              <thead>
                <tr>
                  <th className="text-left">Pernyataan</th>
                  <th className="w-20 text-center">Benar</th>
                  <th className="w-20 text-center">Salah</th>
                </tr>
              </thead>
              <tbody>
                {opts.map((o) => (
                  <tr key={o.id}>
                    <td><MathText as="span" text={o.teks_pilihan || ""} /></td>
                    <td className={`text-center ${showKey && o.is_correct ? "bg-[var(--color-success-bg)] font-bold text-[var(--color-success-fg)]" : ""}`}>
                      {showKey && o.is_correct ? "✓" : "○"}
                    </td>
                    <td className={`text-center ${showKey && !o.is_correct ? "bg-[var(--color-success-bg)] font-bold text-[var(--color-success-fg)]" : ""}`}>
                      {showKey && !o.is_correct ? "✓" : "○"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </article>
  );
}

export default function ExamPreview({
  questions,
  mapel,
  backHref,
}: {
  questions: FullExamQuestion[];
  mapel: string;
  backHref: string;
}) {
  const [showKey, setShowKey] = useState(false);

  return (
    <div className="min-h-screen bg-[var(--color-background)]">
      {/* Banner pratinjau */}
      <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 px-4 py-3">
          <span className="rounded-full bg-[var(--color-warning-bg)] px-2.5 py-1 text-xs font-bold text-[var(--color-warning-fg)]">
            MODE PRATINJAU
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-[var(--color-text)]">{mapel}</p>
            <p className="text-[11px] text-[var(--color-text-muted)]">{questions.length} soal · tampilan layar siswa</p>
          </div>
          <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[var(--color-text-muted)]">
            <input type="checkbox" checked={showKey} onChange={(e) => setShowKey(e.target.checked)} className="h-4 w-4 accent-[var(--color-primary)]" />
            Tampilkan kunci
          </label>
          <Link
            href={backHref}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text)] transition-colors hover:border-[var(--color-primary-light)]"
          >
            ← Kembali ke Kelola Soal
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        {questions.length === 0 ? (
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-10 text-center text-sm text-[var(--color-text-muted)]">
            Belum ada soal untuk dipratinjau.
          </div>
        ) : (
          <>
            {questions.map((q, i) => (
              <QuestionCard key={q.id} q={q} index={i} showKey={showKey} />
            ))}
            <p className="py-4 text-center text-xs text-[var(--color-text-muted)]">— Akhir pratinjau —</p>
          </>
        )}
      </main>
    </div>
  );
}
