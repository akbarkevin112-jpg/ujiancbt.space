import type { ReactNode } from "react";
import ProctorPanel from "@/components/student/ProctorPanel";

/**
 * Layout area siswa. Memasang Panel Pengawas tersembunyi (Ctrl+Alt+Shift+A)
 * di semua halaman siswa (login & layar ujian) tanpa mengubah tampilan.
 */
export default function StudentLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <ProctorPanel />
    </>
  );
}
