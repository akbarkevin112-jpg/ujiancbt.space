"use client";

import { useMemo, useState } from "react";

const W = 300;
const H = 220;
const PAD = 26;
const COLORS = ["var(--color-primary)", "#ef4444", "#16a34a", "#a855f7"];

// Ubah ekspresi pengguna jadi fungsi JS. Mendukung ^, sin/cos/tan, sqrt, ln,
// log (basis 10), abs, exp, pi, e. Perkalian harus pakai * (mis. 2*x).
function compile(expr: string): ((x: number) => number) | null {
  const fnMap: Record<string, string> = {
    asin: "Math.asin", acos: "Math.acos", atan: "Math.atan",
    sin: "Math.sin", cos: "Math.cos", tan: "Math.tan",
    sqrt: "Math.sqrt", cbrt: "Math.cbrt", abs: "Math.abs",
    exp: "Math.exp", ln: "Math.log", log: "Math.log10",
    pi: "(Math.PI)", e: "(Math.E)",
  };
  const js = expr
    .replace(/\^/g, "**")
    .replace(/\b(asin|acos|atan|sin|cos|tan|sqrt|cbrt|abs|exp|ln|log|pi|e)\b/g, (m) => fnMap[m] ?? m);
  try {
    const f = new Function("x", `"use strict"; return (${js});`) as (x: number) => number;
    const test = f(1);
    if (typeof test !== "number") return null;
    return f;
  } catch {
    return null;
  }
}

export default function GraphPlotterExtension() {
  const [input, setInput] = useState("x^2 - 2");
  const [xminS, setXminS] = useState("-10");
  const [xmaxS, setXmaxS] = useState("10");

  const plot = useMemo(() => {
    const xmin = parseFloat(xminS);
    const xmax = parseFloat(xmaxS);
    if (!Number.isFinite(xmin) || !Number.isFinite(xmax) || xmax <= xmin) return null;

    const lines = input.split(/\n|;/).map((s) => s.trim()).filter(Boolean).slice(0, 4);
    const fns = lines.map((src) => ({ src, fn: compile(src) }));
    const N = 240;
    const series = fns.map(({ src, fn }) => {
      const pts: ({ x: number; y: number } | null)[] = [];
      if (fn) {
        for (let i = 0; i <= N; i++) {
          const x = xmin + (i / N) * (xmax - xmin);
          let y: number;
          try {
            y = fn(x);
          } catch {
            y = NaN;
          }
          pts.push(Number.isFinite(y) ? { x, y } : null);
        }
      }
      return { src, valid: !!fn, pts };
    });

    // Auto rentang-y dari titik (dibatasi agar tak meledak).
    const ys: number[] = [];
    series.forEach((s) => s.pts.forEach((p) => p && Math.abs(p.y) < 1e6 && ys.push(p.y)));
    let ymin = -10;
    let ymax = 10;
    if (ys.length) {
      ymin = Math.min(...ys);
      ymax = Math.max(...ys);
      if (ymin === ymax) {
        ymin -= 1;
        ymax += 1;
      }
      const pad = (ymax - ymin) * 0.1;
      ymin -= pad;
      ymax += pad;
    }
    return { xmin, xmax, ymin, ymax, series };
  }, [input, xminS, xmaxS]);

  const sx = (x: number) => PAD + ((x - plot!.xmin) / (plot!.xmax - plot!.xmin)) * (W - 2 * PAD);
  const sy = (y: number) => PAD + ((plot!.ymax - y) / (plot!.ymax - plot!.ymin)) * (H - 2 * PAD);

  return (
    <div className="flex h-full w-full min-h-0 flex-col gap-2 text-[var(--color-text)]">
      <textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        rows={2}
        placeholder="Fungsi dlm x, satu per baris. Contoh: x^2 - 2   atau   sin(x)"
        className="w-full shrink-0 resize-none rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 font-mono text-sm outline-none focus:border-[var(--color-primary-light)]"
      />
      <div className="flex shrink-0 items-center gap-2 text-xs">
        <span className="text-[var(--color-text-muted)]">x dari</span>
        <input value={xminS} onChange={(e) => setXminS(e.target.value)} className="w-16 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-center font-mono outline-none" />
        <span className="text-[var(--color-text-muted)]">sampai</span>
        <input value={xmaxS} onChange={(e) => setXmaxS(e.target.value)} className="w-16 rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1 text-center font-mono outline-none" />
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {!plot ? (
          <p className="py-6 text-center text-xs text-[var(--color-text-muted)]">Rentang x tidak valid.</p>
        ) : (
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)] text-[var(--color-text-muted)]">
            {/* Grid */}
            {Array.from({ length: 9 }, (_, i) => PAD + (i / 8) * (W - 2 * PAD)).map((x, i) => (
              <line key={`gx${i}`} x1={x} y1={PAD} x2={x} y2={H - PAD} stroke="currentColor" strokeWidth={0.4} opacity={0.2} />
            ))}
            {Array.from({ length: 7 }, (_, i) => PAD + (i / 6) * (H - 2 * PAD)).map((y, i) => (
              <line key={`gy${i}`} x1={PAD} y1={y} x2={W - PAD} y2={y} stroke="currentColor" strokeWidth={0.4} opacity={0.2} />
            ))}
            {/* Sumbu */}
            {plot.ymin <= 0 && plot.ymax >= 0 && (
              <line x1={PAD} y1={sy(0)} x2={W - PAD} y2={sy(0)} stroke="currentColor" strokeWidth={1} opacity={0.7} />
            )}
            {plot.xmin <= 0 && plot.xmax >= 0 && (
              <line x1={sx(0)} y1={PAD} x2={sx(0)} y2={H - PAD} stroke="currentColor" strokeWidth={1} opacity={0.7} />
            )}
            {/* Label rentang */}
            <text x={PAD} y={H - PAD + 12} fontSize="7" fill="currentColor">{plot.xmin}</text>
            <text x={W - PAD} y={H - PAD + 12} fontSize="7" textAnchor="end" fill="currentColor">{plot.xmax}</text>
            <text x={PAD - 3} y={PAD + 3} fontSize="7" textAnchor="end" fill="currentColor">{plot.ymax.toFixed(1)}</text>
            <text x={PAD - 3} y={H - PAD} fontSize="7" textAnchor="end" fill="currentColor">{plot.ymin.toFixed(1)}</text>
            {/* Kurva */}
            {plot.series.map((s, si) => {
              if (!s.valid) return null;
              let d = "";
              let pen = false;
              s.pts.forEach((p) => {
                if (!p || p.y < plot.ymin - 1 || p.y > plot.ymax + 1) {
                  pen = false;
                  return;
                }
                d += `${pen ? "L" : "M"}${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)} `;
                pen = true;
              });
              return <path key={si} d={d} fill="none" stroke={COLORS[si % COLORS.length]} strokeWidth={1.8} />;
            })}
          </svg>
        )}
      </div>

      {plot && plot.series.some((s) => !s.valid) && (
        <p className="shrink-0 text-center text-[10px] text-[var(--color-danger-fg)]">
          Sebagian fungsi tidak valid. Gunakan * untuk kali, ^ untuk pangkat (mis. 2*x^2).
        </p>
      )}
    </div>
  );
}
