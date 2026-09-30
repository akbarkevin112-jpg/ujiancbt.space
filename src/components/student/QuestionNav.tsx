"use client";

interface QuestionNavProps {
  totalQuestions: number;
  /** Soal dikelompokkan per halaman (bisa >1 soal/halaman); tiap entri = daftar indeks soal (0-based) di halaman itu. */
  pages: number[][];
  currentPageIndex: number;
  answeredSet: Set<string>;
  doubtSet: Set<string>;
  questionIds: string[];
  onNavigate: (index: number) => void;
  disabled?: boolean;
}

export default function QuestionNav({
  totalQuestions,
  pages,
  currentPageIndex,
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

      {/* Kelompok per halaman: halaman dengan >1 soal diberi bingkai + label
          rentang nomor (mis. "Soal 1–5"), supaya kelihatan jelas soal mana
          yang digabung jadi satu halaman. Halaman 1 soal tampil polos. */}
      <div className="flex flex-col gap-2">
        {pages.map((page, pageIdx) => {
          const isGrouped = page.length > 1;
          const isCurrentPage = pageIdx === currentPageIndex;
          const rangeLabel = isGrouped ? `${page[0] + 1}–${page[page.length - 1] + 1}` : null;

          return (
            <div
              key={pageIdx}
              className={
                isGrouped
                  ? `rounded-lg border p-2 transition-colors ${
                      isCurrentPage
                        ? "border-[var(--color-accent-light)] bg-[var(--color-accent-bg)]/30"
                        : "border-[var(--color-border)]"
                    }`
                  : undefined
              }
            >
              {isGrouped && (
                <p className="mb-1.5 px-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--color-text-muted)]">
                  Halaman {pageIdx + 1} · Soal {rangeLabel}
                </p>
              )}
              <div className="grid grid-cols-5 gap-2">
                {page.map((index) => {
                  const qId = questionIds[index];
                  const isAnswered = answeredSet.has(qId);
                  const isDoubted = doubtSet.has(qId);

                  // Belum dijawab -> merah; dijawab -> hijau; ragu -> kuning.
                  let bgClass = "bg-[var(--color-danger-bg)] text-[var(--color-danger-fg)] border-[var(--color-danger)]/40";
                  if (isDoubted) {
                    bgClass = "bg-[var(--color-warning-bg)] text-[var(--color-warning-fg)] border-[var(--color-warning)]/40";
                  } else if (isAnswered) {
                    bgClass = "bg-[var(--color-success-bg)] text-[var(--color-success-fg)] border-[var(--color-success)]/40";
                  }

                  if (isCurrentPage) {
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
        })}
      </div>
    </div>
  );
}
