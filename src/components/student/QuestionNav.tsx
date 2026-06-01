"use client";

interface QuestionNavProps {
  totalQuestions: number;
  currentIndex: number;
  answeredSet: Set<string>;
  doubtSet: Set<string>;
  questionIds: string[];
  onNavigate: (index: number) => void;
  disabled?: boolean;
}

export default function QuestionNav({
  totalQuestions,
  currentIndex,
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
        <div className="rounded-lg bg-emerald-500/10 p-2">
          <div className="font-bold text-emerald-400">{answeredCount}</div>
          <div className="text-[var(--color-text-muted)]">Dijawab</div>
        </div>
        <div className="rounded-lg bg-red-500/10 p-2">
          <div className="font-bold text-red-400">{unansweredCount}</div>
          <div className="text-[var(--color-text-muted)]">Belum</div>
        </div>
        <div className="rounded-lg bg-amber-500/10 p-2">
          <div className="font-bold text-amber-400">{doubtCount}</div>
          <div className="text-[var(--color-text-muted)]">Ragu</div>
        </div>
      </div>

      {/* Number Grid */}
      <div className="grid grid-cols-5 gap-2">
        {questionIds.map((qId, index) => {
          const isActive = index === currentIndex;
          const isAnswered = answeredSet.has(qId);
          const isDoubted = doubtSet.has(qId);

          let bgClass = "bg-[var(--color-surface)] text-[var(--color-text-muted)] border-[var(--color-border)]";
          if (isDoubted) {
            bgClass = "bg-amber-500/20 text-amber-300 border-amber-500/40";
          } else if (isAnswered) {
            bgClass = "bg-emerald-500/20 text-emerald-300 border-emerald-500/40";
          }

          if (isActive) {
            bgClass += " ring-2 ring-[var(--color-primary-light)] ring-offset-1 ring-offset-[var(--color-surface)]";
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
