"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { setResultsPublished } from "@/app/actions/results";
import { formatDateTime } from "@/lib/utils";

export default function ResultsReleaseControl({
  examId,
  initialPublished,
  initialPublishedAt,
  supported,
}: {
  examId: string;
  initialPublished: boolean;
  initialPublishedAt: string | null;
  supported: boolean;
}) {
  const toast = useToast();
  const router = useRouter();
  const [published, setPublished] = useState(initialPublished);
  const [publishedAt, setPublishedAt] = useState(initialPublishedAt);
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const next = !published;
    startTransition(async () => {
      const fd = new FormData();
      fd.set("exam_id", examId);
      fd.set("publish", String(next));
      const res = await setResultsPublished(fd);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      setPublished(next);
      setPublishedAt(next ? new Date().toISOString() : null);
      toast.success(
        next ? "Nilai dirilis. Siswa kini bisa melihat skornya." : "Rilis nilai ditarik dari siswa."
      );
      router.refresh();
    });
  };

  return (
    <div className="mb-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold">Hasil untuk Siswa</h2>
            <span
              className={`rounded-md border px-2 py-0.5 text-xs font-bold ${
                published
                  ? "border-[var(--color-success)]/25 bg-[var(--color-success-bg)] text-[var(--color-success-fg)]"
                  : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]"
              }`}
            >
              {published ? "Sudah dirilis" : "Belum dirilis"}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
            {published
              ? `Siswa bisa melihat skornya di halaman selesai ujian${
                  publishedAt ? ` · dirilis ${formatDateTime(publishedAt)}` : ""
                }.`
              : "Skor disembunyikan dari siswa sampai Anda merilisnya. Pastikan koreksi essay selesai dulu."}
          </p>
          {!supported && (
            <p className="mt-1 text-xs font-medium text-[var(--color-warning-fg)]">
              Fitur ini perlu migrasi database — jalankan migration_e3_results_release.sql di Supabase.
            </p>
          )}
        </div>
        <Button
          type="button"
          size="sm"
          variant={published ? "secondary" : "primary"}
          loading={pending}
          onClick={toggle}
          className="shrink-0"
        >
          {published ? "Tarik dari siswa" : "Rilis nilai ke siswa"}
        </Button>
      </div>
    </div>
  );
}
