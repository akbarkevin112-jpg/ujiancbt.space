import { Card } from "@/components/ui/card";
import type { PlatformHealth } from "@/app/actions/platform";

function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(1)} ${units[i]}`;
}

export default function PlatformHealthPanel({ health }: { health: PlatformHealth }) {
  const used = health.dbBytes ?? 0;
  const pct =
    health.dbBytes != null && health.dbLimitBytes > 0
      ? Math.min(100, Math.round((used / health.dbLimitBytes) * 100))
      : null;
  const warn = pct != null && pct >= 80;
  const totalRows = health.tables.reduce((s, t) => s + t.rows, 0);

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-bold">Kesehatan Platform</h2>
        <p className="mt-1 text-sm text-[var(--color-text-muted)]">
          Pemakaian database &amp; jumlah baris tabel utama (batas free-tier 500 MB).
        </p>
      </div>

      {health.dbBytes != null ? (
        <div>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="font-semibold">
              {fmtBytes(used)}{" "}
              <span className="font-normal text-[var(--color-text-muted)]">/ {fmtBytes(health.dbLimitBytes)}</span>
            </span>
            <span className={warn ? "font-semibold text-[var(--color-danger-fg)]" : "text-[var(--color-text-muted)]"}>{pct}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--color-surface)]">
            <div
              className="h-full rounded-full"
              style={{ width: `${pct}%`, backgroundColor: warn ? "var(--color-danger-fg)" : "var(--color-success-fg)" }}
            />
          </div>
          {warn && (
            <p className="mt-2 text-xs text-[var(--color-danger-fg)]">
              Mendekati batas free-tier — pertimbangkan upgrade atau pembersihan data.
            </p>
          )}
        </div>
      ) : (
        <p className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] p-3 text-sm text-[var(--color-text-muted)]">
          Ukuran DB tidak tersedia. Jalankan migrasi <code>platform_db_size()</code> untuk mengaktifkannya.
        </p>
      )}

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          Baris tabel ({totalRows.toLocaleString("id-ID")} total)
        </p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {health.tables.map((t) => (
            <div key={t.name} className="rounded-[var(--radius-lg)] border border-[var(--color-border)] p-2.5">
              <p className="text-xs text-[var(--color-text-muted)]">{t.label}</p>
              <p className="text-base font-bold">{t.rows.toLocaleString("id-ID")}</p>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
