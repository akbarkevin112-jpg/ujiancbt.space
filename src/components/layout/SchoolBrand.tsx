/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import { getSchoolBranding, type SchoolBranding } from "@/app/actions/school";

export const SCHOOL_BRAND_CHANGED = "school-brand-changed";

// Bertahan antar-halaman supaya logo tidak berkedip saat pindah menu.
let cached: SchoolBranding | null = null;

/** Logo & nama di sidebar: logo sekolah bila ada, selain itu logo Ujian CBT. */
export default function SchoolBrand() {
  const [brand, setBrand] = useState<SchoolBranding | null>(cached);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      getSchoolBranding()
        .then((next) => {
          cached = next;
          if (active) setBrand(next);
        })
        .catch(() => undefined);
    };
    refresh();
    window.addEventListener(SCHOOL_BRAND_CHANGED, refresh);
    return () => {
      active = false;
      window.removeEventListener(SCHOOL_BRAND_CHANGED, refresh);
    };
  }, []);

  if (brand?.logoUrl) {
    return (
      <>
        <img src={brand.logoUrl} alt={brand.nama ?? "Logo sekolah"} className="h-10 w-10 shrink-0 object-contain" />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold leading-tight">{brand.nama}</p>
          <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-muted)]">CBT System</p>
        </div>
      </>
    );
  }

  return (
    <>
      <img src="/logo-mark.png" alt="Ujian CBT" className="app-logo h-10 w-auto object-contain drop-shadow-sm transition-all" />
      <div>
        <p className="text-sm font-bold leading-tight">Portal Ujian</p>
        <p className="text-[10px] uppercase tracking-widest text-[var(--color-text-muted)]">CBT System</p>
      </div>
    </>
  );
}
