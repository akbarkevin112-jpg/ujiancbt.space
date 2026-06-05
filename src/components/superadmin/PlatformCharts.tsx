import { Card } from "@/components/ui/card";
import type { TrendPoint } from "@/app/actions/platform";

function maxOf(values: number[]): number {
  return Math.max(1, ...values);
}

/** Grafik batang (CSS) untuk jumlah pendaftaran sekolah per minggu. */
function SignupBars({ trend }: { trend: TrendPoint[] }) {
  const max = maxOf(trend.map((t) => t.signups));
  const total = trend.reduce((s, t) => s + t.signups, 0);
  return (
    <Card padding="sm">
      <div className="mb-3 flex items-baseline justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Pendaftaran Sekolah</p>
          <p className="text-xs text-[var(--color-text-muted)]">8 minggu terakhir</p>
        </div>
        <p className="font-display text-lg font-bold text-[var(--color-accent-fg)]">{total}</p>
      </div>
      <div className="flex h-28 items-end gap-1.5">
        {trend.map((t) => (
          <div key={t.weekStart} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex w-full flex-1 items-end">
              <div
                className="w-full rounded-t-[var(--radius-sm)] bg-[var(--color-accent)] transition-all"
                style={{ height: `${Math.max(t.signups > 0 ? 6 : 0, (t.signups / max) * 100)}%` }}
                title={`${t.label}: ${t.signups} sekolah`}
              />
            </div>
            <span className="text-[9px] text-[var(--color-text-muted)]">{t.label}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Grafik area (SVG) untuk jumlah sesi ujian per minggu. */
function SessionArea({ trend }: { trend: TrendPoint[] }) {
  const values = trend.map((t) => t.sessions);
  const max = maxOf(values);
  const total = values.reduce((s, v) => s + v, 0);
  const n = trend.length;
  const W = 300;
  const H = 100;
  const padY = 8;

  const pts = trend.map((t, i) => {
    const x = n <= 1 ? W / 2 : (i / (n - 1)) * W;
    const y = H - padY - (t.sessions / max) * (H - padY * 2);
    return { x, y };
  });
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const area = `${line} L${W},${H} L0,${H} Z`;

  return (
    <Card padding="sm">
      <div className="mb-3 flex items-baseline justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Sesi Ujian</p>
          <p className="text-xs text-[var(--color-text-muted)]">8 minggu terakhir</p>
        </div>
        <p className="font-display text-lg font-bold text-[var(--color-info-fg)]">{total.toLocaleString("id-ID")}</p>
      </div>
      <div className="h-28">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[calc(100%-1rem)] w-full overflow-visible">
          <defs>
            <linearGradient id="sessFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-info-fg)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--color-info-fg)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#sessFill)" />
          <path d={line} fill="none" stroke="var(--color-info-fg)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {pts.map((p, i) => (
            <circle key={trend[i].weekStart} cx={p.x} cy={p.y} r="2.5" fill="var(--color-info-fg)">
              <title>{`${trend[i].label}: ${trend[i].sessions} sesi`}</title>
            </circle>
          ))}
        </svg>
        <div className="mt-1 flex justify-between">
          {trend.map((t) => (
            <span key={t.weekStart} className="text-[9px] text-[var(--color-text-muted)]">{t.label}</span>
          ))}
        </div>
      </div>
    </Card>
  );
}

export default function PlatformCharts({ trend }: { trend: TrendPoint[] }) {
  if (!trend || trend.length === 0) return null;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <SignupBars trend={trend} />
      <SessionArea trend={trend} />
    </div>
  );
}
