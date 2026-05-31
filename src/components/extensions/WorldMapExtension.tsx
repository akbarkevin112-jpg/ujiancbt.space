"use client";

import { useState } from "react";

const REGIONS = [
  { label: "Dunia", bbox: "-180,-90,180,90" },
  { label: "Indonesia", bbox: "94,-11,142,6" },
  { label: "Asia Tenggara", bbox: "90,-15,150,30" },
  { label: "Eropa", bbox: "-30,30,50,70" },
];

export default function WorldMapExtension() {
  const [bbox, setBbox] = useState(REGIONS[0].bbox);

  return (
    <div className="flex h-full w-full flex-col">
      <div className="mb-3 flex flex-wrap gap-2 px-1">
        {REGIONS.map((region) => (
          <button
            key={region.label}
            onClick={() => setBbox(region.bbox)}
            className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
              bbox === region.bbox
                ? "bg-[var(--color-primary)] text-white"
                : "bg-[var(--color-surface-light)] border border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:border-[var(--color-primary-light)]"
            }`}
          >
            {region.label}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-hidden rounded-lg border border-[var(--color-border)] bg-white relative min-h-[300px]">
        {/* Using OpenStreetMap Embed */}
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
