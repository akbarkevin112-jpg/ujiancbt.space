/* eslint-disable @next/next/no-img-element */
import type { Testimonial } from "@/app/actions/testimonials";

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5" aria-label={`Rating ${rating} dari 5`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <svg
          key={i}
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`h-4 w-4 ${i < rating ? "text-[var(--color-warning-fg)]" : "text-[var(--color-border)]"}`}
        >
          <path d="M10 1.5l2.6 5.27 5.82.85-4.21 4.1.99 5.79L10 14.77l-5.2 2.73.99-5.79-4.21-4.1 5.82-.85L10 1.5z" />
        </svg>
      ))}
    </div>
  );
}

function LogoBadge({ item }: { item: Testimonial }) {
  if (item.logo_url) {
    return (
      <img
        src={item.logo_url}
        alt={item.school_name}
        className="h-11 w-11 shrink-0 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-white object-contain p-1"
      />
    );
  }
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-[var(--color-accent-bg)] text-sm font-bold text-[var(--color-accent-fg)]">
      {initials(item.school_name)}
    </span>
  );
}

export default function TestimonialsSection({ items }: { items: Testimonial[] }) {
  // Hanya testimoni asli yang sudah disetujui super admin; kosong = bagian ini tidak tampil.
  if (!items || items.length === 0) return null;

  return (
    <section id="testimoni" className="border-t border-[var(--color-border)] px-5 py-[72px] sm:px-8">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-start gap-12">
        <h2 className="min-w-0 max-w-[380px] flex-[1_1_320px] text-3xl font-semibold leading-[1.06] tracking-[-0.01em] sm:text-4xl lg:text-[46px]">
          Kata sekolah yang sudah memakai
        </h2>
        <div className="grid min-w-0 flex-[2_1_620px] gap-x-10 sm:grid-cols-2">
          {items.map((t) => (
            <figure key={t.id} className="flex flex-col border-t border-[var(--color-border)] py-6">
              {t.rating ? (
                <div className="mb-3">
                  <Stars rating={t.rating} />
                </div>
              ) : null}
              <blockquote className="flex-1 text-[17px] leading-relaxed">“{t.quote}”</blockquote>
              <figcaption className="mt-5 flex items-center gap-3">
                <LogoBadge item={t} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{t.school_name}</p>
                  {(t.author_name || t.author_role) && (
                    <p className="truncate text-sm text-[var(--color-text-muted)]">
                      {[t.author_name, t.author_role].filter(Boolean).join(" · ")}
                    </p>
                  )}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
