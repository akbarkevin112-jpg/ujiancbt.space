"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatPoin } from "@/lib/utils";
import { renderMathToHtml } from "@/lib/render-math";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";

interface GradeQuestion {
  id: string;
  teks_soal: string;
  bobot: number;
}

interface GradeAnswer {
  question_id: string;
  jawaban_teks?: string | null;
  nilai_diperoleh?: number | null;
}

interface StudentGradeDetailProps {
  examId: string;
  sessionId: string;
  questions: GradeQuestion[];
  answers: GradeAnswer[];
  /** "/admin/exams" (default) atau "/teacher/exams". */
  basePath?: string;
  student: { nama: string; kelas: string; score: number | null };
  /** Nomor soal essay di ujian (urut tampilan); default 1..N. */
  questionNumbers?: Record<string, number>;
  prevHref?: string | null;
  next?: { href: string; nama: string } | null;
}

const firstName = (nama: string) => nama.trim().split(/\s+/)[0] ?? nama;

export default function StudentGradeDetail({
  examId,
  sessionId,
  questions,
  answers,
  basePath = "/admin/exams",
  student,
  questionNumbers,
  prevHref,
  next,
}: StudentGradeDetailProps) {
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState<"next" | "stay" | null>(null);
  const [grades, setGrades] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    answers.forEach((a) => {
      if (a.nilai_diperoleh !== null && a.nilai_diperoleh !== undefined) initial[a.question_id] = a.nilai_diperoleh;
    });
    return initial;
  });

  const listHref = `${basePath}/${examId}/grade`;
  const answerOf = (qid: string) => answers.find((a) => a.question_id === qid);
  const answeredCount = questions.filter((q) => (answerOf(q.id)?.jawaban_teks ?? "").trim() !== "").length;
  const missing = questions.filter((q) => grades[q.id] === undefined).length;

  const handleGradeChange = (questionId: string, value: string, maxBobot: number) => {
    if (value === "") {
      setGrades((prev) => {
        const nextGrades = { ...prev };
        delete nextGrades[questionId];
        return nextGrades;
      });
      return;
    }
    const numValue = Number(value);
    if (isNaN(numValue) || numValue < 0 || numValue > maxBobot) return;
    setGrades((prev) => ({ ...prev, [questionId]: numValue }));
  };

  const save = async (mode: "next" | "stay") => {
    if (missing > 0) {
      toast.error(`Isi nilai ${missing} soal lagi sebelum menyimpan.`);
      return;
    }
    setSaving(mode);
    try {
      const payload = Object.entries(grades).map(([question_id, nilai]) => ({ question_id, nilai }));
      const res = await fetch(`/api/exams/${examId}/grade/${sessionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grades: payload }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Gagal menyimpan nilai");
      }
      toast.success(`Nilai ${firstName(student.nama)} tersimpan dan dihitung ulang.`);
      if (mode === "next") {
        router.push(next?.href ?? listHref);
      }
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan nilai");
    } finally {
      setSaving(null);
    }
  };

  const navBtn =
    "focus-ring inline-flex h-[34px] w-[34px] items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]";

  return (
    <div className="min-w-0">
      <section className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-border)] px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold">{student.nama}</h2>
            <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">
              {student.kelas} · essay {answeredCount} dari {questions.length} diisi
              {student.score !== null && ` · nilai sementara ${student.score}`}
            </p>
          </div>
          <div className="flex gap-2">
            {prevHref ? (
              <Link href={prevHref} aria-label="Siswa sebelumnya" className={navBtn}>
                <Icon name="chevl" size={16} />
              </Link>
            ) : (
              <span aria-hidden="true" className={`${navBtn} opacity-40`}>
                <Icon name="chevl" size={16} />
              </span>
            )}
            {next ? (
              <Link href={next.href} aria-label="Siswa berikutnya" className={navBtn}>
                <Icon name="chevr" size={16} />
              </Link>
            ) : (
              <span aria-hidden="true" className={`${navBtn} opacity-40`}>
                <Icon name="chevr" size={16} />
              </span>
            )}
          </div>
        </div>

        {questions.map((q, index) => {
          const text = (answerOf(q.id)?.jawaban_teks ?? "").trim();
          const currentGrade = grades[q.id] !== undefined ? String(grades[q.id]) : "";
          const inputId = `nilai-${q.id}`;
          return (
            <div
              key={q.id}
              className="grid gap-x-6 gap-y-3 border-b border-[var(--color-border)] px-6 py-5 last:border-0 md:grid-cols-[minmax(0,1fr)_160px]"
            >
              <div className="min-w-0">
                <p className="text-sm text-[var(--color-text-muted)]">Soal {questionNumbers?.[q.id] ?? index + 1}</p>
                <div
                  className="mb-2.5 mt-1 whitespace-pre-wrap text-[17px] font-medium leading-relaxed"
                  dangerouslySetInnerHTML={{
                    __html: renderMathToHtml(q.teks_soal.replace(/(?<!<br\/>)<br\/>(?!<br\/>)/g, " "), false),
                  }}
                />
                {text ? (
                  <div className="whitespace-pre-wrap rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-hover)] px-4 py-3.5 text-[15px] leading-7">
                    {text}
                  </div>
                ) : (
                  <p className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-light)] px-4 py-3 text-[15px] text-[var(--color-text-muted)]">
                    Tidak menjawab
                  </p>
                )}
              </div>
              <div className="md:pt-6">
                <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium">
                  Nilai
                </label>
                <span className="flex items-center gap-2">
                  <input
                    id={inputId}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max={q.bobot}
                    step="0.1"
                    value={currentGrade}
                    onChange={(e) => handleGradeChange(q.id, e.target.value, q.bobot)}
                    onWheel={(e) => e.currentTarget.blur()}
                    placeholder={`0–${formatPoin(q.bobot)}`}
                    className="focus-ring h-10 w-20 rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 text-center text-[17px] font-semibold tabular-nums"
                  />
                  <span className="whitespace-nowrap text-[var(--color-text-muted)]">/ {formatPoin(q.bobot)}</span>
                </span>
                {!text && grades[q.id] === undefined && (
                  <button
                    type="button"
                    onClick={() => setGrades((prev) => ({ ...prev, [q.id]: 0 }))}
                    className="mt-1.5 text-sm font-medium text-[var(--color-primary-light)] hover:underline"
                  >
                    Isi 0
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      <div className="sticky bottom-3 z-20 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-5 py-3.5 shadow-[0_-4px_16px_rgba(20,27,56,0.06)]">
        <span className="inline-flex min-w-0 items-center gap-2 text-sm text-[var(--color-text-muted)]" aria-live="polite">
          <span
            aria-hidden="true"
            className={`h-2 w-2 shrink-0 rounded-full ${missing > 0 ? "bg-[var(--color-danger)]" : "bg-[var(--color-primary)]"}`}
          />
          {missing > 0
            ? `Isi nilai ${missing} soal lagi`
            : `Nilai ${firstName(student.nama)} dihitung ulang setelah disimpan`}
        </span>
        <div className="flex flex-wrap gap-2.5">
          {next && (
            <Button variant="secondary" onClick={() => save("stay")} loading={saving === "stay"} disabled={saving !== null}>
              Simpan saja
            </Button>
          )}
          <Button onClick={() => save("next")} loading={saving === "next"} disabled={saving !== null}>
            {next ? `Simpan & lanjut ke ${firstName(next.nama)}` : "Simpan nilai"}
          </Button>
        </div>
      </div>
    </div>
  );
}
