"use client";

import { useEffect, useRef, useState } from "react";

const CX = 100;
const CY = 100;
const R = 88;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const px = (deg: number, r: number) => CX + r * Math.cos(toRad(deg));
const py = (deg: number, r: number) => CY - r * Math.sin(toRad(deg));

export default function ProtractorExtension() {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [angle, setAngle] = useState(45);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      // Pusat busur (viewBox 100,100) -> piksel tengah-bawah area gambar.
      const cxPx = rect.left + rect.width * (CX / 200);
      const cyPx = rect.top + rect.height * (CY / 108);
      let deg = (Math.atan2(cyPx - e.clientY, e.clientX - cxPx) * 180) / Math.PI;
      deg = Math.max(0, Math.min(180, Math.round(deg)));
      setAngle(deg);
    };
    const onUp = () => setDragging(false);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [dragging]);

  const ticks = [];
  for (let d = 0; d <= 180; d += 10) {
    const major = d % 30 === 0;
    ticks.push(
      <line
        key={`t${d}`}
        x1={px(d, R)}
        y1={py(d, R)}
        x2={px(d, major ? R - 16 : R - 9)}
        y2={py(d, major ? R - 16 : R - 9)}
        stroke="currentColor"
        strokeWidth={major ? 1.2 : 0.6}
        opacity={0.5}
      />
    );
    if (major) {
      ticks.push(
        <text key={`l${d}`} x={px(d, R - 26)} y={py(d, R - 26) + 3} textAnchor="middle" fontSize="8" fill="currentColor" opacity={0.7}>
          {d}
        </text>
      );
    }
  }

  return (
    <div className="flex h-full w-full flex-col gap-3 text-[var(--color-text)]">
      <svg
        ref={svgRef}
        viewBox="0 0 200 108"
        onPointerDown={() => setDragging(true)}
        style={{ touchAction: "none" }}
        className="w-full select-none rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-light)]"
      >
        {/* Busur setengah lingkaran */}
        <path d={`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`} fill="none" stroke="currentColor" strokeWidth={1.2} opacity={0.4} />
        <line x1={CX - R} y1={CY} x2={CX + R} y2={CY} stroke="currentColor" strokeWidth={1.2} opacity={0.4} />
        {ticks}
        {/* Sektor sudut */}
        <path d={`M ${CX} ${CY} L ${px(0, 40)} ${py(0, 40)} A 40 40 0 0 0 ${px(angle, 40)} ${py(angle, 40)} Z`} fill="var(--color-primary)" opacity={0.15} />
        {/* Lengan tetap (0°) */}
        <line x1={CX} y1={CY} x2={px(0, R)} y2={py(0, R)} stroke="currentColor" strokeWidth={1.5} opacity={0.6} />
        {/* Lengan bisa digeser */}
        <line x1={CX} y1={CY} x2={px(angle, R)} y2={py(angle, R)} stroke="var(--color-primary)" strokeWidth={2.5} />
        <circle cx={px(angle, R)} cy={py(angle, R)} r={6} fill="var(--color-primary)" className="cursor-grab" />
        <circle cx={CX} cy={CY} r={3} fill="currentColor" />
      </svg>

      <div className="text-center">
        <span className="text-3xl font-bold text-[var(--color-primary)]">{angle}°</span>
      </div>

      <div className="space-y-2">
        <input
          type="range"
          min={0}
          max={180}
          value={angle}
          onChange={(e) => setAngle(Number(e.target.value))}
          className="w-full accent-[var(--color-primary)]"
        />
        <div className="flex items-center justify-center gap-2">
          <input
            type="number"
            min={0}
            max={180}
            value={angle}
            onChange={(e) => setAngle(Math.max(0, Math.min(180, Number(e.target.value) || 0)))}
            onWheel={(e) => e.currentTarget.blur()}
            className="w-20 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-center text-sm outline-none focus:border-[var(--color-primary-light)]"
          />
          <span className="text-xs text-[var(--color-text-muted)]">derajat (0–180)</span>
        </div>
        <p className="text-center text-[10px] text-[var(--color-text-muted)]">Geser titik di busur atau atur lewat slider/angka.</p>
      </div>
    </div>
  );
}
