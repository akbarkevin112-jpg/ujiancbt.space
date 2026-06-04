"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatPoin } from "@/lib/utils";
import { renderMathToHtml } from "@/lib/render-math";

interface StudentGradeDetailProps {
  examId: string;
  sessionId: string;
  questions: any /* eslint-disable-line @typescript-eslint/no-explicit-any */[];
  answers: any /* eslint-disable-line @typescript-eslint/no-explicit-any */[];
}

export default function StudentGradeDetail({ examId, sessionId, questions, answers }: StudentGradeDetailProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [grades, setGrades] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    answers.forEach(a => {
      if (a.nilai_diperoleh !== null) {
        initial[a.question_id] = a.nilai_diperoleh;
      }
    });
    return initial;
  });

  const handleGradeChange = (questionId: string, value: string, maxBobot: number) => {
    const numValue = Number(value);
    if (isNaN(numValue) || numValue < 0) return;
    if (numValue > maxBobot) return; // Prevent exceeding max weight

    setGrades(prev => ({
      ...prev,
      [questionId]: numValue
    }));
  };

  const handleSaveAll = async () => {
    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      // Validasi semua terjawab
      const allGraded = questions.every(q => grades[q.id] !== undefined);
      if (!allGraded) {
        throw new Error("Mohon isi nilai untuk semua soal essay sebelum menyimpan.");
      }

      // Convert grades object to array for API
      const payload = Object.entries(grades).map(([question_id, nilai]) => ({
        question_id,
        nilai
      }));

      const res = await fetch(`/api/exams/${examId}/grade/${sessionId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grades: payload }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Gagal menyimpan nilai");
      }

      // Redirect back to grade list
      router.push(`/admin/exams/${examId}/grade`);
      router.refresh();
      
    } catch (err: any /* eslint-disable-line @typescript-eslint/no-explicit-any */) {
      setErrorMsg(err.message);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-fg)]">
          {errorMsg}
        </div>
      )}

      {questions.map((q, index) => {
        const answer = answers.find(a => a.question_id === q.id);
        const textAnswer = answer?.jawaban_teks || "— Tidak menjawab —";
        const currentGrade = grades[q.id] !== undefined ? grades[q.id].toString() : "";

        return (
          <div key={q.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="flex-1">
                <h3 className="font-semibold text-sm mb-2 flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--color-surface)] border border-[var(--color-border)] text-xs font-bold text-[var(--color-text-muted)]">
                    {index + 1}
                  </span>
                  Soal Essay (Bobot Max: {formatPoin(q.bobot)})
                </h3>
                <div 
                  className="text-sm whitespace-pre-wrap mb-4 text-[var(--color-text)]"
                  dangerouslySetInnerHTML={{ __html: renderMathToHtml(q.teks_soal.replace(/(?<!<br\/>)<br\/>(?!<br\/>)/g, ' '), false) }}
                />
                
                <div className="bg-[var(--color-surface)] border border-[var(--color-border)] p-4 rounded-lg mt-2">
                  <span className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-2 block">Jawaban Siswa:</span>
                  <p className="text-sm whitespace-pre-wrap text-[var(--color-success-fg)] font-mono">{textAnswer}</p>
                </div>
              </div>

              <div className="w-full md:w-48 shrink-0 bg-[var(--color-surface)] border border-[var(--color-border)] p-4 rounded-lg">
                <label className="block text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                  Beri Nilai (0 - {formatPoin(q.bobot)}):
                </label>
                <input
                  type="number"
                  min="0"
                  max={q.bobot}
                  step="0.1"
                  value={currentGrade}
                  onChange={(e) => handleGradeChange(q.id, e.target.value, q.bobot)}
                  onWheel={(e) => e.currentTarget.blur()}
                  className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2 text-lg font-bold text-center text-[var(--color-success-fg)] outline-none focus:border-[var(--color-primary-light)] focus:ring-1 focus:ring-[var(--color-primary-light)]"
                  placeholder="Nilai..."
                />
              </div>
            </div>
          </div>
        );
      })}

      <div className="flex items-center gap-4 border-t border-[var(--color-border)] pt-6 mt-8">
        <button
          onClick={handleSaveAll}
          disabled={isSubmitting}
          className="rounded-lg bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-primary-light)] disabled:opacity-50"
        >
          {isSubmitting ? "Menyimpan..." : "Simpan Nilai & Kalkulasi Ulang"}
        </button>
        <Link
          href={`/admin/exams/${examId}/grade`}
          className="text-sm font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
        >
          Batal
        </Link>
      </div>
    </div>
  );
}
