"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { autoDistributeScores, deleteQuestion } from "@/app/actions/question";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import type { Exam, FullExamQuestion, QuestionType } from "@/types";

interface QuestionListProps {
  questions: FullExamQuestion[];
  exam: Exam;
  basePath: string;
}

type QuestionFilter = QuestionType | "all";

const questionTypeMeta: Record<QuestionType, { label: string; short: string; tone: "info" | "success" | "warning" | "purple" | "neutral" }> = {
  pilihan_ganda: { label: "Pilihan Ganda", short: "PG", tone: "info" },
  ganda_kompleks: { label: "Ganda Kompleks", short: "GK", tone: "purple" },
  essay: { label: "Essay", short: "ESS", tone: "warning" },
  benar_salah: { label: "Benar / Salah", short: "B/S", tone: "neutral" },
  isian_singkat: { label: "Isian Singkat", short: "IS", tone: "success" },
  menjodohkan: { label: "Menjodohkan", short: "MJD", tone: "purple" },
};

const filterOptions: Array<{ value: QuestionFilter; label: string }> = [
  { value: "all", label: "Semua Jenis" },
  { value: "pilihan_ganda", label: "Pilihan Ganda" },
  { value: "ganda_kompleks", label: "Ganda Kompleks" },
  { value: "essay", label: "Essay" },
  { value: "benar_salah", label: "Benar / Salah" },
  { value: "isian_singkat", label: "Isian Singkat" },
  { value: "menjodohkan", label: "Menjodohkan" },
];

function stripText(value: string) {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getScoreTone(totalBobot: number) {
  if (totalBobot === 100) return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";
  if (totalBobot < 100) return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  return "border-red-500/30 bg-red-500/10 text-red-300";
}

function getKeyStatus(question: FullExamQuestion) {
  if (question.jenis_soal === "essay") {
    return { label: "Manual", tone: "border-amber-500/30 bg-amber-500/10 text-amber-300" };
  }

  const correctCount = question.options?.filter((option) => option.is_correct).length ?? 0;
  if (correctCount > 0) {
    return { label: `${correctCount} kunci`, tone: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" };
  }

  return { label: "Belum ada kunci", tone: "border-red-500/30 bg-red-500/10 text-red-300" };
}

function countByType(questions: FullExamQuestion[], type: QuestionType) {
  return questions.filter((question) => question.jenis_soal === type).length;
}

export default function QuestionList({ questions, exam, basePath }: QuestionListProps) {
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeType, setActiveType] = useState<QuestionFilter>("all");
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);

  const totalBobot = questions.reduce((sum, question) => sum + question.bobot, 0);
  const manualCount = countByType(questions, "essay");
  const keyedCount = questions.filter((question) =>
    question.jenis_soal === "essay" || question.options?.some((option) => option.is_correct)
  ).length;

  const filteredQuestions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return questions.filter((question) => {
      const matchesType = activeType === "all" || question.jenis_soal === activeType;
      if (!matchesType) return false;
      if (!normalizedQuery) return true;

      const text = stripText(question.teks_soal).toLowerCase();
      const options = (question.options || [])
        .map((option) => option.teks_pilihan)
        .join(" ")
        .toLowerCase();

      return text.includes(normalizedQuery) || options.includes(normalizedQuery);
    });
  }, [activeType, query, questions]);

  async function handleDelete(id: string) {
    if (!window.confirm("Apakah Anda yakin ingin menghapus soal ini?")) return;
    setIsProcessing(`del-${id}`);
    await deleteQuestion(id, exam.id);
    setIsProcessing(null);
  }

  async function handleAutoDistribute() {
    if (!window.confirm("Bobot semua soal akan diubah agar total menjadi 100. Lanjutkan?")) return;
    setIsProcessing("auto-dist");
    const result = await autoDistributeScores(exam.id);
    if (result?.error) {
      alert(result.error);
    }
    setIsProcessing(null);
  }

  return (
    <div className="space-y-5">
      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Total Soal" value={questions.length} />
        <MetricCard label="Total Bobot" value={totalBobot} tone={getScoreTone(totalBobot)} />
        <MetricCard label="Kunci Siap" value={`${keyedCount}/${questions.length}`} />
        <MetricCard label="Perlu Manual" value={manualCount} />
      </section>

      <section className="sticky top-0 z-20 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 shadow-lg shadow-black/5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px] xl:w-[560px]">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari teks soal atau opsi..."
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-muted)]/60 focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            />
            <select
              value={activeType}
              onChange={(event) => setActiveType(event.target.value as QuestionFilter)}
              className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm font-semibold text-[var(--color-text)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
            >
              {filterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="secondary"
              onClick={handleAutoDistribute}
              disabled={isProcessing === "auto-dist" || questions.length === 0}
              loading={isProcessing === "auto-dist"}
            >
              Set Total 100
            </Button>
            <Link href={`${basePath}/questions/import`} className="inline-flex">
              <Button type="button" variant="secondary" className="w-full">
                Import Soal
              </Button>
            </Link>
            <Link href={`${basePath}/questions/create`} className="inline-flex">
              <Button type="button" className="w-full">
                Buat Soal
              </Button>
            </Link>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--color-text-muted)]">
          <span>Menampilkan {filteredQuestions.length} dari {questions.length} soal</span>
          <span className="text-[var(--color-border)]">/</span>
          <span>PG {countByType(questions, "pilihan_ganda")}</span>
          <span>GK {countByType(questions, "ganda_kompleks")}</span>
          <span>Essay {manualCount}</span>
        </div>
      </section>

      {questions.length === 0 ? (
        <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)]">
          <EmptyState
            title="Belum ada soal"
            description="Mulai dari buat soal manual atau import bank soal dari dokumen."
            action={
              <div className="flex flex-col gap-2 sm:flex-row">
                <Link href={`${basePath}/questions/create`}>
                  <Button type="button">Buat Soal</Button>
                </Link>
                <Link href={`${basePath}/questions/import`}>
                  <Button type="button" variant="secondary">Import Soal</Button>
                </Link>
              </div>
            }
          />
        </section>
      ) : filteredQuestions.length === 0 ? (
        <section className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)]">
          <EmptyState
            title="Tidak ada soal yang cocok"
            description="Ubah kata kunci pencarian atau filter jenis soal."
          />
        </section>
      ) : (
        <section className="space-y-3">
          {filteredQuestions.map((question) => {
            const originalIndex = questions.findIndex((item) => item.id === question.id);
            const meta = questionTypeMeta[question.jenis_soal] ?? questionTypeMeta.pilihan_ganda;
            const keyStatus = getKeyStatus(question);
            const isExpanded = expandedQuestionId === question.id;
            const plainText = stripText(question.teks_soal);

            return (
              <article
                key={question.id}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 transition-colors hover:border-[var(--color-primary-light)]/60"
              >
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="min-w-0">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-[var(--color-surface)] px-2 text-xs font-bold text-[var(--color-text)]">
                        {originalIndex + 1}
                      </span>
                      <Badge variant={meta.tone}>{meta.short}</Badge>
                      <span className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)]">
                        {question.bobot} poin
                      </span>
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${keyStatus.tone}`}>
                        {keyStatus.label}
                      </span>
                      {question.terikat_sebelumnya && (
                        <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-300">
                          Terikat
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-[var(--color-text)]">
                      {meta.label}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-[var(--color-text-muted)]">
                      {plainText || "Soal tanpa teks"}
                    </p>

                    {question.gambar && (
                      <div className="mt-3 inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-text-muted)]">
                        Ada gambar pendukung
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-start gap-2 lg:justify-end">
                    {question.jenis_soal !== "essay" && question.options && question.options.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedQuestionId(isExpanded ? null : question.id)}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
                      >
                        {isExpanded ? "Tutup Opsi" : `${question.options.length} Opsi`}
                      </button>
                    )}
                    <Link
                      href={`${basePath}/questions/${question.id}/edit`}
                      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs font-semibold transition-colors hover:border-[var(--color-primary-light)] hover:text-[var(--color-text)]"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(question.id)}
                      disabled={isProcessing === `del-${question.id}`}
                      className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/15 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isProcessing === `del-${question.id}` ? "Menghapus..." : "Hapus"}
                    </button>
                  </div>
                </div>

                {isExpanded && question.jenis_soal !== "essay" && question.options && question.options.length > 0 && (
                  <div className="mt-4 grid gap-2 border-t border-[var(--color-border)] pt-4 md:grid-cols-2">
                    {question.options.map((option, optionIndex) => {
                      const letter = String.fromCharCode(65 + optionIndex);
                      return (
                        <div
                          key={option.id || optionIndex}
                          className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${
                            option.is_correct
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]"
                          }`}
                        >
                          <span className="font-bold">{letter}</span>
                          <span className="min-w-0 flex-1">{option.teks_pilihan}</span>
                          {option.is_correct && <span className="shrink-0 text-xs font-bold">Kunci</span>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: string;
}) {
  return (
    <div className={`rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 ${tone ?? ""}`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
        {label}
      </p>
      <p className="mt-2 text-2xl font-bold">{value}</p>
    </div>
  );
}
