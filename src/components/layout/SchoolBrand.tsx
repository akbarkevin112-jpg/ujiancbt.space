/* eslint-disable @next/next/no-img-element */
"use client";

import { useDashboardIdentity } from "@/components/layout/useDashboardIdentity";

export { SCHOOL_BRAND_CHANGED } from "@/components/layout/useDashboardIdentity";

/** Logo & nama di sidebar: logo sekolah bila ada, selain itu logo Ujian CBT. */
export default function SchoolBrand() {
  const brand = useDashboardIdentity();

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
