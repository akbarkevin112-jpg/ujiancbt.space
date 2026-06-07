"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import type { PlatformInstitution } from "@/app/actions/platform";

function cell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Ekspor daftar sekolah ke CSV (sisi-klien; data sudah dimuat di halaman). */
export default function PlatformExportButton({ institutions }: { institutions: PlatformInstitution[] }) {
  const [busy, setBusy] = useState(false);

  const exportCsv = () => {
    setBusy(true);
    try {
      const header = [
        "Sekolah", "Slug", "Status", "Paket", "Kuota", "Override Kuota",
        "Guru", "Guru Pending", "Ujian", "Total Sesi", "Aktif Sekarang",
        "Sesi Minggu Ini", "Founding", "Dibuat", "Admin", "Telp Admin",
      ];
      const rows = [header.map(cell).join(",")];
      for (const i of institutions) {
        rows.push(
          [
            i.nama, i.slug ?? "", i.status, i.effectivePlanLabel,
            i.maxConcurrentStudents, i.maxStudentsOverride ?? "",
            i.teacherCount, i.pendingTeacherCount, i.examCount, i.studentSessionCount,
            i.activeNow, i.sessionsThisWeek, i.founding ? "ya" : "tidak",
            new Date(i.createdAt).toISOString().split("T")[0], i.adminName ?? "", i.adminPhone ?? "",
          ].map(cell).join(",")
        );
      }
      const csv = "﻿" + rows.join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `sekolah-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" size="sm" variant="secondary" onClick={exportCsv} loading={busy} disabled={institutions.length === 0}>
      Ekspor CSV
    </Button>
  );
}
