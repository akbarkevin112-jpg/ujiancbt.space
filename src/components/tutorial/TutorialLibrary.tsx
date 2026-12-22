/* eslint-disable @next/next/no-img-element */
"use client";

import { useState } from "react";
import Icon from "@/components/ui/icon";
import Modal from "@/components/ui/modal";
import {
  TUTORIAL_GROUPS,
  canWatch,
  durationSeconds,
  tutorialEmbedUrl,
  tutorialUrl,
  tutorialsInGroup,
  type Tutorial,
} from "@/lib/tutorials";

const INNER = "mx-auto max-w-[1240px]";

function formatTotal(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m} menit ${s} detik` : `${m} menit`;
}

function Player({ tutorial }: { tutorial: Tutorial }) {
  return (
    <iframe
      src={tutorialEmbedUrl(tutorial)}
      title={tutorial.title}
      allow="autoplay; encrypted-media; picture-in-picture"
      allowFullScreen
      className="absolute inset-0 h-full w-full"
    />
  );
}

/**
 * Daftar video panduan: video pembuka diputar di tempat, video lain dibuka di
 * jendela. Pemutar YouTube baru dimuat saat diklik supaya halaman tetap ringan.
 */
export default function TutorialLibrary() {
  const groups = TUTORIAL_GROUPS.map((g) => {
    const videos = tutorialsInGroup(g.id);
    return { ...g, videos, seconds: videos.reduce((n, t) => n + durationSeconds(t.duration), 0) };
  });
  const all = groups.flatMap((g) => g.videos);
  const totalMinutes = Math.round(all.reduce((n, t) => n + durationSeconds(t.duration), 0) / 60);
  const first = all[0];
  const [heroPlaying, setHeroPlaying] = useState(false);
  const [open, setOpen] = useState<Tutorial | null>(null);

  return (
    <>
      <section className="px-5 pb-14 pt-12 sm:px-8 lg:pb-[72px] lg:pt-[72px]">
        <div className={`${INNER} flex flex-wrap items-center gap-10 lg:gap-14`}>
          <div className="min-w-0 flex-[1_1_420px]">
            <h1 className="text-4xl font-semibold leading-[1.04] tracking-[-0.015em] sm:text-[56px]">Video panduan</h1>
            <p className="mt-4 max-w-[480px] text-[17px] leading-relaxed text-[var(--color-text-muted)] sm:text-[19px]">
              {all.length} video singkat, total sekitar {totalMinutes} menit, dari daftar akun sampai mengunduh rekap nilai. Tonton berurutan,
              atau langsung ke bagian yang dibutuhkan.
            </p>
            {first && (
              <>
                <p className="mt-7 text-[15px] text-[var(--color-text-muted)]">Mulai di sini</p>
                <p className="mt-1 text-[22px] font-semibold leading-snug">{first.title}</p>
                <p className="mt-1 text-base text-[var(--color-text-muted)]">
                  {first.summary} · {first.duration}
                </p>
              </>
            )}
          </div>

          {first && (
            <div className="relative aspect-video min-w-0 flex-[1.3_1_560px] overflow-hidden rounded-lg bg-[var(--color-nav)]">
              {heroPlaying ? (
                <Player tutorial={first} />
              ) : (
                <>
                  <img src={`/panduan/${first.id}.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  {canWatch(first) && (
                    <button
                      type="button"
                      onClick={() => setHeroPlaying(true)}
                      aria-label={`Putar video ${first.title}`}
                      className="group absolute inset-0 flex items-end justify-start p-4 sm:p-5"
                    >
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-[var(--color-nav)] shadow-token-md transition-transform group-hover:scale-105 sm:h-16 sm:w-16">
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="ml-1 h-6 w-6" fill="currentColor">
                          <path d="M8 5.5v13l10.5-6.5z" />
                        </svg>
                      </span>
                    </button>
                  )}
                  <span className="pointer-events-none absolute bottom-3.5 right-3.5 rounded-[5px] bg-[var(--color-nav)] px-2 py-0.5 text-sm tabular-nums text-white">
                    {first.duration}
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="px-5 pb-4 sm:px-8">
        <div className={`${INNER} flex flex-col gap-8`}>
          {groups.map((g) => (
            <section
              key={g.id}
              id={g.id}
              className="grid scroll-mt-24 gap-x-12 gap-y-3 border-t-[1.5px] border-[var(--color-text)] pt-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]"
            >
              <div>
                <h2 className="text-2xl font-semibold sm:text-[26px]">{g.label}</h2>
                <p className="mt-1.5 text-[15px] text-[var(--color-text-muted)]">{g.description}</p>
                <p className="mt-2.5 text-sm text-[var(--color-text-muted)]">
                  {g.videos.length} video · {formatTotal(g.seconds)}
                </p>
              </div>
              <ul>
                {g.videos.map((t, i) => {
                  const watchable = canWatch(t);
                  return (
                    <li key={t.id} id={t.id} className={`scroll-mt-24 ${i === 0 ? "lg:border-t-0" : ""} border-t border-[var(--color-border)]`}>
                      <button
                        type="button"
                        onClick={() => watchable && setOpen(t)}
                        disabled={!watchable}
                        className="group grid w-full grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-4 py-[18px] text-left disabled:cursor-default"
                      >
                        <span className="flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-[var(--color-border-light)] text-[var(--color-nav)] transition-colors group-enabled:group-hover:border-[var(--color-primary)] group-enabled:group-hover:text-[var(--color-primary)] dark:text-[var(--color-text)]">
                          <svg aria-hidden="true" viewBox="0 0 24 24" className="ml-0.5 h-3.5 w-3.5" fill="currentColor">
                            <path d="M8 5.5v13l10.5-6.5z" />
                          </svg>
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[17px] font-medium leading-snug group-enabled:group-hover:text-[var(--color-primary)] sm:text-lg">
                            {t.title}
                          </span>
                          <span className="mt-0.5 block text-[15px] text-[var(--color-text-muted)]">{t.summary}</span>
                        </span>
                        <span className="text-[15px] tabular-nums text-[var(--color-text-muted)]">{watchable ? t.duration : "Segera"}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>

      <Modal
        open={open !== null}
        onClose={() => setOpen(null)}
        size="lg"
        title={open?.title ?? ""}
        description={open?.summary}
        footer={
          open ? (
            <a
              href={tutorialUrl(open)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-primary)] hover:underline"
            >
              Buka di YouTube
              <Icon name="chevr" size={14} />
            </a>
          ) : null
        }
      >
        {open && (
          <div className="relative aspect-video overflow-hidden rounded-[var(--radius-md)] bg-black">
            <Player tutorial={open} />
          </div>
        )}
      </Modal>
    </>
  );
}
