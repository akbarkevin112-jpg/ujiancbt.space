import { LEGAL } from "@/lib/legal";

export interface LegalSection {
  heading: string;
  body?: string[];
  bullets?: string[];
}

export interface LegalContent {
  title: string;
  intro?: string;
  sections: LegalSection[];
}

/** Render dokumen legal berbasis section (dipakai S&K, Privasi, Refund, FAQ). */
export default function LegalArticle({ data, showUpdated = true }: { data: LegalContent; showUpdated?: boolean }) {
  return (
    <article>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{data.title}</h1>
      {showUpdated && (
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">Terakhir diperbarui: {LEGAL.updated}</p>
      )}
      {data.intro && (
        <p className="mt-5 text-base leading-relaxed text-[var(--color-text-muted)]">{data.intro}</p>
      )}

      <div className="mt-8 space-y-8">
        {data.sections.map((s, i) => (
          <section key={i}>
            <h2 className="text-lg font-bold text-[var(--color-text)]">{s.heading}</h2>
            {s.body?.map((p, j) => (
              <p key={j} className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">{p}</p>
            ))}
            {s.bullets && s.bullets.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {s.bullets.map((b, j) => (
                  <li key={j} className="flex gap-2 text-sm leading-relaxed text-[var(--color-text-muted)]">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-accent)]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </article>
  );
}
