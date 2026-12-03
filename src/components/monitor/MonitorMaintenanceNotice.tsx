import Link from "next/link";
import { MONITOR_MAINTENANCE_LABEL } from "@/lib/monitor-maintenance";

/** Pengumuman pemeliharaan Live Monitor (tanpa memuat data ujian). */
export default function MonitorMaintenanceNotice({
  basePath,
  examId,
}: {
  basePath: "/teacher" | "/admin";
  examId: string;
}) {
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)] p-6">
      <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-warning-fg)]">Pemeliharaan</p>
      <h2 className="mt-1 text-lg font-bold text-[var(--color-text)]">Live Monitor sedang dalam pemeliharaan</h2>
      <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-muted)]">
        Kami sedang meningkatkan Live Monitor agar lebih ringan saat ujian serentak. Fitur ini akan kembali pada{" "}
        <strong className="text-[var(--color-text)]">{MONITOR_MAINTENANCE_LABEL}</strong>.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[var(--color-text-muted)]">
        <strong className="text-[var(--color-text)]">Ujian siswa tetap berjalan normal</strong>: siswa tetap masuk dengan token,
        jawaban tersimpan otomatis, ujian tetap terkunci bila siswa keluar layar atau pindah tab, dan nilai tetap keluar di rekap.
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href={`${basePath}/seb-codes`}
          className="rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
        >
          Kode keluar SEB
        </Link>
        <Link
          href={`${basePath}/exams/${examId}/results`}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-light)]"
        >
          Rekap hasil ujian
        </Link>
      </div>

      <p className="mt-5 border-t border-[var(--color-warning)]/20 pt-4 text-xs leading-relaxed text-[var(--color-text-muted)]">
        Perlu menghapus log siswa yang tersangkut atau melihat daftar siswa saat ini?{" "}
        <Link href="?darurat=1" className="font-semibold text-[var(--color-primary-light)] hover:underline">
          Buka mode darurat
        </Link>{" "}
        (data dimuat sekali, tanpa pembaruan otomatis). Butuh bantuan: WhatsApp{" "}
        <a href="https://wa.me/62881036391654" className="font-semibold text-[var(--color-primary-light)] hover:underline">
          0881-0363-91654
        </a>
        .
      </p>
    </div>
  );
}
