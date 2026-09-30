"use client";

interface QuestionNavProps {
  totalQuestions: number;
  /** Indeks soal (0-based) yang sedang tampil di halaman aktif — bisa >1 bila soal per halaman >1. */
  activeIndices: Set<number>;
  answeredSet: Set<string>;
  doubtSet: Set<string>;
  questionIds: string[];
  onNavigate: (index: number) => void;
  disabled?: boolean;
}

export default function QuestionNav({
  totalQuestions,
  activeIndices,
  answeredSet,
  doubtSet,
  questionIds,
  onNavigate,
  disabled = false,
}: QuestionNavProps) {
  const answeredCount = answeredSet.size;
  const doubtCount = doubtSet.size;
  const unansweredCount = totalQuestions - answeredCount;

  return (
    <div className="flex flex-col gap-4">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-lg bg-[var(--color-success-bg)] p-2">
          <div className="font-bold text-[var(--color-success-fg)]">{answeredCount}</div>
          <div className="text-[var(--color-text-muted)]">Dijawab</div>
        </div>
        <div className="rounded-lg bg-[var(--color-danger-bg)] p-2">
          <div className="font-bold text-[var(--color-danger-fg)]">{unansweredCount}</div>
          <div className="text-[var(--color-text-muted)]">Belum</div>
        </div>
        <div className="rounded-lg bg-[var(--color-warning-bg)] p-2">
          <div className="font-bold text-[var(--color-warning-fg)]">{doubtCount}</div>
          <div className="text-[var(--color-text-muted)]">Ragu</div>
        </div>
      </div>

      {/* Number Grid */}
      <div className="grid grid-cols-5 gap-2">
        {questionIds.map((qId, index) => {
          const isActive = activeIndices.has(index);
          const isAnswered = answeredSet.has(qId);
          const isDoubted = doubtSet.has(qId);

          // Belum dijawab -> merah; dijawab -> hijau; ragu -> kuning.
          let bgClass = "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)] border-[var(--color-danger)]/40";
          if (isDoubted) {
            bgClass = "bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)] border-[var(--color-warning)]/40";
          } else if (isAnswered) {
            bgClass = "bg-[var(--color-success-bg)] text-[var(--color-success-fg)] border-[var(--color-success)]/40";
          }

          if (isActive) {
            bgClass += " ring-2 ring-[var(--color-accent-light)] ring-offset-1 ring-offset-[var(--color-surface)]";
          }

          return (
            <button
              key={qId}
              onClick={() => onNavigate(index)}
              disabled={disabled}
              className={`flex h-9 w-full items-center justify-center rounded-lg border text-sm font-semibold transition-all hover:brightness-125 ${bgClass}`}
            >
              {index + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
