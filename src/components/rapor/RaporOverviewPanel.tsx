"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/loading-state";
import { getRaporOverview, type RaporOverviewRow } from "@/app/actions/penilaian";

const COLS: { key: keyof RaporOverviewRow; label: string; bool?: boolean }[] = [
  { key: "identitas", label: "Identitas", bool: true },
  { key: "akademik", label: "Akademik" },
  { key: "nonakademik", label: "Non-Akademik" },
  { key: "kokuri", label: "Kokurikuler" },
  { key: "ekskul", label: "Ekstrakurikuler" },
  { key: "prestasi", label: "Prestasi" },
  { key: "absensi", label: "Absensi" },
  { key: "keputusan", label: "Keputusan", bool: true },
];

function Cell({ filled, count }: { filled: boolean; count?: number }) {
  if (filled) {
    return (
      <span className="inline-flex min-w-[1.6rem] items-center justify-center rounded-full bg-[var(--color-success-bg)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--color-success-fg)]">
        {count != null ? count : "✓"}
      </span>
    );
  }
  return <span className="text-[var(--color-text-muted)]">○</span>;
}

export default function RaporOverviewPanel({ kelas, semester }: { kelas: string; semester: string }) {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<RaporOverviewRow[]>([]);
  const [supported, setSupported] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await getRaporOverview(semester, kelas);
      setRows(res.students);
      setSupported(res.supported);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kelas, semester]);

  const isComplete = (r: RaporOverviewRow) =>
    COLS.every((c) => (c.bool ? !!r[c.key] : (r[c.key] as number) > 0));
  const lengkap = rows.filter(isComplete).length;

  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">Ringkasan Kelengkapan Rapor</h3>
          <p className="text-xs text-[var(--color-text-muted)]">
            8 kategori saling melengkapi jadi satu rapor utuh · {semester}
            {rows.length > 0 ? ` · ${lengkap}/${rows.length} siswa lengkap semua kategori` : ""}
          </p>
        </div>
      </div>

      {!supported ? (
        <EmptyState title="Roster belum aktif" description="Jalankan migrasi roster & penilaian dulu." />
      ) : loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-[var(--color-text-muted)]">
          <Spinner size="sm" /> Memuat ringkasan…
        </div>
      ) : rows.length === 0 ? (
        <EmptyState title="Belum ada siswa" description="Tambahkan siswa di roster / impor identitas dulu." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-left text-xs text-[var(--color-text-muted)]">
                <th className="px-2 py-2">No</th>
                <th className="px-2 py-2">Nama</th>
                <th className="px-2 py-2">Kelas</th>
                {COLS.map((c) => (
                  <th key={c.key} className="px-2 py-2 text-center">{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.roster_id} className="border-b border-[var(--color-border)]/60">
                  <td className="px-2 py-1.5 text-[var(--color-text-muted)]">{i + 1}</td>
                  <td className="px-2 py-1.5 font-medium">{r.nama}</td>
                  <td className="px-2 py-1.5 text-[var(--color-text-muted)]">{r.kelas}</td>
                  {COLS.map((c) => {
                    const v = r[c.key];
                    const filled = c.bool ? !!v : (v as number) > 0;
                    return (
                      <td key={c.key} className="px-2 py-1.5 text-center">
                        <Cell filled={filled} count={c.bool ? undefined : (v as number)} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
