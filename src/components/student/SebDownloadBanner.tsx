import TutorialLink from "@/components/tutorial/TutorialLink";
import { SEB_DOWNLOAD } from "@/lib/seb";

/**
 * Info unduh Safe Exam Browser untuk siswa yang membuka halaman token dari
 * browser biasa. Tidak dirender di dalam SEB (dicek di halaman pemanggil).
 */
export default function SebDownloadBanner() {
  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-light)] px-5 py-4 text-sm shadow-lg">
      <p className="font-semibold">Belum punya Safe Exam Browser (SEB)?</p>
      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
        Pasang SEB dulu bila sekolah mewajibkan ujian lewat SEB, lalu buka file konfigurasi .seb dari pengawas.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <a
          href={SEB_DOWNLOAD.windowsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--color-primary)] px-3 py-1.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
            <path fillRule="evenodd" d="M10 3a1 1 0 011 1v8.586l2.293-2.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V4a1 1 0 011-1z" clipRule="evenodd" />
          </svg>
          Download SEB untuk Windows
        </a>
        <a
          href={SEB_DOWNLOAD.officialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-[var(--color-primary-light)] hover:underline"
        >
          Situs resmi (Windows/macOS) →
        </a>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        <TutorialLink id="C1" label="Cara memasang SEB" />
        <TutorialLink id="D1" label="Cara mengerjakan ujian" />
      </div>
    </div>
  );
}
