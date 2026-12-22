/* eslint-disable @next/next/no-img-element */
"use client";

import { useDashboardIdentity } from "@/components/layout/useDashboardIdentity";

export { SCHOOL_BRAND_CHANGED } from "@/components/layout/useDashboardIdentity";

/**
 * Logo & nama di menu samping (latar navy): logo sekolah bila ada, selain itu
 * logo Ujian CBT. Logo ditaruh di kotak putih supaya warna aslinya tetap terbaca.
 */
export default function SchoolBrand() {
  const brand = useDashboardIdentity();
  const logo = brand?.logoUrl ?? "/logo-mark.png";
  const name = brand?.nama ?? "Ujian CBT";

  return (
    <>
      <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-white">
        <img src={logo} alt="" className="h-7 w-7 object-contain" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[15px] font-semibold leading-tight text-white">{name}</p>
        <p className="text-[13px] text-[var(--color-nav-soft)]">ujiancbt.space</p>
      </div>
    </>
  );
}
