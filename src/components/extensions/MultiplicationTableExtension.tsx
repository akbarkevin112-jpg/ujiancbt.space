"use client";

export default function MultiplicationTableExtension() {
  const nums = Array.from({ length: 15 }, (_, i) => i + 1);
  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex-1 overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] p-2">
        <table className="w-full text-center text-xs">
          <thead>
            <tr>
              <th className="sticky top-0 left-0 bg-[var(--color-surface)] font-bold text-[var(--color-primary)] p-1 z-20">×</th>
              {nums.map(n => (
                <th key={n} className="sticky top-0 bg-[var(--color-surface)] font-bold text-[var(--color-text-muted)] p-1 min-w-[28px] z-10 border-b border-[var(--color-border)]">{n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {nums.map(row => (
              <tr key={row} className="border-b border-[var(--color-border)]/50 last:border-0 hover:bg-[var(--color-primary)]/5">
                <th className="sticky left-0 bg-[var(--color-surface)] font-bold text-[var(--color-text-muted)] p-1 z-10 border-r border-[var(--color-border)]">{row}</th>
                {nums.map(col => (
                  <td key={col} className="p-1 text-[var(--color-text)]">{row * col}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--color-text-muted)]">Tabel perkalian 1-15</p>
    </div>
  );
}
