import type { StudentResult } from "@/app/actions/results";

/** Kelompok nilai dengan batas 90, 80, KKM, 60 — dari atas ke bawah. Contoh KKM 75: 90–100, 80–89, 75–79, 60–74, < 60. */
export function bucketsFor(kkm: number) {
  const edges = Array.from(new Set([100, 90, 80, kkm, 60].filter((e) => e > 0 && e <= 100))).sort((a, b) => b - a);
  const buckets: { lo: number; hi: number; label: string }[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const hi = edges[i];
    const lo = edges[i + 1];
    buckets.push({ lo, hi, label: i === 0 ? `${lo}–100` : `${lo}–${hi - 1}` });
  }
  const last = edges[edges.length - 1];
  buckets.push({ lo: 0, hi: last, label: `< ${last}` });
  return buckets;
}

/** Sebaran nilai: batang biru = tuntas, merah = di bawah KKM. */
export default function ScoreDistribution({ results, kkm }: { results: StudentResult[]; kkm: number }) {
  const scores = results.map((r) => r.score).filter((s): s is number => s !== null);
  const buckets = bucketsFor(kkm).map((b) => ({
    ...b,
    count: scores.filter((s) => s >= b.lo && (b.hi === 100 ? s <= 100 : s < b.hi)).length,
    tuntas: b.lo >= kkm,
  }));
  const max = Math.max(1, ...buckets.map((b) => b.count));

  return (
    <section className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <h2 className="text-lg font-semibold">Sebaran nilai</h2>
      <p className="mt-0.5 text-sm text-[var(--color-text-muted)]">Biru tuntas, merah di bawah KKM.</p>
      {scores.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--color-text-muted)]">Belum ada nilai.</p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {buckets.map((b) => (
            <li key={b.label} className="flex items-center gap-3 text-sm">
              <span className="w-16 shrink-0 tabular-nums text-[var(--color-text-muted)]">{b.label}</span>
              <span className="h-3 flex-1 bg-[var(--color-surface-hover)]">
                <span
                  className={`block h-full ${b.tuntas ? "bg-[var(--color-primary)]" : "bg-[var(--color-danger)]"}`}
                  style={{ width: `${(b.count * 100) / max}%` }}
                />
              </span>
              <span className="w-16 shrink-0 text-right font-medium tabular-nums">{b.count} siswa</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
