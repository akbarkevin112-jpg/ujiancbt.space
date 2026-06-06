"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import type { ExamQuestion, SafeOption } from "@/types";
import MathText from "@/components/ui/MathText";
import { renderMathToHtml } from "@/lib/render-math";

interface ReviewModalProps {
  questions: ExamQuestion[];
  answers: Record<string, any /* eslint-disable-line @typescript-eslint/no-explicit-any */>;
  doubts: Set<string>;
  onClose: () => void;
  onNavigate: (index: number) => void;
}

/** Render ringkasan jawaban satu soal secara kompak. */
function AnswerSummary({
  question,
  answer,
}: {
  question: ExamQuestion;
  answer: any; /* eslint-disable-line @typescript-eslint/no-explicit-any */
}) {
  const qType = question.jenis_soal || "pilihan_ganda";

  if (!answer && answer !== 0) {
    return (
      <span className="text-xs italic text-[var(--color-text-muted)]">Belum dijawab</span>
    );
  }

  if (qType === "pilihan_ganda" || qType === "benar_salah") {
    const opt = question.options.find((o: SafeOption) => o.id === answer);
    if (!opt) return <span className="text-xs italic text-[var(--color-text-muted)]">Belum dijawab</span>;
    const idx = question.options.findIndex((o: SafeOption) => o.id === answer);
    const letter = qType === "benar_salah"
      ? (idx === 0 ? "B" : "S")
      : String.fromCharCode(65 + idx);
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-success-fg)]">
        <span className="flex h-5 w-5 items-center justify-center rounded bg-[var(--color-success-bg)] text-[10px] font-bold">
          {letter}
        </span>
        {opt.teks_pilihan ? <MathText text={opt.teks_pilihan} /> : opt.gambar ? "(gambar)" : ""}
      </span>
    );
  }

  if (qType === "ganda_kompleks") {
    const ids: string[] = Array.isArray(answer) ? answer : [];
    if (ids.length === 0) return <span className="text-xs italic text-[var(--color-text-muted)]">Belum dijawab</span>;
    const chosen = ids
      .map((id) => {
        const idx = question.options.findIndex((o: SafeOption) => o.id === id);
        return idx >= 0
          ? { letter: String.fromCharCode(65 + idx), label: question.options[idx].teks_pilihan }
          : null;
      })
      .filter(Boolean) as { letter: string; label: string }[];
    return (
      <span className="flex flex-wrap gap-1">
        {chosen.map(({ letter, label }) => (
          <span
            key={letter}
            className="inline-flex items-center gap-1 rounded bg-[var(--color-success-bg)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--color-success-fg)]"
          >
            {letter}
            {label && <span className="font-normal">{label}</span>}
          </span>
        ))}
      </span>
    );
  }

  if (qType === "essay" || qType === "isian_singkat") {
    const text = typeof answer === "string" ? answer.trim() : "";
    return (
      <span className="text-xs text-[var(--color-success-fg)]">
        {text ? `"${text.slice(0, 80)}${text.length > 80 ? "…" : ""}"` : <em>Belum dijawab</em>}
      </span>
    );
  }

  if (qType === "menjodohkan") {
    const pairs = typeof answer === "object" && !Array.isArray(answer) ? answer : {};
    const count = Object.keys(pairs).length;
    const total = question.options.length;
    return (
      <span className="text-xs font-semibold text-[var(--color-success-fg)]">
        {count}/{total} pasangan dipilih
      </span>
    );
  }

  if (qType === "matriks") {
    const map = typeof answer === "object" && !Array.isArray(answer) ? answer : {};
    const count = Object.keys(map).length;
    const total = question.options.length;
    return (
      <span className="text-xs font-semibold text-[var(--color-success-fg)]">
        {count}/{total} pernyataan dijawab
      </span>
    );
  }

  return <span className="text-xs text-[var(--color-success-fg)]">Dijawab</span>;
}

export default function ReviewModal({
  questions,
  answers,
  doubts,
  onClose,
  onNavigate,
}: ReviewModalProps) {
  // ESC to close
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  // Count stats
  const answered = questions.filter((q) => {
    const a = answers[q.id];
    if (a === null || a === undefined) return false;
    if (Array.isArray(a)) return a.length > 0;
    if (typeof a === "string") return a.trim() !== "";
    if (typeof a === "object") return Object.keys(a).length > 0;
    return Boolean(a);
  });
  const doubted = questions.filter((q) => doubts.has(q.id));
  const unanswered = questions.length - answered.length;

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau semua jawaban"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="animate-dialog-in relative flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-xl sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-4">
          <div>
            <h2 className="font-bold text-[var(--color-text)]">Pratinjau Jawaban</h2>
            <p className="mt-0.5 text-xs text-[var(--color-text-muted)]">
              Klik soal untuk kembali dan mengubah jawaban
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="rounded-lg p-1.5 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        </div>

        {/* Summary bar */}
        <div className="flex items-center gap-4 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-3 text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-[var(--color-success-fg)]">
            <span className="h-2 w-2 rounded-full bg-[var(--color-success-fg)]" />
            {answered.length} dijawab
          </span>
          <span className="flex items-center gap-1.5 text-[var(--color-danger-fg)]">
            <span className="h-2 w-2 rounded-full bg-[var(--color-danger-fg)]" />
            {unanswered} belum
          </span>
          {doubted.length > 0 && (
            <span className="flex items-center gap-1.5 text-[var(--color-warning-fg)]">
              <span className="h-2 w-2 rounded-full bg-[var(--color-warning-fg)]" />
              {doubted.length} ragu
            </span>
          )}
          <span className="ml-auto text-[var(--color-text-muted)]">
            {questions.length} soal total
          </span>
        </div>

        {/* Scrollable question list */}
        <div className="flex-1 overflow-y-auto">
          {questions.map((q, idx) => {
            const answer = answers[q.id];
            const isAnswered =
              answer !== null &&
              answer !== undefined &&
              !(Array.isArray(answer) && answer.length === 0) &&
              !(typeof answer === "string" && answer.trim() === "") &&
              !(typeof answer === "object" && !Array.isArray(answer) && Object.keys(answer).length === 0);
            const isDoubted = doubts.has(q.id);

            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  onNavigate(idx);
                  onClose();
                }}
                className="flex w-full items-start gap-4 border-b border-[var(--color-border)] px-5 py-4 text-left transition-colors hover:bg-[var(--color-surface-hover)] last:border-0"
              >
                {/* Number + status dot */}
                <div className="relative mt-0.5 flex-shrink-0">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${
                      isAnswered
                        ? "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]"
                        : "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)]"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  {isDoubted && (
                    <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[var(--color-surface-light)] bg-[var(--color-warning-fg)]" />
                  )}
                </div>

                {/* Content */}
                <div className="min-w-0 flex-1">
                  <p
                    className="line-clamp-2 text-sm text-[var(--color-text)]"
                    dangerouslySetInnerHTML={{
                      __html: renderMathToHtml(q.teks_soal.replace(/<[^>]*>/g, " ").trim(), false) || "(tanpa teks)",
                    }}
                  />
                  <div className="mt-1.5">
                    <AnswerSummary question={q} answer={answer} />
                  </div>
                  {isDoubted && (
                    <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--color-warning-fg)]">
                      ⚠ Ditandai ragu
                    </span>
                  )}
                </div>

                {/* Arrow hint */}
                <svg
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-text-muted)]"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface-light)] py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--color-surface-hover)]"
          >
            Tutup & Lanjut Mengerjakan
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
