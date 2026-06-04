/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import Button from "@/components/ui/button";
import { cloneBankSoal } from "@/app/actions/exam";
import { getQuestionsByExam } from "@/app/actions/question";
import { renderMathToHtml } from "@/lib/render-math";
import type { FullExamQuestion } from "@/types";

interface BankSoalListProps {
  initialExams: any /* eslint-disable-line @typescript-eslint/no-explicit-any */[]; // Data awal dari server
}

export default function BankSoalList({ initialExams }: BankSoalListProps) {
  const [search, setSearch] = useState("");
  const [previewExamId, setPreviewExamId] = useState<string | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<FullExamQuestion[]>([]);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [cloningExamId, setCloningExamId] = useState<string | null>(null);

  // Filter bank exams based on search text
  const filteredExams = initialExams.filter((exam) =>
    exam.mapel.toLowerCase().includes(search.toLowerCase())
  );

  // Fetch questions when preview is requested
  useEffect(() => {
    if (!previewExamId) {
// eslint-disable-next-line react-hooks/set-state-in-effect
      setPreviewQuestions([]);
      return;
    }

    const fetchPreview = async () => {
      setIsLoadingPreview(true);
      const qs = await getQuestionsByExam(previewExamId);
      setPreviewQuestions(qs);
      setIsLoadingPreview(false);
    };

    fetchPreview();
  }, [previewExamId]);

  return (
    <>
      {/* Kolom Pencarian */}
      <div className="mb-6">
        <div className="relative max-w-md">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <svg
              className="h-5 w-5 text-gray-400"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                clipRule="evenodd"
              />
            </svg>
          </div>
          <input
            type="text"
            className="block w-full rounded-md border-0 py-2.5 pl-10 pr-4 text-[var(--color-text)] ring-1 ring-inset ring-[var(--color-border)] placeholder:text-[var(--color-text-muted)] focus:ring-2 focus:ring-inset focus:ring-[var(--color-primary)] sm:text-sm sm:leading-6 bg-[var(--color-surface)]"
            placeholder="Cari mata pelajaran bank soal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Grid Bank Soal */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredExams.length === 0 ? (
          <div className="col-span-full py-12 text-center text-[var(--color-text-muted)]">
            {initialExams.length === 0
              ? "Belum ada bank soal yang tersedia. Hubungi Admin."
              : "Tidak ada bank soal yang cocok dengan pencarian Anda."}
          </div>
        ) : (
          filteredExams.map((exam) => (
            <Card key={exam.id} padding="md" className="flex flex-col">
              <div className="mb-4 flex-1">
                <span className="mb-2 inline-flex items-center rounded-md bg-[var(--color-accent-bg)] px-2 py-1 text-xs font-medium text-[var(--color-accent-fg)] ring-1 ring-inset ring-[var(--color-accent)]/30">
                  Master Soal
                </span>
                <h3 className="text-lg font-bold line-clamp-2">
                  {exam.mapel.replace("BANK SOAL: ", "")}
                </h3>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Dibuat pada:{" "}
                  {new Date(exam.created_at).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              </div>

              <div className="mt-auto flex flex-col gap-2 border-t border-[var(--color-border)] pt-4">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full flex justify-center items-center gap-2"
                  onClick={() => setPreviewExamId(exam.id)}
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4"
                  >
                    <path d="M10 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
                    <path
                      fillRule="evenodd"
                      d="M.664 10.59a1.651 1.651 0 010-1.186A10.004 10.004 0 0110 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0110 17c-4.257 0-7.893-2.66-9.336-6.41zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Pratinjau Soal
                </Button>

                <form
                  action={async () => {
                    setCloningExamId(exam.id);
                    await cloneBankSoal(exam.id);
                    // No need to set false because it redirects, 
                    // but we do it just in case of error
                    setCloningExamId(null);
                  }}
                >
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={cloningExamId === exam.id}
                    className="w-full flex justify-center items-center gap-2"
                  >
                    {cloningExamId === exam.id ? (
                      <span className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin"></span>
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="w-4 h-4"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-11.25a.75.75 0 00-1.5 0v2.5h-2.5a.75.75 0 000 1.5h2.5v2.5a.75.75 0 001.5 0v-2.5h2.5a.75.75 0 000-1.5h-2.5v-2.5z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                    {cloningExamId === exam.id ? "Memproses..." : "Gunakan Bank Ini"}
                  </Button>
                </form>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Modal Pratinjau */}
      {previewExamId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-[var(--color-surface)] w-full max-w-3xl max-h-[85vh] rounded-xl shadow-2xl flex flex-col border border-[var(--color-border)] animate-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-6 py-4">
              <h2 className="text-xl font-bold">Pratinjau Master Soal</h2>
              <button
                onClick={() => setPreviewExamId(null)}
                className="rounded-md p-2 hover:bg-[var(--color-surface-light)] text-[var(--color-text-muted)] transition-colors"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="w-5 h-5"
                >
                  <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
              {isLoadingPreview ? (
                <div className="flex flex-col items-center justify-center py-12 text-[var(--color-text-muted)]">
                  <div className="w-8 h-8 border-4 border-[var(--color-info)]/40 border-t-transparent rounded-full animate-spin mb-4"></div>
                  <p>Memuat daftar soal...</p>
                </div>
              ) : previewQuestions.length === 0 ? (
                <div className="text-center py-12 text-[var(--color-text-muted)]">
                  Bank ini belum memiliki soal.
                </div>
              ) : (
                previewQuestions.map((q, index) => (
                  <div key={q.id} className="border border-[var(--color-border)] rounded-lg p-5 shadow-sm bg-[var(--color-surface-light)]/30">
                    <div className="flex gap-4">
                      <div className="font-bold text-lg">{index + 1}.</div>
                      <div className="flex-1">
                        <div
                          className="whitespace-pre-wrap leading-relaxed mb-4 text-[var(--color-text)]"
                          dangerouslySetInnerHTML={{
                            __html: renderMathToHtml(q.teks_soal.replace(/(?<!<br\/>)<br\/>(?!<br\/>)/g, ' '), false)
                          }}
                        />
                        {q.gambar && (
                          <img
                            src={q.gambar}
                            alt="Soal"
                            className="max-h-64 object-contain mb-4 rounded border border-[var(--color-border)]"
                          />
                        )}
                        
                        {/* Render Options */}
                        <div className="space-y-2 mt-4">
                          {q.options?.map((opt) => (
                            <div
                              key={opt.id}
                              className={`flex items-start gap-3 p-3 rounded-lg border transition-all ${
                                opt.is_correct
                                  ? "border-[var(--color-success)]/50 bg-[var(--color-success-bg)] dark:bg-[var(--color-success-bg)] text-[var(--color-success-fg)] dark:text-[var(--color-success-fg)]"
                                  : "border-[var(--color-border)] bg-[var(--color-surface)]"
                              }`}
                            >
                              <div className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                                opt.is_correct 
                                  ? "border-[var(--color-success)]/40 bg-green-500 text-white" 
                                  : "border-gray-300 text-gray-500 dark:border-gray-600"
                              }`}>
                                {opt.is_correct && (
                                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3">
                                    <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                                  </svg>
                                )}
                              </div>
                              <div
                                className="flex-1 text-sm leading-relaxed"
                                dangerouslySetInnerHTML={{
                                  __html: renderMathToHtml(opt.teks_pilihan.replace(/(?<!<br\/>)<br\/>(?!<br\/>)/g, ' '), false)
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="border-t border-[var(--color-border)] px-6 py-4 flex justify-end gap-3 bg-[var(--color-surface-light)]/50 rounded-b-xl">
              <Button type="button" variant="secondary" onClick={() => setPreviewExamId(null)}>
                Tutup
              </Button>
              <form
                  action={async () => {
                    setCloningExamId(previewExamId);
                    await cloneBankSoal(previewExamId!);
                  }}
                >
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={cloningExamId === previewExamId || isLoadingPreview}
                    className="flex justify-center items-center gap-2"
                  >
                    {cloningExamId === previewExamId ? "Memproses..." : "Gunakan Bank Ini"}
                  </Button>
              </form>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
