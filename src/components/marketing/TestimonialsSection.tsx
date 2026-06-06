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
  if (!items || items.length === 0) return null;

  return (
    <section id="testimoni" className="bg-gradient-brand-soft py-20">
      <div className="mx-auto max-w-6xl px-4">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-fg)]">Testimoni</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Dipercaya sekolah di seluruh Indonesia</h2>
          <p className="mx-auto mt-3 max-w-2xl text-[var(--color-text-muted)]">
            Cerita nyata dari sekolah yang sudah menjalankan ujian mereka bersama Ujian CBT.
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((t) => (
            <figure
              key={t.id}
              className="flex flex-col rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-light)] p-6 shadow-token-sm"
            >
              {t.rating ? (
                <div className="mb-3">
                  <Stars rating={t.rating} />
                </div>
              ) : null}
              <blockquote className="flex-1 text-sm leading-relaxed text-[var(--color-text)]">
                “{t.quote}”
              </blockquote>
              <figcaption className="mt-5 flex items-center gap-3 border-t border-[var(--color-border)] pt-4">
                <LogoBadge item={t} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{t.school_name}</p>
                  {(t.author_name || t.author_role) && (
                    <p className="truncate text-xs text-[var(--color-text-muted)]">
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
