"use client";

import { useEffect, useState } from "react";
import { getSchoolBranding, type SchoolBranding } from "@/app/actions/school";

/** Event untuk memuat ulang logo sekolah / foto profil setelah diubah. */
export const SCHOOL_BRAND_CHANGED = "school-brand-changed";

// Bertahan antar-halaman supaya logo & foto tidak berkedip saat pindah menu.
let cached: SchoolBranding | null = null;
// Sidebar (logo) dan header (foto profil) memakai data yang sama: satu request
// dibagi berdua, bukan dua request per halaman.
let inflight: Promise<SchoolBranding> | null = null;

function load(): Promise<SchoolBranding> {
  if (!inflight) {
    inflight = getSchoolBranding()
      .then((next) => {
        cached = next;
        return next;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

/** Logo/nama sekolah + foto profil pengguna untuk kerangka dashboard. */
export function useDashboardIdentity(): SchoolBranding | null {
  const [identity, setIdentity] = useState<SchoolBranding | null>(cached);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      load()
        .then((next) => {
          if (active) setIdentity(next);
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

  return identity;
}
