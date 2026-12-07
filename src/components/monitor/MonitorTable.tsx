"use client";

import TutorialLink from "@/components/tutorial/TutorialLink";
import { useState, useEffect, useCallback, useRef, useMemo, useTransition } from "react";
import { createClient } from "@/lib/supabase/client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  getMonitorPayload,
  deleteStudentSessions,
  type MonitorSebQuitCode,
  type MonitorSession,
} from "@/app/actions/monitor";
import { getExamEffectiveEndMs, getSessionDeadlineMs } from "@/lib/exam-timing";
import { STUDENT_STATUS_VALUES } from "@/types";
import ConfirmDialog from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import LiveRankingBoard from "./LiveRankingBoard";

/** Jeda minimum refresh akibat event jawaban (throttle) — hemat CPU & egress database. */
const ANSWER_REFRESH_MS = 20_000;
/** Refresh berkala jaring pengaman (hanya saat tab terlihat & ujian sedang berjalan). */
const SAFETY_REFRESH_MS = 60_000;
/** Di luar jendela ini (dan tanpa siswa aktif) monitor berhenti polling otomatis. */
const POLL_BEFORE_START_MS = 30 * 60_000;
const POLL_AFTER_END_MS = 15 * 60_000;

const CHECKBOX_CLASS =
  "h-4 w-4 shrink-0 cursor-pointer rounded border-[var(--color-border)] accent-[var(--color-primary)]";

// === Tipe & Konstanta ===

interface MonitorTableProps {
  examId: string;
  initialSessions: MonitorSession[];
  totalQuestions: number;
  waktuMulai: string;
  waktuSelesai: string;
  /** Mode durasi per siswa (menit): sisa waktu dihitung per siswa. null = semua berhenti di waktuSelesai. */
  durasiPerSiswa?: number | null;
  initialSebQuitCode: MonitorSebQuitCode | null;
  serverTime: string;
  /**
   * Default false = refresh MANUAL: tanpa realtime & tanpa polling; data hanya
   * dimuat ulang saat pengawas menekan Refresh (hemat kuota database). true =
   * realtime + refresh otomatis seperti dulu.
   */
  autoRefresh?: boolean;
}

const STATUS_CONFIG: Record<
  MonitorSession["status"],
  { label: string; bg: string; text: string; dot: string }
> = {
  login: {
    label: "Login",
    bg: "bg-slate-500/15",
    text: "text-slate-400",
    dot: "bg-slate-400",
  },
  in_progress: {
    label: "Mengerjakan",
    bg: "bg-[var(--color-info-bg)]",
    text: "text-[var(--color-info-fg)]",
    dot: "bg-blue-400",
  },
  submitted: {
    label: "Dikumpulkan",
    bg: "bg-[var(--color-success-bg)]",
    text: "text-[var(--color-success-fg)]",
    dot: "bg-emerald-400",
  },
  time_expired: {
    label: "Waktu Habis",
    bg: "bg-[var(--color-warning-bg)]",
    text: "text-[var(--color-warning-fg)]",
    dot: "bg-amber-400",
  },
  exit_verified: {
    label: "Keluar",
    bg: "bg-[var(--color-accent-bg)]",
    text: "text-[var(--color-accent-fg)]",
    dot: "bg-purple-400",
  },
};

const STATUS_FILTERS = [
  { value: "ALL", label: "Semua Status" },
  ...STUDENT_STATUS_VALUES.map((status) => ({
    value: status,
    label: STATUS_CONFIG[status].label,
  })),
];

function isFinalStatus(status: MonitorSession["status"]) {
  return status === "submitted" || status === "time_expired" || status === "exit_verified";
}

function StatusBadge({ status }: { status: MonitorSession["status"] }) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${config.bg} ${config.text}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${config.dot} ${
          status === "in_progress" ? "animate-pulse" : ""
        }`}
      />
      {config.label}
    </span>
  );
}

function formatTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatRemainingTime(
  waktuSelesai: string,
  serverTime: string,
  offset: number
): string {
  const endMs = new Date(waktuSelesai).getTime();
  const nowMs = Date.now() + offset;
  const remainingMs = endMs - nowMs;

  if (remainingMs <= 0) return "00:00";

  const totalSec = Math.floor(remainingMs / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// === Komponen Utama ===

export default function MonitorTable({
  examId,
  initialSessions,
  totalQuestions,
  totalBobot,
  waktuMulai,
  waktuSelesai,
  durasiPerSiswa = null,
  initialSebQuitCode,
  serverTime,
  autoRefresh = false,
}: MonitorTableProps & { totalBobot: number }) {
  const timingExam = { waktu_mulai: waktuMulai, waktu_selesai: waktuSelesai, durasi_per_siswa: durasiPerSiswa };
  const [sessions, setSessions] = useState<MonitorSession[]>(initialSessions);
  const [sebQuitCode, setSebQuitCode] = useState<MonitorSebQuitCode | null>(initialSebQuitCode);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [filterKelas, setFilterKelas] = useState("ALL");
  const [filterStatus, setFilterStatus] = useState<"ALL" | MonitorSession["status"]>("ALL");
  const [copiedSebCode, setCopiedSebCode] = useState(false);
  const [currentTimeMs, setCurrentTimeMs] = useState(() => Date.now());
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const staleRef = useRef(false);
  const pathname = usePathname();
  const sebCodesPath = pathname.startsWith("/teacher") ? "/teacher/seb-codes" : "/admin/seb-codes";

  // Hapus log/sesi siswa (satuan atau beberapa).
  const toast = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<{ ids: string[]; label: string } | null>(null);
  const [isDeleting, startDelete] = useTransition();

  // Hitung offset server vs client
  const [offset, setOffset] = useState(0);
  useEffect(() => {
// eslint-disable-next-line react-hooks/set-state-in-effect
    setOffset(new Date(serverTime).getTime() - Date.now());
  }, [serverTime]);

  // Tick setiap detik untuk update countdown
  useEffect(() => {
    const timer = setInterval(() => setCurrentTimeMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Manual refresh
  const handleRefresh = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) setIsRefreshing(true);
    try {
      const result = await getMonitorPayload(examId);
      if (result.data) {
        setSessions(result.data.sessions);
        setSebQuitCode(result.data.sebQuitCode);
        setLastUpdated(new Date());
      }
    } finally {
      if (!options?.silent) setIsRefreshing(false);
    }
  }, [examId]);

  // Polling otomatis hanya perlu saat ujian bisa berubah: ada siswa login/mengerjakan,
  // atau masih di sekitar jadwal ujian. Monitor yang dibiarkan terbuka setelah ujian
  // selesai tidak terus menarik data (tombol Refresh manual tetap jalan).
  const sessionsRef = useRef(sessions);
  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);
  const isExamLive = useCallback(() => {
    if (sessionsRef.current.some((s) => s.status === "login" || s.status === "in_progress")) return true;
    const now = Date.now();
    const start = Date.parse(waktuMulai);
    // Mode durasi per siswa: ujian baru benar-benar usai di waktu_selesai + durasi.
    const end = getExamEffectiveEndMs({
      waktu_mulai: waktuMulai,
      waktu_selesai: waktuSelesai,
      durasi_per_siswa: durasiPerSiswa,
    });
    if (Number.isFinite(start) && now < start - POLL_BEFORE_START_MS) return false;
    if (Number.isFinite(end) && now > end + POLL_AFTER_END_MS) return false;
    return true;
  }, [waktuMulai, waktuSelesai, durasiPerSiswa]);

  // Throttle (bukan debounce): saat ujian ramai, event jawaban datang terus-menerus
  // dan debounce 0,8 dtk dulu memicu refresh tiap 1–2 dtk per tab pengawas (boros
  // CPU server). Sekarang paling banyak sekali per ANSWER_REFRESH_MS. Status login/
  // selesai/pelanggaran tetap instan lewat event student_sessions.
  const scheduleAccurateRefresh = useCallback(() => {
    if (refreshTimerRef.current) return;
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      if (document.visibilityState === "hidden") {
        staleRef.current = true; // disegarkan saat tab dibuka lagi
        return;
      }
      void handleRefresh({ silent: true });
    }, ANSWER_REFRESH_MS);
  }, [handleRefresh]);

  const uniqueClasses = useMemo(() => {
    return Array.from(new Set(sessions.map((s) => s.kelas).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, "id-ID", { numeric: true })
    );
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      const classMatch = filterKelas === "ALL" || s.kelas === filterKelas;
      const statusMatch = filterStatus === "ALL" || s.status === filterStatus;
      return classMatch && statusMatch;
    });
  }, [sessions, filterKelas, filterStatus]);

  // === Seleksi & hapus log siswa ===
  const visibleIds = useMemo(() => filteredSessions.map((s) => s.id), [filteredSessions]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleSelectAll = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (visibleIds.every((id) => next.has(id))) visibleIds.forEach((id) => next.delete(id));
      else visibleIds.forEach((id) => next.add(id));
      return next;
    });
  const clearSelection = () => setSelected(new Set());

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const ids = pendingDelete.ids;
    startDelete(async () => {
      const res = await deleteStudentSessions(examId, ids);
      if (res?.error) {
        toast.error(res.error);
      } else {
        setSessions((prev) => prev.filter((s) => !ids.includes(s.id)));
        setSelected((prev) => {
          const next = new Set(prev);
          ids.forEach((id) => next.delete(id));
          return next;
        });
        toast.success(`${res.deleted ?? ids.length} data siswa berhasil dihapus.`);
      }
      setPendingDelete(null);
    });
  };

  // Supabase Realtime subscriptions
  useEffect(() => {
    if (!autoRefresh) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`monitor-${examId}`)
      // Perubahan pada student_sessions (login, status change, score update)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "student_sessions",
          filter: `exam_id=eq.${examId}`,
        },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const newRow = payload.new as MonitorSession & { exam_id: string };
            setSessions((prev) => {
              // Cek duplikat
              if (prev.some((s) => s.id === newRow.id)) return prev;
              return [
                ...prev,
                {
                  id: newRow.id,
                  nama: newRow.nama,
                  kelas: newRow.kelas,
                  status: STUDENT_STATUS_VALUES.includes(newRow.status)
                    ? newRow.status
                    : "login",
                  waktu_login: newRow.waktu_login,
                  waktu_mulai_pengerjaan: newRow.waktu_mulai_pengerjaan ?? null,
                  ulang_status: newRow.ulang_status ?? null,
                  waktu_selesai_pengerjaan: newRow.waktu_selesai_pengerjaan,
                  score: newRow.score,
                  live_score: newRow.live_score || 0,
                  answered_count: 0,
                  infraction_count: newRow.infraction_count || 0,
                },
              ];
            });
            setLastUpdated(new Date());
          }
          if (payload.eventType === "UPDATE") {
            const updated = payload.new as MonitorSession & { exam_id: string };
            setSessions((prev) =>
              prev.map((s) =>
                s.id === updated.id
                  ? {
                      ...s,
                      status: STUDENT_STATUS_VALUES.includes(updated.status)
                        ? updated.status
                        : "login",
                      waktu_mulai_pengerjaan: updated.waktu_mulai_pengerjaan ?? s.waktu_mulai_pengerjaan ?? null,
                      ulang_status: updated.ulang_status ?? null,
                      waktu_selesai_pengerjaan: updated.waktu_selesai_pengerjaan,
                      score: updated.score,
                      infraction_count: updated.infraction_count,
                    }
                  : s
              )
            );
            setLastUpdated(new Date());
          }
        }
      )
      // Sesi dihapus (mis. guru menghapus log siswa) — sinkronkan ke pemantau lain.
      // Tanpa filter exam_id karena payload DELETE hanya membawa primary key;
      // filter dilakukan di klien (hanya buang bila id ada di daftar kita).
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "student_sessions" },
        (payload) => {
          const removedId = (payload.old as { id?: string } | null)?.id;
          if (!removedId) return;
          setSessions((prev) =>
            prev.some((s) => s.id === removedId) ? prev.filter((s) => s.id !== removedId) : prev
          );
          setSelected((prev) => {
            if (!prev.has(removedId)) return prev;
            const next = new Set(prev);
            next.delete(removedId);
            return next;
          });
          setLastUpdated(new Date());
        }
      )
      // Perubahan pada student_answers (siswa menjawab soal)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "student_answers",
        },
        (payload) => {
          if (
            payload.eventType === "INSERT" ||
            payload.eventType === "UPDATE" ||
            payload.eventType === "DELETE"
          ) {
            scheduleAccurateRefresh();
            setLastUpdated(new Date());
          }
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
        refreshTimerRef.current = null; // wajib: throttle menganggap non-null = terjadwal
      }
      supabase.removeChannel(channel);
    };
  }, [examId, scheduleAccurateRefresh, autoRefresh]);

  // Safety net: refresh berkala (silent) agar progres & skor tetap AKURAT meski
  // ada event realtime yang terlewat/di-drop saat jaringan ujian padat, atau
  // koneksi realtime sempat putus. Re-fetch memakai agregasi DB (RPC) yang akurat,
  // jadi monitor mengoreksi diri sendiri tanpa pengawas harus menekan Refresh.
  // Tab yang disembunyikan tidak ikut polling; begitu dibuka lagi langsung segar.
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      if (document.visibilityState === "hidden") {
        staleRef.current = true;
        return;
      }
      if (!isExamLive()) return;
      void handleRefresh({ silent: true });
    }, SAFETY_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible" && staleRef.current) {
        staleRef.current = false;
        void handleRefresh({ silent: true });
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [handleRefresh, isExamLive, autoRefresh]);

  // Hitung statistik
  const stats = {
    total: filteredSessions.length,
    login: filteredSessions.filter((s) => s.status === "login").length,
    in_progress: filteredSessions.filter((s) => s.status === "in_progress").length,
    submitted: filteredSessions.filter((s) => s.status === "submitted").length,
    time_expired: filteredSessions.filter((s) => s.status === "time_expired").length,
    exit_verified: filteredSessions.filter((s) => s.status === "exit_verified").length,
  };
  const doneCount = stats.submitted + stats.time_expired + stats.exit_verified;
  const sebCodeExpired = Boolean(
    sebQuitCode?.expires_at && new Date(sebQuitCode.expires_at).getTime() < currentTimeMs
  );

  const copySebQuitCode = useCallback(async () => {
    if (!sebQuitCode?.code) return;
    await navigator.clipboard.writeText(sebQuitCode.code);
    setCopiedSebCode(true);
    window.setTimeout(() => setCopiedSebCode(false), 1400);
  }, [sebQuitCode]);

  return (
    <div className="space-y-6">
      {/* Connection Status Bar */}
      <div className="flex flex-wrap items-center gap-3">
        {autoRefresh ? (
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${
                isRealtimeConnected
                  ? "bg-emerald-400 animate-pulse"
                  : "bg-red-400"
              }`}
            />
            <span className="text-xs text-[var(--color-text-muted)]">
              {isRealtimeConnected ? "Realtime aktif" : "Realtime terputus"}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--color-text-muted)]" />
            <span className="text-xs text-[var(--color-text-muted)]">
              Refresh manual — tekan tombol Refresh di atas papan peringkat
            </span>
          </div>
        )}
        <TutorialLink id="B6" />
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
            Kode Keluar SEB Ujian
          </p>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            Kode ini hanya valid untuk peserta pada ujian ini dan dapat dipakai setelah status siswa selesai.
          </p>
        </div>
        {sebQuitCode && !sebCodeExpired ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="rounded-lg border border-[var(--color-success)]/25 bg-[var(--color-success-bg)] px-4 py-2">
              <p className="text-[10px] font-bold uppercase text-[var(--color-success-fg)]">Aktif</p>
              <p className="font-mono text-xl font-black tracking-widest text-[var(--color-success-fg)]">
                {sebQuitCode.code}
              </p>
            </div>
            <button
              type="button"
              onClick={copySebQuitCode}
              className="h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)]"
              title="Salin Kode Keluar SEB"
            >
              {copiedSebCode ? "Tersalin" : "Copy"}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <span className="rounded-lg border border-[var(--color-warning)]/25 bg-[var(--color-warning-bg)] px-3 py-2 text-sm font-semibold text-[var(--color-warning-fg)]">
              {sebCodeExpired ? "Kode kedaluwarsa" : "Belum ada kode aktif"}
            </span>
            <Link
              href={sebCodesPath}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm font-semibold text-[var(--color-text)] transition-colors hover:bg-[var(--color-surface-hover)]"
            >
              Kelola Kode
            </Link>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase text-[var(--color-text-muted)]">
            Fokus Monitoring
          </p>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            {autoRefresh
              ? "Filter ini hanya mengubah tampilan pengawas, data realtime tetap berjalan di belakang."
              : "Filter ini hanya mengubah tampilan pengawas."}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={filterKelas}
            onChange={(event) => setFilterKelas(event.target.value)}
            className="h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm outline-none transition-colors focus:border-[var(--color-primary-light)]"
          >
            <option value="ALL">Semua Kelas</option>
            {uniqueClasses.map((kelas) => (
              <option key={kelas} value={kelas}>
                {kelas}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(event) =>
              setFilterStatus(event.target.value as "ALL" | MonitorSession["status"])
            }
            className="h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm outline-none transition-colors focus:border-[var(--color-primary-light)]"
          >
            {STATUS_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total Siswa" value={stats.total} color="text-[var(--color-text)]" />
        <StatCard label="Login" value={stats.login} color="text-slate-400" />
        <StatCard label="Mengerjakan" value={stats.in_progress} color="text-[var(--color-info-fg)]" />
        <StatCard label="Dikumpulkan" value={stats.submitted} color="text-[var(--color-success-fg)]" />
        <StatCard label="Waktu Habis" value={stats.time_expired} color="text-[var(--color-warning-fg)]" />
        <StatCard label="Keluar" value={stats.exit_verified} color="text-[var(--color-accent-fg)]" />
      </div>

      {/* Refresh — tepat di atas papan peringkat (Top 5 & 5 Terbawah), satu blok */}
      <div className="space-y-3">
        <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[var(--color-text)]">Papan Peringkat</p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Data per {formatTime(lastUpdated.toISOString())}
              {autoRefresh ? " · diperbarui otomatis" : " · tekan Refresh untuk data terbaru"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={isRefreshing}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 16 16"
              fill="currentColor"
              className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
            >
              <path
                fillRule="evenodd"
                d="M13.836 2.477a.75.75 0 0 1 .75.75v3.182a.75.75 0 0 1-.75.75h-3.182a.75.75 0 0 1 0-1.5h1.37l-.84-.841a4.5 4.5 0 0 0-7.08.681.75.75 0 0 1-1.3-.75 6 6 0 0 1 9.44-.908l.84.84V3.227a.75.75 0 0 1 .75-.75Zm-.911 7.5A.75.75 0 0 1 13.199 11a6 6 0 0 1-9.44.908l-.84-.84v1.836a.75.75 0 0 1-1.5 0V9.722a.75.75 0 0 1 .75-.75h3.182a.75.75 0 0 1 0 1.5H3.98l.841.841a4.5 4.5 0 0 0 7.08-.681.75.75 0 0 1 1.025-.274Z"
                clipRule="evenodd"
              />
            </svg>
            {isRefreshing ? "Memperbarui..." : "Refresh"}
          </button>
        </div>

        {/* Live Ranking Board */}
        <LiveRankingBoard
          sessions={filteredSessions}
          totalBobot={totalBobot}
          badge={autoRefresh ? "Realtime Live" : `Per ${formatTime(lastUpdated.toISOString())}`}
        />
      </div>

      {/* Progress Bar */}
      <div>
        <div className="mb-1 flex items-center justify-between text-xs text-[var(--color-text-muted)]">
          <span>Progres Penyelesaian</span>
          <span>
            {doneCount} / {stats.total} siswa
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[var(--color-surface)]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-500"
            style={{
              width: stats.total > 0 ? `${(doneCount / stats.total) * 100}%` : "0%",
            }}
          />
        </div>
      </div>

      {/* Bulk action bar — hapus beberapa log siswa sekaligus */}
      {selected.size > 0 && (
        <div className="sticky top-16 z-20 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-danger-bg)] px-4 py-2.5 shadow-token-sm backdrop-blur-sm">
          <span className="text-sm font-bold text-[var(--color-text)]">
            {selected.size} siswa dipilih
          </span>
          <span className="mx-1 hidden h-5 w-px bg-[var(--color-border)] sm:block" />
          <button
            type="button"
            onClick={() =>
              setPendingDelete({ ids: [...selected], label: `${selected.size} data siswa terpilih` })
            }
            disabled={isDeleting}
            className="rounded-lg border border-[var(--color-danger)]/30 bg-[var(--color-surface)] px-3 py-1 text-xs font-bold text-[var(--color-danger-fg)] transition-colors hover:opacity-80 disabled:opacity-50"
          >
            Hapus data terpilih
          </button>
          <button
            type="button"
            onClick={clearSelection}
            disabled={isDeleting}
            className="ml-auto rounded-lg px-3 py-1 text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:text-[var(--color-text)] disabled:opacity-50"
          >
            Batal
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
              <th className="w-10 px-4 py-3 text-left">
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                  aria-label="Pilih semua siswa"
                  className={CHECKBOX_CLASS}
                />
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                #
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                Nama Siswa
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                Kelas
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                Status
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                Login
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                Selesai
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                Sisa Waktu
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                Jawaban
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                Peringatan
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                Skor
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold uppercase text-[var(--color-text-muted)]">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredSessions.length === 0 ? (
              <tr>
                <td
                  colSpan={12}
                  className="px-4 py-12 text-center text-[var(--color-text-muted)]"
                >
                  <div className="flex flex-col items-center gap-2">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      className="h-8 w-8 opacity-30"
                    >
                      <path d="M4.5 6.375a4.125 4.125 0 1 1 8.25 0 4.125 4.125 0 0 1-8.25 0ZM14.25 8.625a3.375 3.375 0 1 1 6.75 0 3.375 3.375 0 0 1-6.75 0ZM1.5 19.125a7.125 7.125 0 0 1 14.25 0v.003l-.001.119a.75.75 0 0 1-.363.63 13.067 13.067 0 0 1-6.761 1.873c-2.472 0-4.786-.684-6.76-1.873a.75.75 0 0 1-.364-.63l-.001-.122ZM17.25 19.128l-.001.144a2.25 2.25 0 0 1-.233.96 10.088 10.088 0 0 0 5.06-1.01.75.75 0 0 0 .42-.643 4.875 4.875 0 0 0-6.957-4.611 8.586 8.586 0 0 1 1.71 5.157v.003Z" />
                    </svg>
                    <p className="text-sm">
                      {sessions.length === 0
                        ? "Belum ada siswa yang bergabung ke ujian ini."
                        : "Tidak ada siswa yang cocok dengan filter monitoring."}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredSessions.map((s, idx) => {
                const isDone = isFinalStatus(s.status);
                const isActive = s.status === "in_progress";
                const hasIssue =
                  s.infraction_count > 0 ||
                  s.status === "time_expired" ||
                  (isDone && s.answered_count < totalQuestions);

                return (
                  <tr
                    key={s.id}
                    className={`border-b border-[var(--color-border)] transition-colors ${
                      hasIssue
                        ? "bg-[var(--color-danger-bg)]"
                        : isActive
                          ? "bg-[var(--color-info-bg)]"
                          : isDone
                            ? "bg-[var(--color-surface)]/50"
                            : ""
                    } hover:bg-[var(--color-surface-light)]`}
                  >
                    <td className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(s.id)}
                        onChange={() => toggleSelect(s.id)}
                        aria-label={`Pilih ${s.nama}`}
                        className={CHECKBOX_CLASS}
                      />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-muted)]">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3 font-medium">{s.nama}</td>
                    <td className="px-4 py-3 text-[var(--color-text-muted)]">
                      {s.kelas}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-muted)]">
                      {formatTime(s.waktu_login)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-muted)]">
                      {formatTime(s.waktu_selesai_pengerjaan)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {isDone ? (
                        <span className="text-[var(--color-text-muted)]">—</span>
                      ) : (
                        <RemainingTime
                          waktuSelesai={
                            durasiPerSiswa
                              ? new Date(getSessionDeadlineMs(timingExam, s, currentTimeMs + offset)).toISOString()
                              : waktuSelesai
                          }
                          now={new Date(currentTimeMs)}
                          offset={offset}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <ProgressBar
                        answered={s.answered_count}
                        total={totalQuestions}
                        tone={hasIssue ? "danger" : isDone ? "success" : "default"}
                      />
                    </td>
                    <td className="px-4 py-3">
                      {s.infraction_count > 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--color-danger-bg)] px-2 py-1 text-xs font-bold text-[var(--color-danger-fg)]">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
                          Melanggar ({s.infraction_count}x)
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--color-text-muted)] flex items-center gap-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-[var(--color-success-fg)]">
                            <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clipRule="evenodd" />
                          </svg>
                          Aman
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {s.score !== null && s.score !== undefined ? (
                        <span
                          className={`text-sm font-bold ${
                            s.score >= 75
                              ? "text-[var(--color-success-fg)]"
                              : s.score >= 50
                                ? "text-[var(--color-warning-fg)]"
                                : "text-[var(--color-danger-fg)]"
                          }`}
                        >
                          {s.score}
                        </span>
                      ) : (
                        <span className="text-[var(--color-text-muted)]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setPendingDelete({ ids: [s.id], label: s.nama })}
                        disabled={isDeleting}
                        title={`Hapus log & data ${s.nama}`}
                        aria-label={`Hapus log & data ${s.nama}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--color-border)] text-[var(--color-text-muted)] transition-colors hover:border-[var(--color-danger)]/40 hover:bg-[var(--color-danger-bg)] hover:text-[var(--color-danger-fg)] disabled:opacity-50"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                          <path fillRule="evenodd" d="M8.75 1a1 1 0 0 0-.96.725L7.42 3H4a.75.75 0 0 0 0 1.5h.293l.71 11.357A2 2 0 0 0 7 18h6a2 2 0 0 0 1.997-1.857L15.707 4.5H16A.75.75 0 0 0 16 3h-3.42l-.37-1.275A1 1 0 0 0 11.25 1h-2.5ZM8.5 7.5a.75.75 0 0 1 1.5 0v6a.75.75 0 0 1-1.5 0v-6Zm3.25-.75a.75.75 0 0 0-.75.75v6a.75.75 0 0 0 1.5 0v-6a.75.75 0 0 0-.75-.75Z" clipRule="evenodd" />
                        </svg>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete && pendingDelete.ids.length > 1
            ? `Hapus ${pendingDelete.ids.length} log siswa?`
            : "Hapus log siswa ini?"
        }
        description={
          pendingDelete
            ? `Log ujian "${pendingDelete.label}" beserta SELURUH datanya (jawaban, skor, pelanggaran) akan dihapus permanen dari ujian ini. Tindakan ini tidak bisa dibatalkan.`
            : ""
        }
        confirmLabel={
          pendingDelete && pendingDelete.ids.length > 1 ? "Ya, Hapus Semua" : "Ya, Hapus"
        }
        tone="danger"
        loading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

// === Sub-komponen ===

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-light)] p-4">
      <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}

function ProgressBar({
  answered,
  total,
  tone = "default",
}: {
  answered: number;
  total: number;
  tone?: "default" | "success" | "danger";
}) {
  if (total === 0) return <span className="text-xs text-[var(--color-text-muted)]">—</span>;

  // Cap answered at total to handle realtime over-counting
  const safeAnswered = Math.min(answered, total);
  const pct = Math.round((safeAnswered / total) * 100);
  const fillClass =
    tone === "danger"
      ? "bg-red-400"
      : tone === "success"
        ? "bg-emerald-400"
        : "bg-blue-400";

  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--color-surface)]">
        <div
          className={`h-full rounded-full transition-all duration-300 ${fillClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-[var(--color-text-muted)]">
        {safeAnswered}/{total}
      </span>
    </div>
  );
}

function RemainingTime({
  waktuSelesai,
  now,
  offset,
}: {
  waktuSelesai: string;
  now: Date;
  offset: number;
}) {
  const getRemainingTime = (waktuSelesai: string) => {
    const endMs = new Date(waktuSelesai).getTime();
    const nowMs = now.getTime() + offset;
    return endMs - nowMs;
  };

  const remainingMs = getRemainingTime(waktuSelesai);
  const remaining = formatRemainingTime(waktuSelesai, now.toISOString(), offset);

  const isUrgent = remainingMs > 0 && remainingMs <= 5 * 60 * 1000;
  const isCritical = remainingMs > 0 && remainingMs <= 1 * 60 * 1000;

  return (
    <span
      className={
        remainingMs <= 0
          ? "text-[var(--color-danger-fg)]"
          : isCritical
            ? "text-[var(--color-danger-fg)] animate-pulse font-bold"
            : isUrgent
              ? "text-[var(--color-warning-fg)] font-semibold"
              : "text-[var(--color-text-muted)]"
      }
    >
      {remaining}
    </span>
  );
}
