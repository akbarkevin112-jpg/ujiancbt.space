"use client";

export default function GraphPlotterExtension() {
  return (
    <div className="flex h-full w-full flex-col p-1">
      <div className="flex-1 overflow-hidden rounded-lg border border-[var(--color-border)] bg-white relative min-h-[350px]">
        <iframe
          src="https://www.desmos.com/calculator"
          width="100%"
          height="100%"
          style={{ border: 0 }}
          className="absolute inset-0"
        />
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--color-text-muted)]">
        Didukung oleh Desmos Graphing Calculator
      </p>
    </div>
  );
}
