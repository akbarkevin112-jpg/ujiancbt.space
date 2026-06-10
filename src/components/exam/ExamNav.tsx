"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

interface ExamNavProps {
  examId: string;
  basePath: string; // e.g. "/admin/exams" or "/teacher/exams"
  isInternal: boolean;
  /** false untuk guru yang hanya di-grant akses rekap (sembunyikan Edit/Kelola Soal). */
  canManage?: boolean;
  /** Kategori ujian → back-link kembali ke laman kategori yang sama (UH/STS/SAS/Remedial). */
  kategori?: string;
}

export default function ExamNav({ examId, basePath, isInternal, canManage = true, kategori }: ExamNavProps) {
  const pathname = usePathname();

  // Di sub-halaman, tombol kembali mengarah ke daftar induknya (bukan langsung
  // keluar ke Daftar Ujian): buat/edit/import soal → Kelola Soal; detail koreksi
  // → Koreksi Essay.
  let backHref = kategori ? `${basePath}?kategori=${kategori}` : basePath;
  let backLabel = "Kembali ke Daftar Ujian";
  if (pathname.includes(`/${examId}/questions/`)) {
    backHref = `${basePath}/${examId}/questions`;
    backLabel = "Kembali ke Kelola Soal";
  } else if (pathname.includes(`/${examId}/grade/`)) {
    backHref = `${basePath}/${examId}/grade`;
    backLabel = "Kembali ke Koreksi Essay";
  }

  const tabs = [
    canManage ? { label: "Pengaturan Ujian", href: `${basePath}/${examId}/edit` } : null,
    canManage && isInternal ? { label: "Kelola Soal", href: `${basePath}/${examId}/questions` } : null,
    { label: "Live Monitor", href: `${basePath}/${examId}/monitor` },
    { label: "Hasil / Rekap", href: `${basePath}/${examId}/results` },
    isInternal ? { label: "Koreksi Essay", href: `${basePath}/${examId}/grade` } : null,
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <div className="mb-6 space-y-4">
      <Link href={backHref} className="inline-flex items-center text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 mr-1">
          <path fillRule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.612l4.158 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.612 9.25H16.25A.75.75 0 0 1 17 10Z" clipRule="evenodd" />
        </svg>
        {backLabel}
      </Link>
      
      <div className="flex flex-wrap gap-2 border-b border-[var(--color-border)]">
        {tabs.map((tab) => {
          // Check if exact match or sub-page match (like questions/create)
          const isActive = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={clsx(
                "px-4 py-2.5 text-sm font-medium border-b-2 transition-colors",
                isActive 
                  ? "border-[var(--color-primary)] text-[var(--color-primary-light)]"
                  : "border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:border-[var(--color-border)]"
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
