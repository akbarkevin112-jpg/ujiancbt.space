/* eslint-disable @next/next/no-img-element */
"use client";
import { useState, useEffect } from "react";

import type { ExamQuestion, SafeOption } from "@/types";

interface QuestionPanelProps {
  question: ExamQuestion;
  questionIndex: number;
  totalQuestions: number;
  currentAnswer: any /* eslint-disable-line @typescript-eslint/no-explicit-any */;
  isDoubted: boolean;
  onAnswerChange: (value: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) => void;
  onToggleDoubt: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export default function QuestionPanel({
  question,
  questionIndex,
  totalQuestions,
  currentAnswer,
  isDoubted,
  onAnswerChange,
  onToggleDoubt,
  onPrev,
  onNext,
}: QuestionPanelProps) {
  // Local state for text input debounce
  const [textAnswer, setTextAnswer] = useState("");

  // Sync text when question changes
  useEffect(() => {
    if (question.jenis_soal === "essay" || question.jenis_soal === "isian_singkat") {
// eslint-disable-next-line react-hooks/set-state-in-effect
      setTextAnswer(typeof currentAnswer === "string" ? currentAnswer : "");
    }
  }, [currentAnswer, question.id, question.jenis_soal]);

  // Debounce saving text
  useEffect(() => {
    if (question.jenis_soal !== "essay" && question.jenis_soal !== "isian_singkat") return;
    
    const isSameAsSaved = textAnswer === (typeof currentAnswer === "string" ? currentAnswer : "");
    if (isSameAsSaved) return;

    const timer = setTimeout(() => {
      onAnswerChange(textAnswer);
    }, 1000); // 1 second debounce

    return () => clearTimeout(timer);
  }, [textAnswer, currentAnswer, question.jenis_soal, onAnswerChange]);

  const qType = question.jenis_soal || "pilihan_ganda";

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
          className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
            isDoubted
              ? "border-amber-500/40 bg-amber-500/20 text-amber-300"
              : "border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]"
          }`}
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
            <path d="M10 2a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 2zM10 15a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 15zM10 7a3 3 0 100 6 3 3 0 000-6zM15.657 5.404a.75.75 0 10-1.06-1.06l-1.061 1.06a.75.75 0 001.06 1.06l1.06-1.06zM6.464 14.596a.75.75 0 10-1.06-1.06l-1.06 1.06a.75.75 0 001.06 1.06l1.06-1.06zM18 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 0118 10zM5 10a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5A.75.75 0 015 10zM14.596 15.657a.75.75 0 001.06-1.06l-1.06-1.061a.75.75 0 10-1.06 1.06l1.06 1.06zM5.404 6.464a.75.75 0 001.06-1.06l-1.06-1.06a.75.75 0 10-1.06 1.06l1.06 1.06z" />
          </svg>
          {isDoubted ? "Ditandai Ragu" : "Tandai Ragu"}
        </button>
      </div>

      {/* Question Text */}
      <div className="mb-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-sm">
        <div 
          className="whitespace-pre-wrap text-[var(--color-text)] leading-relaxed"
          dangerouslySetInnerHTML={{ __html: question.teks_soal.replace(/(?<!<br\/>)<br\/>(?!<br\/>)/g, ' ') }} 
        />
        {question.gambar && (
          <img
            src={question.gambar}
            alt="Gambar soal"
            className="mt-4 max-h-64 rounded-lg object-contain shadow-sm border border-[var(--color-border)]"
          />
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
              className={`flex w-full items-start gap-4 rounded-xl border p-4 text-left transition-all shadow-sm ${
                isSelected
                  ? "border-[var(--color-primary)] bg-[var(--color-primary)]/10 text-white ring-1 ring-[var(--color-primary)]"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-primary-light)]/50 hover:bg-[var(--color-surface-light)]"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold transition-colors ${
                  isSelected
                    ? "bg-[var(--color-primary)] text-white"
                    : "bg-[var(--color-surface-light)] text-[var(--color-text-muted)]"
                }`}
              >
                {letter}
              </span>
              <span className="pt-1 text-sm leading-relaxed">{opt.teks_pilihan}</span>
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
                      : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:border-[var(--color-primary-light)]/50 hover:bg-[var(--color-surface-light)]"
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
                  <span className="pt-1 text-sm leading-relaxed">{opt.teks_pilihan}</span>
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
               className="w-full bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-4 text-[var(--color-text)] text-sm leading-relaxed focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] transition-all shadow-sm"
               placeholder="Ketik jawaban singkat di sini..."
               value={textAnswer}
               onChange={(e) => setTextAnswer(e.target.value)}
            />
            {textAnswer !== (typeof currentAnswer === "string" ? currentAnswer : "") && (
              <p className="text-xs text-amber-500 mt-2 flex items-center gap-1 animate-pulse">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3">
                  <path fillRule="evenodd" d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h2.433a.75.75 0 0 0 0-1.5H3.989a.75.75 0 0 0-.75.75v4.242a.75.75 0 0 0 1.5 0v-2.43l.31.31a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.449-.39Zm1.23-3.723a.75.75 0 0 0 .219-.53V2.929a.75.75 0 0 0-1.5 0V5.36l-.31-.31A7 7 0 0 0 3.239 8.188a.75.75 0 1 0 1.448.389A5.5 5.5 0 0 1 13.89 6.11l.311.31h-2.432a.75.75 0 0 0 0 1.5h4.243a.75.75 0 0 0 .53-.219Z" clipRule="evenodd" />
                </svg>
                Menyimpan...
              </p>
            )}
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
                    <div className="flex-1 text-sm text-[var(--color-text)] font-medium">
                      {left}
                    </div>
                    <div className="text-[var(--color-text-muted)] hidden md:block">→</div>
                    <div className="flex-1">
                      <select
                        value={selectedRight}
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
                        className="w-full bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg p-2.5 text-[var(--color-text)] text-sm focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] transition-all cursor-pointer"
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

        {qType === "essay" && (
          <div className="flex flex-col h-full min-h-[200px]">
            <p className="text-xs text-[var(--color-text-muted)] mb-2 uppercase tracking-wider font-semibold">Tuliskan jawaban Anda:</p>
            <textarea 
               className="w-full flex-1 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-xl p-4 text-[var(--color-text)] text-sm leading-relaxed focus:outline-none focus:border-[var(--color-primary)] focus:ring-1 focus:ring-[var(--color-primary)] transition-all resize-none shadow-sm"
               placeholder="Ketik jawaban di sini..."
               value={textAnswer}
               onChange={(e) => setTextAnswer(e.target.value)}
            />
            {textAnswer !== (typeof currentAnswer === "string" ? currentAnswer : "") && (
              <p className="text-xs text-amber-500 mt-2 flex items-center gap-1 animate-pulse">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3">
                  <path fillRule="evenodd" d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h2.433a.75.75 0 0 0 0-1.5H3.989a.75.75 0 0 0-.75.75v4.242a.75.75 0 0 0 1.5 0v-2.43l.31.31a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.449-.39Zm1.23-3.723a.75.75 0 0 0 .219-.53V2.929a.75.75 0 0 0-1.5 0V5.36l-.31-.31A7 7 0 0 0 3.239 8.188a.75.75 0 1 0 1.448.389A5.5 5.5 0 0 1 13.89 6.11l.311.31h-2.432a.75.75 0 0 0 0 1.5h4.243a.75.75 0 0 0 .53-.219Z" clipRule="evenodd" />
                </svg>
                Menyimpan...
              </p>
            )}
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="mt-6 flex items-center justify-between border-t border-[var(--color-border)] pt-4">
        <button
          onClick={onPrev}
          disabled={questionIndex === 0}
          className="flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface)] disabled:opacity-30"
        >
          ← Sebelumnya
        </button>
        <button
          onClick={onNext}
          disabled={questionIndex === totalQuestions - 1}
          className="flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface)] disabled:opacity-30"
        >
          Selanjutnya →
        </button>
      </div>
    </div>
  );
}
