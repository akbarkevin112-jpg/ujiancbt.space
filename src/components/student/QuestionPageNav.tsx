"use client";

interface QuestionPageNavProps {
  isFirstPage: boolean;
  isLastPage: boolean;
  onPrev: () => void;
  onNext: () => void;
  onOpenReview: () => void;
  disabled?: boolean;
}

/** Navigasi Sebelumnya/Selanjutnya/Pratinjau di level HALAMAN (bisa memuat >1 soal). */
export default function QuestionPageNav({
  isFirstPage,
  isLastPage,
  onPrev,
  onNext,
  onOpenReview,
  disabled = false,
}: QuestionPageNavProps) {
  return (
    <div className="mt-2 flex items-center justify-between border-t border-[var(--color-border)] pt-4">
      <button
        onClick={onPrev}
        disabled={disabled || isFirstPage}
        className="flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface)] disabled:opacity-30"
      >
        ← Sebelumnya
      </button>

      {isLastPage ? (
        <button
          onClick={onOpenReview}
          disabled={disabled}
          className="flex items-center gap-2 rounded-lg border border-[var(--color-accent)]/50 bg-[var(--color-accent-bg)] px-4 py-2 text-sm font-semibold text-[var(--color-accent-fg)] transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-bg)] disabled:opacity-30"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
            <path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
            <path fillRule="evenodd" d="M.664 10.59a1.651 1.651 0 0 1 0-1.186A10.004 10.004 0 0 1 10 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0 1 10 17c-4.257 0-7.893-2.66-9.336-6.41ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" clipRule="evenodd" />
          </svg>
          Pratinjau Jawaban
        </button>
      ) : (
        <button
          onClick={onNext}
          disabled={disabled}
          className="flex items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-2 text-sm font-semibold transition-colors hover:bg-[var(--color-surface)] disabled:opacity-30"
        >
          Selanjutnya →
        </button>
      )}
    </div>
  );
}
