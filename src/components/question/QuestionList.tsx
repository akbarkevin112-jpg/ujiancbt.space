"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteQuestion, autoDistributeScores } from "@/app/actions/question";
import type { FullExamQuestion, Exam } from "@/types";

interface QuestionListProps {
  questions: FullExamQuestion[];
  exam: Exam;
  basePath: string; // e.g., "/admin/exams/[id]"
}

export default function QuestionList({ questions, exam, basePath }: QuestionListProps) {
  const [isProcessing, setIsProcessing] = useState<string | null>(null);

  const totalBobot = questions.reduce((sum, q) => sum + q.bobot, 0);

  async function handleDelete(id: string) {
    if (!window.confirm("Apakah Anda yakin ingin menghapus soal ini?")) return;
    setIsProcessing(`del-${id}`);
    await deleteQuestion(id, exam.id);
    setIsProcessing(null);
  }

  async function handleAutoDistribute() {
    if (!window.confirm("Bobot semua soal akan diubah agar total menjadi 100. Lanjutkan?")) return;
    setIsProcessing("auto-dist");
    const res = await autoDistributeScores(exam.id);
    if (res?.error) {
      alert(res.error);
    }
    setIsProcessing(null);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold">Daftar Soal</h2>
          <p className="text-sm text-[var(--color-text-muted)]">
            Total Soal: {questions.length} &bull; Total Poin:{" "}
            <span className={totalBobot === 100 ? "text-emerald-400 font-bold" : "text-amber-400 font-bold"}>
              {totalBobot}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleAutoDistribute}
            disabled={isProcessing === "auto-dist" || questions.length === 0}
            className="rounded-lg border border-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-[var(--color-primary-light)] transition-colors hover:bg-[var(--color-primary)]/10 disabled:opacity-50"
          >
            {isProcessing === "auto-dist" ? "Menghitung..." : "Set Total 100"}
          </button>
          <Link
            href={`${basePath}/questions/import`}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface-light)]"
          >
            Import Soal
          </Link>
          <Link
            href={`${basePath}/questions/create`}
            className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)]"
          >
            + Buat Soal
          </Link>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-8 text-center text-sm text-[var(--color-text-muted)]">
          Belum ada soal untuk ujian ini.
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q, index) => (
            <div key={q.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-5">
              <div className="flex justify-between items-start gap-4 mb-4">
                <div className="flex-1">
                  <div className="mb-2 flex items-center gap-3">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-surface)] text-xs font-bold">
                      {index + 1}
                    </span>
                    <span className="inline-flex rounded-full bg-[var(--color-surface)] px-2 py-0.5 text-xs font-medium text-[var(--color-text-muted)] border border-[var(--color-border)]">
                      {q.jenis_soal === "pilihan_ganda" ? "Pilihan Ganda" : q.jenis_soal === "ganda_kompleks" ? "Ganda Kompleks" : q.jenis_soal === "essay" ? "Essay" : q.jenis_soal || "Pilihan Ganda"}
                    </span>
                    <span className="text-xs font-medium text-[var(--color-text-muted)]">Bobot: {q.bobot} Poin</span>
                  </div>
                  <div 
                    className="whitespace-pre-wrap text-sm"
                    dangerouslySetInnerHTML={{ __html: q.teks_soal.replace(/(?<!<br\/>)<br\/>(?!<br\/>)/g, ' ') }}
                  />
                  {q.gambar && (
                    <div className="mt-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={q.gambar} alt="Soal" className="max-h-40 w-auto rounded-lg border border-[var(--color-border)] object-contain bg-[var(--color-surface)] p-1" />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`${basePath}/questions/${q.id}/edit`}
                    className="rounded border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium transition-colors hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]"
                  >
                    Edit
                  </Link>
                  <button
                    onClick={() => handleDelete(q.id)}
                    disabled={isProcessing === `del-${q.id}`}
                    className="rounded border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-50"
                  >
                    Hapus
                  </button>
                </div>
              </div>

              {/* Options */}
              {q.jenis_soal !== "essay" && q.options && q.options.length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, i) => {
                    const letter = String.fromCharCode(65 + i); // A, B, C...
                    return (
                      <div
                        key={opt.id || i}
                        className={`flex items-start gap-3 rounded-lg border p-3 text-sm transition-colors ${
                          opt.is_correct
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400 font-medium"
                            : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]"
                        }`}
                      >
                        <span className="font-bold">{letter}.</span>
                        <span className="flex-1">{opt.teks_pilihan}</span>
                        {opt.is_correct && (
                          <span className="flex-shrink-0 text-emerald-400">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
                            </svg>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
