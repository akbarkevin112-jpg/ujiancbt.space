"use client";

import { useEffect, useRef, useState } from "react";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import { SkeletonLine } from "@/components/ui/loading-state";
import { useToast } from "@/components/ui/toast";
import { getPenilaian, importPenilaianExcel, type PenilaianStudentRow } from "@/app/actions/penilaian";
import { PENILAIAN_BY_KEY, ALL_KELAS, type PenilaianKategori } from "@/lib/rapor/penilaian-config";

export default function PenilaianPanel({
  kategori,
  kelas,
  semester,
  canManage,
}: {
  kategori: PenilaianKategori;
  kelas: string;
  semester: string;
  canManage: boolean;
}) {
  const toast = useToast();
  const cfg = PENILAIAN_BY_KEY[kategori];
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [students, setStudents] = useState<PenilaianStudentRow[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => {
    if (!kelas) {
      setStudents([]);
      return;
    }
    setLoading(true);
    getPenilaian(kategori, kelas, semester)
      .then((res) => setStudents(res.students))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kategori, kelas, semester]);

  const handleImport = async (file: File) => {
    if (!canManage) {
      toast.error("Panel rapor tersedia mulai paket Basic.");
      return;
    }
    setImporting(true);
    try {
      const fd = new FormData();
      fd.set("file", file);
      fd.set("semester", semester);
      const res = await importPenilaianExcel(kategori, fd);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if ((res.rows ?? 0) === 0 && (res.matched ?? 0) > 0) {
        toast.error(
          `${res.matched} siswa cocok, tapi 0 data terbaca — kemungkinan nama kolom di Excel tak dikenali. Cek header (mis. id_ekskul / jenis_ekskul) atau unduh template terbaru.`
        );
      } else {
        toast.success(`Impor ${cfg.label}: ${res.matched ?? 0} siswa, ${res.rows ?? 0} baris terisi.`);
      }
      if ((res.skipped ?? 0) > 0) {
        const names = (res.skippedNames ?? []).slice(0, 10).join(", ");
        toast.error(
          `${res.skipped} siswa dilewati (nama/NISN tak cocok dengan roster)${names ? `: ${names}${(res.skipped ?? 0) > 10 ? ", …" : ""}` : ""}. Samakan nama di roster lalu impor ulang.`
        );
      }
      load();
    } finally {
      setImporting(false);
    }
  };

  const filled = students.filter((s) => s.count > 0).length;
  const isRows = cfg.shape === "rows";
  const showKelas = kelas === ALL_KELAS;

  return (
    <Card className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h3 className="text-sm font-bold">{cfg.label}</h3>
          {kelas && (
            <p className="text-xs text-[var(--color-text-muted)]">
              {filled}/{students.length} siswa terisi · {semester}
            </p>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleImport(f);
            e.target.value = "";
          }}
        />
        <a
          href={`/api/rapor/export?template=penilaian&kategori=${kategori}`}
          className="rounded-md border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-primary-light)] transition-colors hover:bg-[var(--color-surface-light)]"
        >
          Unduh template
        </a>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={importing}
          disabled={!canManage}
          onClick={() => fileRef.current?.click()}
        >
          Impor Excel
        </Button>
      </div>

      {/* Isi */}
      {!kelas ? (
        <EmptyState title="Pilih kelas" description="Pilih kelas di atas untuk melihat & mengelola data kategori ini." />
      ) : loading ? (
        <div className="space-y-2 py-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonLine key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : students.length === 0 ? (
        <EmptyState title="Belum ada siswa" description="Tambahkan siswa pada kelas ini di tab Identitas / menu Roster." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-left text-xs uppercase tracking-wide text-[var(--color-text-muted)]">
                <th className="py-2 pr-3 font-semibold">No</th>
                <th className="py-2 pr-3 font-semibold">Nama</th>
                {showKelas && <th className="py-2 pr-3 font-semibold">Kelas</th>}
                <th className="py-2 pr-3 font-semibold">{isRows ? "Entri" : cfg.shape === "keputusan" ? "Status" : "Terisi"}</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s, i) => (
                <tr key={s.roster_id} className="border-b border-[var(--color-border)]/60 align-top">
                  <td className="py-2 pr-3 text-[var(--color-text-muted)]">{i + 1}</td>
                  <td className="py-2 pr-3 font-medium">{s.nama}</td>
                  {showKelas && <td className="py-2 pr-3 text-[var(--color-text-muted)]">{s.kelas}</td>}
                  <td className="py-2 pr-3">
                    {isRows ? (
                      s.items.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {s.items.map((it, j) => (
                            <span key={j} className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px]">
                              {it}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--color-text-muted)]">—</span>
                      )
                    ) : cfg.shape === "keputusan" ? (
                      s.count > 0 ? (
                        <span className="text-xs">{s.extra || "Terisi"}</span>
                      ) : (
                        <span className="text-xs text-[var(--color-text-muted)]">Belum diisi</span>
                      )
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          s.count > 0
                            ? "bg-[var(--color-success-bg)] text-[var(--color-success-fg)]"
                            : "border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-muted)]"
                        }`}
                      >
                        {s.count > 0 ? `${s.count} ${cfg.shape === "absensi" ? "bulan" : "item"}` : "Belum diisi"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
