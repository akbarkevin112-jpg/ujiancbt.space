"use client";

export default function IndonesiaMapExtension() {
  // Bounding box untuk Indonesia: 95.0, -11.0, 141.0, 6.0
  const bbox = "94,-11,142,6";

  return (
    <div className="flex h-full w-full flex-col p-1">
      <div className="flex-1 overflow-hidden rounded-lg border border-[var(--color-border)] bg-white relative min-h-[300px]">
        <iframe
          width="100%"
          height="100%"
          frameBorder="0"
          scrolling="no"
          marginHeight={0}
          marginWidth={0}
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik`}
          className="absolute inset-0"
        ></iframe>
      </div>
      <p className="mt-2 text-center text-[10px] text-[var(--color-text-muted)]">
        Data peta © OpenStreetMap contributors
      </p>
    </div>
  );
}
