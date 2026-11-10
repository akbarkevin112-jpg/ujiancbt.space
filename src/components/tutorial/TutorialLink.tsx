import { canWatch, getTutorial, tutorialUrl, type TutorialId } from "@/lib/tutorials";

/** Tautan kecil ke video terkait. Tidak tampil selama videonya belum bisa ditonton. */
export default function TutorialLink({ id, label = "Tonton panduan" }: { id: TutorialId; label?: string }) {
  const tutorial = getTutorial(id);
  if (!canWatch(tutorial)) return null;

  return (
    <a
      href={tutorialUrl(tutorial)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-primary-light)] hover:underline"
    >
      <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path fillRule="evenodd" d="M2 10a8 8 0 1 1 16 0 8 8 0 0 1-16 0Zm6.39-2.91A.75.75 0 0 0 7.25 7.75v4.5a.75.75 0 0 0 1.14.66l3.75-2.25a.75.75 0 0 0 0-1.3L8.39 7.09Z" clipRule="evenodd" />
      </svg>
      {label} ({tutorial.duration})
    </a>
  );
}
