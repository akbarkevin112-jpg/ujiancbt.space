"use client";

export default function TrigTableExtension() {
  const angles = [0, 30, 45, 60, 90, 120, 135, 150, 180, 270, 360];

  const formatVal = (val: number) => {
    if (Math.abs(val) < 0.0001) return "0";
    if (val > 1000) return "∞";
    if (val < -1000) return "-∞";
    return val.toFixed(2).replace(/\.00$/, "");
  };

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex-1 overflow-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)]">
        <table className="w-full text-center text-sm">
          <thead className="sticky top-0 bg-[var(--color-surface)] shadow-sm z-10">
            <tr>
              <th className="p-2 border-b border-[var(--color-border)] text-[var(--color-primary)] font-bold">Sudut (°)</th>
              <th className="p-2 border-b border-[var(--color-border)] font-bold">Sin</th>
              <th className="p-2 border-b border-[var(--color-border)] font-bold">Cos</th>
              <th className="p-2 border-b border-[var(--color-border)] font-bold">Tan</th>
            </tr>
          </thead>
          <tbody>
            {angles.map(angle => {
              const rad = (angle * Math.PI) / 180;
              return (
                <tr key={angle} className="border-b border-[var(--color-border)]/50 hover:bg-[var(--color-primary)]/5">
                  <td className="p-2 font-bold text-[var(--color-text-muted)]">{angle}°</td>
                  <td className="p-2 font-mono">{formatVal(Math.sin(rad))}</td>
                  <td className="p-2 font-mono">{formatVal(Math.cos(rad))}</td>
                  <td className="p-2 font-mono">{formatVal(Math.tan(rad))}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--color-text-muted)]">Nilai sudut istimewa</p>
    </div>
  );
}
