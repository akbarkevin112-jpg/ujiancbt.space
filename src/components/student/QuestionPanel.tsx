"use client";

import { useState } from "react";
import type { ExamQuestion, SafeOption } from "@/types";
import MathText from "@/components/ui/MathText";
import ZoomableImage from "@/components/ui/ZoomableImage";
import { renderMathToHtml } from "@/lib/render-math";

interface QuestionPanelProps {
  question: ExamQuestion;
  questionIndex: number;
  totalQuestions: number;
  linkedBlock?: { start: number; end: number; isFirst: boolean };
  currentAnswer: any /* eslint-disable-line @typescript-eslint/no-explicit-any */;
  isDoubted: boolean;
  onAnswerChange: (value: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) => void;
  onToggleDoubt: () => void;
  onPrev: () => void;
  onNext: () => void;
  onOpenReview: () => void;
  disabled?: boolean;
}

/**
 * Pisahkan stimulus (cerita/pengantar) dari kalimat pertanyaan untuk tampilan
 * yang lebih rapi. Hanya untuk teks polos (soal impor); soal rich-text dari
 * editor dibiarkan apa adanya. Bila tak ada cerita / soal pendek → tidak dipisah.
 */
function splitStimulusQuestion(raw: string): { stimulus: string | null; question: string } {
  // Konten kaya format (editor manual) -> jangan diutak-atik.
  if (/<(p|strong|em|b|i|u|ul|ol|li|h[1-6]|span|a|div|img)\b/i.test(raw)) {
    return { stimulus: null, question: raw };
  }
  const text = raw.replace(/<br\s*\/?>/gi, " ").replace(/\s+/g, " ").trim();
  if (text.length < 120) return { stimulus: null, question: text };
  if (!/[?…]\s*$|\.{3}\s*$/.test(text)) return { stimulus: null, question: text };

  const boundaries = [...text.matchAll(/[.!?…]["'”’)\]]?\s+/g)];
  if (boundaries.length === 0) return { stimulus: null, question: text };

  const last = boundaries[boundaries.length - 1];
  const splitAt = (last.index ?? 0) + last[0].length;
  const stimulus = text.slice(0, splitAt).trim();
  const question = text.slice(splitAt).trim();
  if (!stimulus || !question || question.length > 320) return { stimulus: null, question: text };
  return { stimulus, question };
}

export default function QuestionPanel({
  question,
  questionIndex,
  totalQuestions,
  linkedBlock,
  currentAnswer,
  isDoubted,
  onAnswerChange,
  onToggleDoubt,
  onPrev,
  onNext,
  onOpenReview,
  disabled = false,
}: QuestionPanelProps) {
  const isLastQuestion = questionIndex === totalQuestions - 1;
  const qType = question.jenis_soal || "pilihan_ganda";
  const textAnswer = typeof currentAnswer === "string" ? currentAnswer : "";
  // Tampilan khusus "cerita di atas, pertanyaan di bawah" HANYA untuk soal
  // yang saling berkaitan (punya linkedBlock). Soal lain dirender normal.
  const split = linkedBlock
    ? splitStimulusQuestion(question.teks_soal)
    : { stimulus: null as string | null, question: question.teks_soal };

  // Ukuran teks soal & opsi yang bisa diatur peserta (A- / A+).
  const [fontScale, setFontScale] = useState(1);
  const decFont = () => setFontScale((s) => Math.max(0.8, Math.round((s - 0.1) * 10) / 10));
  const incFont = () => setFontScale((s) => Math.min(1.8, Math.round((s + 0.1) * 10) / 10));

  return (
    <div className="flex flex-1 flex-col">
      {/* Question Header */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-primary)] text-sm font-bold text-white">
            {questionIndex + 1}
          </span>
          <span className="text-sm text-[var(--color-text-muted)]">
            dari {totalQuestions} soal
          </span>
        </div>
        <button
          onClick={onToggleDoubt}
          disabled={disabled}
          className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            isDoubted
              ? "border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)]"
              : "border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]"
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
            <path d="M10 2a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 2zM10 15a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 15zM10 7a3 3 0 100 6 3 3 0 000-6zM15.657 5.404a.75.75 0 10-1.06-1.06l-1.061 1.06a.75.75 0 001.06 1.06l1.06-1.06zM6.464 14.596a.75.75 0 10-1.06-1.06l-1.06 1.06a.75.75 0 001.06 1.06l1.06-1.06zM18 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 0118 10zM5 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 015 10zM14.596 15.657a.75.75 0 001.06-1.06l-1.06-1.061a.75.75 0 10-1.06 1.06l1.06 1.06zM5.404 6.464a.75.75 0 001.06-1.06l-1.06-1.06a.75.75 0 10-1.06 1.06l1.06 1.06z" />
          </svg>
          {isDoubted ? "Ditandai Ragu" : "Tandai Ragu"}
        </button>
      </div>

      {/* Kontrol ukuran teks */}
      <div className="mb-3 flex items-center gap-2">
        <span className="text-xs font-semibold text-[var(--color-text-muted)]">Ukuran teks</span>
        <div className="flex items-center overflow-hidden rounded-lg border border-[var(--color-border)]">
          <button
            type="button"
            onClick={decFont}
            disabled={fontScale <= 0.8}
            aria-label="Perkecil teks"
            className="px-2.5 py-1 text-xs font-bold text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface)] disabled:opacity-40"
          >
            A−
          </button>
          <span className="border-x border-[var(--color-border)] px-2 py-1 font-mono text-xs text-[var(--color-text-muted)]">
            {Math.round(fontScale * 100)}%
          </span>
          <button
            type="button"
            onClick={incFont}
            disabled={fontScale >= 1.8}
            aria-label="Perbesar teks"
            className="px-2.5 py-1 text-base font-bold text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface)] disabled:opacity-40"
          >
            A+
          </button>
        </div>
      </div>

      {/* Pemberitahuan soal berkaitan (stimulus berseri) */}
      {linkedBlock?.isFirst && (
        <div className="mb-4 rounded-xl border border-[var(--color-info)]/30 bg-[var(--color-info-bg)] p-4 text-[var(--color-info-fg)]">
          <p className="flex items-center gap-2 text-sm font-bold">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 shrink-0">
              <path fillRule="evenodd" d="M15.621 4.379a3 3 0 0 0-4.242 0l-7 7a3 3 0 0 0 4.241 4.243h.001l.497-.5a.75.75 0 0 1 1.064 1.057l-.498.501-.002.002a4.5 4.5 0 0 1-6.364-6.364l7-7a4.5 4.5 0 0 1 6.368 6.36l-3.455 3.553A2.625 2.625 0 1 1 9.52 9.52l3.45-3.451a.75.75 0 1 1 1.061 1.06l-3.45 3.451a1.125 1.125 0 0 0 1.587 1.595l3.454-3.553a3 3 0 0 0 0-4.242Z" clipRule="evenodd" />
            </svg>
            Soal {linkedBlock.start}–{linkedBlock.end} saling berkaitan
          </p>
          <p className="mt-1 text-xs leading-relaxed">
            Bacalah informasi/teks pada soal ini untuk menjawab soal {linkedBlock.start} sampai {linkedBlock.end}.
          </p>
        </div>
      )}
      {linkedBlock && !linkedBlock.isFirst && (
        <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-[var(--color-info)]/30 bg-[var(--color-info-bg)] px-3 py-1 text-xs font-semibold text-[var(--color-info-fg)]">
          Bagian dari rangkaian soal {linkedBlock.start}–{linkedBlock.end}
        </div>
      )}

      {/* Konten soal — ukuran font mengikuti kontrol di atas */}
      <div style={{ fontSize: `${fontScale}em` }}>
      {/* Question Text */}
      <div className="mb-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-sm">
        {split.stimulus ? (
          <>
            {/* Stimulus / cerita */}
            <MathText
              as="div"
              text={split.stimulus}
              className="whitespace-pre-wrap text-[1.0625em] leading-relaxed text-[var(--color-text)]"
            />
            {question.gambar && (
              <ZoomableImage
                src={question.gambar}
                alt="Gambar soal"
                wrapperClassName="mt-4 block w-fit"
                className="max-h-64 max-w-full rounded-lg object-contain shadow-sm border border-[var(--color-border)]"
              />
            )}
            {/* Pertanyaan */}
            <div className="mt-5 border-t border-[var(--color-border)] pt-4">
              <p className="text-[0.7em] font-bold uppercase tracking-wider text-[var(--color-primary-light)]">
                Pertanyaan
              </p>
              <MathText
                as="div"
                text={split.question}
                className="mt-1.5 whitespace-pre-wrap text-[1.0625em] font-semibold leading-relaxed text-[var(--color-text)]"
              />
            </div>
          </>
        ) : (
          <>
            <div
              className="whitespace-pre-wrap text-[1.0625em] font-normal leading-relaxed text-[var(--color-text)] [&_*]:!text-[color:inherit]"
              dangerouslySetInnerHTML={{ __html: renderMathToHtml(question.teks_soal.replace(/(?<!<br\/>)<br\/>(?!<br\/>)/g, ' '), false) }}
            />
            {question.gambar && (
              <ZoomableImage
                src={question.gambar}
                alt="Gambar soal"
                wrapperClassName="mt-4 block w-fit"
                className="max-h-64 max-w-full rounded-lg object-contain shadow-sm border border-[var(--color-border)]"
              />
            )}
          </>
        )}
      </div>

      {/* Options / Answers Area */}
      <div className="flex-1 space-y-3">
        {(qType === "pilihan_ganda" || qType === "benar_salah") && question.options.map((opt: SafeOption, i: number) => {
          const letter = qType === "benar_salah" ? (i === 0 ? "B" : "S") : String.fromCharCode(65 + i);
          const isSelected = currentAnswer === opt.id;

          return (
            <button
              key={opt.id}
              onClick={() => onAnswerChange(isSelected ? null : opt.id)}
              disabled={disabled}
              className={`flex w-full items-start gap-4 rounded-xl border p-4 text-left transition-all shadow-sm ${
                isSelected
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-white ring-1 ring-[var(--color-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-primary-light)]/50 hover:bg-[var(--color-surface-light)]"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold transition-colors ${
                  isSelected
                    ? "bg-[var(--color-primary)] text-white"
                    : "bg-[var(--color-surface-light)] text-[var(--color-text)]"
                }`}
              >
                {letter}
              </span>
              <span className="flex min-w-0 flex-1 flex-col items-start gap-2 pt-1">
                {opt.gambar && (
                  <ZoomableImage
                    src={opt.gambar}
                    alt={`Gambar opsi ${letter}`}
                    trigger="badge"
                    wrapperClassName="block w-fit max-w-full"
                    className="max-h-48 rounded-md border border-[var(--color-border)] bg-white object-contain"
                  />
                )}
                {opt.teks_pilihan && (
                  <MathText text={opt.teks_pilihan} className="text-[0.875em] leading-relaxed" />
                )}
              </span>
            </button>
          );
        })}

        {qType === "ganda_kompleks" && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--color-text-muted)] mb-2 uppercase tracking-wider font-semibold">Pilih lebih dari satu jawaban:</p>
            {question.options.map((opt: SafeOption) => {
              const currentArr: string[] = Array.isArray(currentAnswer) ? currentAnswer : [];
              const isSelected = currentArr.includes(opt.id);

              return (
                <button
                  key={opt.id}
                  disabled={disabled}
                  onClick={() => {
                    let nextArr;
                    if (isSelected) {
                      nextArr = currentArr.filter(id => id !== opt.id);
                    } else {
                      nextArr = [...currentArr, opt.id];
                    }
                    onAnswerChange(nextArr.length > 0 ? nextArr : null);
                  }}
                  className={`flex w-full items-start gap-4 rounded-xl border p-4 text-left transition-all shadow-sm ${
                    isSelected
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-white ring-1 ring-[var(--color-primary)]"
                      : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-primary-light)]/50 hover:bg-[var(--color-surface-light)]"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 mt-1 shrink-0 items-center justify-center rounded transition-colors border ${
                      isSelected
                        ? "bg-[var(--color-primary)] border-[var(--color-primary)] text-white"
                        : "bg-[var(--color-surface-light)] border-[var(--color-border)] text-transparent"
                    }`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                      <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
                    </svg>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col items-start gap-2 pt-1">
                    {opt.gambar && (
                      <ZoomableImage
                        src={opt.gambar}
                        alt="Gambar opsi"
                        trigger="badge"
                        wrapperClassName="block w-fit max-w-full"
                        className="max-h-48 rounded-md border border-[var(--color-border)] bg-white object-contain"
                      />
                    )}
                    {opt.teks_pilihan && (
                      <MathText text={opt.teks_pilihan} className="text-[0.875em] leading-relaxed" />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {qType === "isian_singkat" && (
          <div className="flex flex-col">
            <p className="text-xs text-[var(--color-text-muted)] mb-2 uppercase tracking-wider font-semibold">Jawaban Singkat:</p>
            <input 
               type="text"
               className="w-full bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-4 text-[var(--color-text)] text-[0.875em] leading-relaxed focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] transition-all shadow-sm"
               placeholder="Ketik jawaban singkat di sini..."
               value={textAnswer}
               disabled={disabled}
               onChange={(e) => onAnswerChange(e.target.value)}
            />
          </div>
        )}

        {qType === "menjodohkan" && (() => {
          // currentAnswer format: Record<string, string> (left text -> right text)
          const currentPairs = currentAnswer && typeof currentAnswer === 'object' && !Array.isArray(currentAnswer) 
            ? currentAnswer 
            : {};
            
          // Get all possible right side items randomly ordered (we should probably memoize this shuffle)
          const rightItems = question.options.map(o => (o.teks_pilihan || "").split("|||")[1]).filter(Boolean);
          // Sort to shuffle visually (simplistic)
          const sortedRightItems = [...rightItems].sort();

          return (
            <div className="space-y-4">
              <p className="text-xs text-[var(--color-text-muted)] mb-2 uppercase tracking-wider font-semibold">Jodohkan item di sebelah kiri dengan pasangannya:</p>
              {question.options.map((opt: SafeOption) => {
                const parts = (opt.teks_pilihan || "").split("|||");
                const left = parts[0] || "";
                const selectedRight = currentPairs[left] || "";

                return (
                  <div key={opt.id} className="flex flex-col md:flex-row md:items-center gap-3 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-sm">
                    <MathText
                      as="div"
                      text={left}
                      className="flex-1 text-[0.875em] text-[var(--color-text)] font-medium"
                    />
                    <div className="text-[var(--color-text-muted)] hidden md:block">→</div>
                    <div className="flex-1">
                      <select
                        value={selectedRight}
                        disabled={disabled}
                        onChange={(e) => {
                          const val = e.target.value;
                          const newPairs = { ...currentPairs };
                          if (val) {
                            newPairs[left] = val;
                          } else {
                            delete newPairs[left];
                          }
                          onAnswerChange(Object.keys(newPairs).length > 0 ? newPairs : null);
                        }}
                        className="w-full bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg p-2.5 text-[var(--color-text)] text-[0.875em] focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] transition-all cursor-pointer"
                      >
                        <option value="">-- Pilih Pasangan --</option>
                        {sortedRightItems.map((r, i) => (
                          <option key={i} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}

        {qType === "matriks" && (() => {
          // currentAnswer: Record<pernyataan, "benar" | "salah">
          const current =
            currentAnswer && typeof currentAnswer === "object" && !Array.isArray(currentAnswer)
              ? (currentAnswer as Record<string, string>)
              : {};
          const setRow = (stmt: string, val: "benar" | "salah") => {
            onAnswerChange({ ...current, [stmt]: val });
          };
          return (
            <div className="space-y-3">
              <p className="text-xs text-[var(--color-text-muted)] mb-1 uppercase tracking-wider font-semibold">
                Tentukan tiap pernyataan: Benar atau Salah
              </p>
              <div className="overflow-x-auto">
                <table className="cbt-table w-full text-[0.875em]">
                  <thead>
                    <tr>
                      <th className="text-left">Pernyataan</th>
                      <th className="text-center w-20">Benar</th>
                      <th className="text-center w-20">Salah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {question.options.map((opt: SafeOption) => {
                      const stmt = opt.teks_pilihan || "";
                      const sel = current[stmt];
                      const rowName = `mtx-${question.id}-${opt.id}`;
                      return (
                        <tr key={opt.id}>
                          <td>
                            <MathText as="span" text={stmt} className="text-[var(--color-text)]" />
                          </td>
                          <td className="text-center">
                            <input
                              type="radio"
                              name={rowName}
                              checked={sel === "benar"}
                              disabled={disabled}
                              onChange={() => setRow(stmt, "benar")}
                              className="h-5 w-5 accent-[var(--color-primary)]"
                            />
                          </td>
                          <td className="text-center">
                            <input
                              type="radio"
                              name={rowName}
                              checked={sel === "salah"}
                              disabled={disabled}
                              onChange={() => setRow(stmt, "salah")}
                              className="h-5 w-5 accent-[var(--color-primary)]"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {qType === "essay" && (
          <div className="flex flex-col h-full min-h-[200px]">
            <p className="text-xs text-[var(--color-text-muted)] mb-2 uppercase tracking-wider font-semibold">Tuliskan jawaban Anda:</p>
            <textarea 
               className="w-full flex-1 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-4 text-[var(--color-text)] text-[0.875em] leading-relaxed focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] transition-all resize-none shadow-sm"
               placeholder="Ketik jawaban di sini..."
               value={textAnswer}
               disabled={disabled}
               onChange={(e) => onAnswerChange(e.target.value)}
            />
          </div>
        )}
      </div>
      </div>

      {/* Navigation Buttons */}
      <div className="mt-6 flex items-center justify-between border-t border-[var(--color-border)] pt-4">
        <button
          onClick={onPrev}
          disabled={disabled || questionIndex === 0}
          className="flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface)] disabled:opacity-30"
        >
          ← Sebelumnya
        </button>

        {isLastQuestion ? (
          <button
            onClick={onOpenReview}
            disabled={disabled}
            className="flex items-center gap-2 rounded-lg border border-[var(--color-accent)]/50 bg-[var(--color-accent-bg)] px-4 py-2 text-sm font-semibold text-[var(--color-accent-fg)] transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-bg)] disabled:opacity-30"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
              <path fillRule="evenodd" d="M.664 10.59a1.651 1.651 0 0 1 0-1.186A10.004 10.004 0 0 1 10 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0 1 10 17c-4.257 0-7.893-2.66-9.336-6.41ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" clipRule="evenodd" />
            </svg>
            Pratinjau Jawaban
          </button>
        ) : (
          <button
            onClick={onNext}
            disabled={disabled}
            className="flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface)] disabled:opacity-30"
          >
            Selanjutnya →
          </button>
        )}
      </div>
    </div>
  );
}
