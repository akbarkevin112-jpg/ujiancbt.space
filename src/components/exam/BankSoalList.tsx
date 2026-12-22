/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useEffect } from "react";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import Modal from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import QuestionBody, { questionTypeLabel } from "@/components/question/QuestionBody";
import { cloneBankSoal } from "@/app/actions/exam";
import { getQuestionsByExam } from "@/app/actions/question";
import { renderMathToHtml } from "@/lib/render-math";
import { EXAM_CATEGORY_LABELS, type Exam, type FullExamQuestion } from "@/types";

interface BankSoalListProps {
  initialExams: Exam[]; // Data awal dari server
}

function bankTitle(exam: Exam) {
  return exam.mapel.replace("BANK SOAL: ", "");
}

function formatDate(value?: string | null) {
  if (!value) return null;
  return new Date(value).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export default function BankSoalList({ initialExams }: BankSoalListProps) {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [previewExamId, setPreviewExamId] = useState<string | null>(null);
  const [previewQuestions, setPreviewQuestions] = useState<FullExamQuestion[]>([]);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [cloningExamId, setCloningExamId] = useState<string | null>(null);

  const query = search.trim().toLowerCase();
  const filteredExams = initialExams.filter((exam) => exam.mapel.toLowerCase().includes(query));
  const previewExam = initialExams.find((exam) => exam.id === previewExamId) ?? null;

  // Muat soal saat pratinjau dibuka.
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

  // Berhasil = server mengalihkan ke ujian baru; yang kembali ke sini hanya galat.
  const applyBank = async (examId: string) => {
    setCloningExamId(examId);
    const res = await cloneBankSoal(examId);
    if (res?.error) toast.error(res.error);
    setCloningExamId(null);
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="relative w-full max-w-[340px]">
          <span className="sr-only">Cari bank soal</span>
          <Icon
            name="search"
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari mata pelajaran"
            className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] pl-10 pr-3 text-[15px] outline-none placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-primary-light)]"
          />
        </label>
        <span className="text-sm text-[var(--color-text-muted)]">
          {query ? `${filteredExams.length} dari ${initialExams.length}` : initialExams.length} bank soal tersedia
        </span>
      </div>

      {filteredExams.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border-light)] px-6 py-12 text-center text-[var(--color-text-muted)]">
          {initialExams.length === 0
            ? "Belum ada bank soal. Bank soal dibuat oleh admin sekolah, lalu bisa dipakai semua guru."
            : "Tidak ada bank soal yang cocok dengan pencarian."}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredExams.map((exam) => {
            const kategori = exam.kategori ? EXAM_CATEGORY_LABELS[exam.kategori]?.full : null;
            const date = formatDate(exam.updated_at ?? exam.created_at);
            const cloning = cloningExamId === exam.id;
            return (
              <article
                key={exam.id}
                className="flex min-w-0 flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)] p-5"
              >
                <span className="w-fit rounded-[5px] border border-[var(--color-border-light)] px-2 py-px text-[13px] text-[var(--color-text-muted)]">
                  {kategori ?? "Bank soal"}
                </span>
                <div className="min-w-0">
                  <h3 className="line-clamp-2 text-lg font-semibold">{bankTitle(exam)}</h3>
                  {date && <p className="mt-1 text-sm text-[var(--color-text-muted)]">Dari admin sekolah · {date}</p>}
                </div>
                <div className="mt-auto flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-3">
                  <Button
                    type="button"
                    size="sm"
                    loading={cloning}
                    disabled={Boolean(cloningExamId)}
                    onClick={() => void applyBank(exam.id)}
                  >
                    {cloning ? "Memproses…" : "Gunakan bank ini"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    icon={<Icon name="eye" size={16} />}
                    onClick={() => setPreviewExamId(exam.id)}
                  >
                    Pratinjau soal
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={previewExamId !== null}
        onClose={() => setPreviewExamId(null)}
        size="lg"
        title={previewExam ? bankTitle(previewExam) : "Pratinjau bank soal"}
        description={
          isLoadingPreview || previewQuestions.length === 0
            ? undefined
            : `${previewQuestions.length} soal. Kunci jawaban ditandai di setiap soal.`
        }
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setPreviewExamId(null)}>
              Tutup
            </Button>
            <Button
              type="button"
              loading={cloningExamId === previewExamId}
              disabled={isLoadingPreview || Boolean(cloningExamId)}
              onClick={() => previewExamId && void applyBank(previewExamId)}
            >
              Gunakan bank ini
            </Button>
          </>
        }
      >
        <div className="max-h-[60vh] overflow-y-auto pr-1">
          {isLoadingPreview ? (
            <p className="py-10 text-center text-[var(--color-text-muted)]">Memuat daftar soal…</p>
          ) : previewQuestions.length === 0 ? (
            <p className="py-10 text-center text-[var(--color-text-muted)]">Bank ini belum memiliki soal.</p>
          ) : (
            <ol className="space-y-5">
              {previewQuestions.map((q, index) => (
                <li key={q.id} className="border-t border-[var(--color-border)] pt-4 first:border-t-0 first:pt-0">
                  <div className="mb-1.5 flex items-baseline gap-2.5">
                    <span className="text-lg font-semibold tabular-nums">{index + 1}.</span>
                    <span className="text-[13px] text-[var(--color-text-muted)]">{questionTypeLabel(q.jenis_soal)}</span>
                  </div>
                  <div
                    className="whitespace-pre-wrap leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: renderMathToHtml(q.teks_soal.replace(/(?<!<br\/>)<br\/>(?!<br\/>)/g, " "), false),
                    }}
                  />
                  {q.gambar && (
                    <img
                      src={q.gambar}
                      alt={`Gambar soal ${index + 1}`}
                      className="mt-3 max-h-64 rounded-md border border-[var(--color-border)] bg-white object-contain"
                    />
                  )}
                  <QuestionBody question={q} />
                </li>
              ))}
            </ol>
          )}
        </div>
      </Modal>
    </>
  );
}
