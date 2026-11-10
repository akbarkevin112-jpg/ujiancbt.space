/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import { canWatch, tutorialEmbedUrl, tutorialUrl, type Tutorial } from "@/lib/tutorials";

/**
 * Kartu video: gambar poster dulu, pemutar YouTube baru dimuat saat diklik supaya
 * halaman tetap ringan dan tidak ada permintaan ke YouTube sebelum video diputar.
 */
export default function TutorialCard({ tutorial }: { tutorial: Tutorial }) {
  const [playing, setPlaying] = useState(false);
  const watchable = canWatch(tutorial);

  return (
    <article id={tutorial.id} className="flex scroll-mt-24 flex-col overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] shadow-token-sm">
      <div className="relative aspect-video bg-[var(--color-surface)]">
        {playing ? (
          <iframe
            src={tutorialEmbedUrl(tutorial)}
            title={tutorial.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <>
            <img src={`/panduan/${tutorial.id}.jpg`} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            {watchable ? (
              <button
                type="button"
                onClick={() => setPlaying(true)}
                aria-label={`Putar video ${tutorial.title}`}
                className="group absolute inset-0 flex items-center justify-center bg-black/10 transition-colors hover:bg-black/30"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-brand text-white shadow-token-md transition-transform group-hover:scale-110">
                  <svg viewBox="0 0 20 20" fill="currentColor" className="ml-0.5 h-6 w-6" aria-hidden="true">
                    <path d="M6.3 2.84A1.5 1.5 0 0 0 4 4.11v11.78a1.5 1.5 0 0 0 2.3 1.27l9.34-5.89a1.5 1.5 0 0 0 0-2.54L6.3 2.84Z" />
                  </svg>
                </span>
              </button>
            ) : (
              <span className="absolute inset-0 flex items-center justify-center bg-black/55">
                <span className="rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">Segera tersedia</span>
              </span>
            )}
            <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-xs font-semibold text-white">{tutorial.duration}</span>
          </>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-sm font-bold leading-snug">{tutorial.title}</h3>
        <p className="mt-1 flex-1 text-xs leading-relaxed text-[var(--color-text-muted)]">{tutorial.summary}</p>
        {watchable && (
          <a href={tutorialUrl(tutorial)} target="_blank" rel="noopener noreferrer" className="mt-3 text-xs font-semibold text-[var(--color-primary-light)] hover:underline">
            Buka di YouTube →
          </a>
        )}
      </div>
    </article>
  );
}
