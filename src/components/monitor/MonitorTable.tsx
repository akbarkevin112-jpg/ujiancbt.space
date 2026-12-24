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
import clsx from "clsx";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Icon from "@/components/ui/icon";
import FilterTiles, { type FilterTile } from "@/components/ui/filter-tiles";
import { DropdownItem, DropdownMenu } from "@/components/ui/dropdown-menu";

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
  /** Token & Kode Pengawas; null = tidak ditampilkan (mis. guru dengan akses rekap saja). */
  codes?: { token: string | null; proctor_pin: string | null } | null;
  serverTime: string;
  /**
   * Default false = refresh MANUAL: tanpa realtime & tanpa polling; data hanya
   * dimuat ulang saat pengawas menekan Refresh (hemat kuota database). true =
   * realtime + refresh otomatis seperti dulu.
   */
  autoRefresh?: boolean;
}

const FIELD_CLASS =
  "focus-ring h-9 rounded-[var(--radius-md)] border border-[var(--color-border-light)] bg-[var(--color-surface)] px-3 text-[15px] text-[var(--color-text)]";

type MonitorFilter = "ALL" | "melanggar" | MonitorSession["status"];
type MonitorSort = "perhatian" | "progres" | "nama" | "skor";

function isFinalStatus(status: MonitorSession["status"]) {
  return status === "submitted" || status === "time_expired" || status === "exit_verified";
}

/** Urutan "perlu perhatian": melanggar & masih mengerjakan → belum mulai → mengerjakan → selesai. */
function attentionRank(s: MonitorSession) {
  if (s.infraction_count > 0 && !isFinalStatus(s.status)) return 0;
  if (s.status === "login") return 1;
  if (s.status === "in_progress") return 2;
  return 3;
}

function formatClock(value: string | Date | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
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
  codes = null,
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
  const [filter, setFilter] = useState<MonitorFilter>("ALL");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<MonitorSort>("perhatian");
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

  // Saringan kelas & cari: dasar angka ringkasan.
  const baseSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter(
      (s) => (filterKelas === "ALL" || s.kelas === filterKelas) && (!q || s.nama.toLowerCase().includes(q))
    );
  }, [sessions, filterKelas, search]);

  const filteredSessions = useMemo(() => {
    const list = baseSessions.filter((s) =>
      filter === "ALL" ? true : filter === "melanggar" ? s.infraction_count > 0 : s.status === filter
    );
    const byName = (a: MonitorSession, b: MonitorSession) => a.nama.localeCompare(b.nama, "id");
    // Skor akhir bila sudah selesai; selain itu skor sementara dari jawaban sejauh ini.
    const scoreOf = (x: MonitorSession) => x.score ?? (totalBobot > 0 ? (x.live_score / totalBobot) * 100 : 0);
    return list.sort((a, b) => {
      if (sortBy === "perhatian") return attentionRank(a) - attentionRank(b) || byName(a, b);
      if (sortBy === "progres") return a.answered_count - b.answered_count || byName(a, b);
      if (sortBy === "skor") return scoreOf(b) - scoreOf(a) || byName(a, b);
      return byName(a, b);
    });
  }, [baseSessions, filter, sortBy, totalBobot]);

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

  // Angka ringkasan dihitung dari siswa yang lolos saringan kelas & cari.
  const stats = {
    total: baseSessions.length,
    melanggar: baseSessions.filter((s) => s.infraction_count > 0).length,
    login: baseSessions.filter((s) => s.status === "login").length,
    in_progress: baseSessions.filter((s) => s.status === "in_progress").length,
    submitted: baseSessions.filter((s) => s.status === "submitted").length,
    time_expired: baseSessions.filter((s) => s.status === "time_expired").length,
    exit_verified: baseSessions.filter((s) => s.status === "exit_verified").length,
  };
  const doneCount = stats.submitted + stats.time_expired + stats.exit_verified;
  const violators = sessions.filter((s) => s.infraction_count > 0 && !isFinalStatus(s.status));
  const sebCodeExpired = Boolean(
    sebQuitCode?.expires_at && new Date(sebQuitCode.expires_at).getTime() < currentTimeMs
  );

  const tiles: FilterTile<MonitorFilter>[] = [
    { key: "ALL", label: "Semua", value: stats.total },
    { key: "melanggar", tone: "danger", label: "Melanggar", value: stats.melanggar, sub: stats.melanggar > 0 ? "perlu didatangi" : undefined, alert: stats.melanggar > 0 },
    { key: "login", label: "Belum mulai", value: stats.login, sub: stats.login > 0 ? "sudah login" : undefined },
    { key: "in_progress", tone: "info", label: "Mengerjakan", value: stats.in_progress },
    { key: "submitted", tone: "success", label: "Dikumpulkan", value: stats.submitted },
    { key: "time_expired", tone: "warning", label: "Waktu habis", value: stats.time_expired },
    { key: "exit_verified", label: "Keluar SEB", value: stats.exit_verified },
  ];

  return (
    <div className="space-y-5">
      {violators.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[var(--radius-lg)] border border-[var(--color-danger)]/35 bg-[var(--color-danger-bg)] px-4 py-3 text-[15px]"
        >
          <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--color-danger)]" />
          <p className="min-w-0 flex-1">
            <strong className="font-semibold text-[var(--color-danger-fg)]">
              {violators.length} siswa melanggar:
            </strong>{" "}
            {violators
              .slice(0, 3)
              .map((s) => s.nama)
              .join(", ")}
            {violators.length > 3 && ` dan ${violators.length - 3} lainnya`}. Datangi komputernya; bila layarnya terkunci, ketik
            Kode Pengawas.
          </p>
          <Button size="sm" variant="secondary" onClick={() => setFilter("melanggar")}>
            Tampilkan {violators.length} siswa
          </Button>
        </div>
      )}

      {/* Kode yang dibutuhkan pengawas, berdampingan. */}
      <div className="grid gap-3 md:grid-cols-3">
        {codes && <CodeBox label="Token untuk siswa" value={codes.token} hint="tulis di papan tulis" />}
        {codes && <CodeBox label="Kode Pengawas" value={codes.proctor_pin} hint="buka layar siswa yang terkunci" masked />}
        <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
          <p className="text-sm text-[var(--color-text-muted)]">Kode keluar SEB</p>
          {sebQuitCode && !sebCodeExpired ? (
            <div className="mt-0.5 flex items-center justify-between gap-2">
              <span className="font-mono text-xl font-semibold tracking-[0.12em]">{sebQuitCode.code}</span>
              <CopyButton value={sebQuitCode.code} label="Salin kode keluar SEB" />
            </div>
          ) : (
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-[var(--color-danger-fg)]">
                {sebCodeExpired ? "Kode kedaluwarsa" : "Belum ada kode aktif"}
              </span>
              <Link href={sebCodesPath} className="text-sm font-medium text-[var(--color-primary-light)] hover:underline">
                Kelola kode
              </Link>
            </div>
          )}
          <p className="mt-0.5 text-[13px] text-[var(--color-text-muted)]">tutup SEB setelah mengumpulkan</p>
        </div>
      </div>

      <section className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <h2 className="text-lg font-semibold">Siswa</h2>
          <div className="flex flex-wrap items-center gap-3">
            {/* Jam dirender ulang tiap detik di browser; zona waktu server bisa beda. */}
            <span suppressHydrationWarning className="inline-flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
              <span
                aria-hidden="true"
                className={clsx(
                  "h-2 w-2 rounded-full",
                  !autoRefresh
                    ? "bg-[var(--color-text-muted)]"
                    : isRealtimeConnected
                      ? "bg-[var(--color-nav)]"
                      : "bg-[var(--color-danger)]"
                )}
              />
              {autoRefresh
                ? `${isRealtimeConnected ? "Realtime" : "Realtime terputus"} · diperbarui ${formatClock(lastUpdated)}`
                : `Data per ${formatClock(lastUpdated)}`}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleRefresh()}
              disabled={isRefreshing}
              title={autoRefresh ? undefined : "Monitor tidak memperbarui sendiri: tekan untuk data terbaru (hemat kuota database)."}
            >
              {isRefreshing ? "Memperbarui…" : "Refresh"}
            </Button>
            <TutorialLink id="B6" />
          </div>
        </div>

        <FilterTiles<MonitorFilter> label="Saring siswa" tiles={tiles} active={filter} onChange={setFilter} className="border-t" />

        <div className="flex items-center gap-3.5 border-b border-[var(--color-border)] px-5 py-3 text-sm text-[var(--color-text-muted)]">
          <span className="whitespace-nowrap">
            <strong className="font-semibold text-[var(--color-text)]">
              {doneCount} dari {stats.total}
            </strong>{" "}
            sudah selesai
          </span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-surface-hover)]">
            <span
              className="block h-full bg-[var(--color-success)] transition-all duration-500"
              style={{ width: stats.total > 0 ? `${(doneCount / stats.total) * 100}%` : "0%" }}
            />
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-5 py-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="relative">
              <span className="sr-only">Cari nama siswa</span>
              <Icon
                name="search"
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]"
              />
              <input
                type="search"
                placeholder="Cari nama siswa"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={clsx(FIELD_CLASS, "w-60 pl-9")}
              />
            </label>
            <select aria-label="Kelas" value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)} className={FIELD_CLASS}>
              <option value="ALL">Semua kelas</option>
              {uniqueClasses.map((kelas) => (
                <option key={kelas} value={kelas}>
                  {kelas}
                </option>
              ))}
            </select>
          </div>
          <select aria-label="Urutkan" value={sortBy} onChange={(e) => setSortBy(e.target.value as MonitorSort)} className={FIELD_CLASS}>
            <option value="perhatian">Perlu perhatian dulu</option>
            <option value="progres">Progres paling sedikit</option>
            <option value="nama">Nama A–Z</option>
            <option value="skor">Skor tertinggi</option>
          </select>
        </div>

        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-3 bg-[var(--color-nav)] px-5 py-2.5 text-white">
            <span className="text-sm font-medium">{selected.size} siswa dipilih</span>
            <button
              type="button"
              onClick={clearSelection}
              disabled={isDeleting}
              className="ml-auto text-sm text-white/80 hover:text-white disabled:opacity-50"
            >
              Batal pilih
            </button>
            <button
              type="button"
              onClick={() => setPendingDelete({ ids: [...selected], label: `${selected.size} data siswa terpilih` })}
              disabled={isDeleting}
              className="rounded-[var(--radius-md)] bg-[var(--color-danger)] px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              Hapus data terpilih
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-[15px]">
            <thead>
              <tr className="text-[13px] text-[var(--color-text-muted)]">
                <th scope="col" className="w-10 border-b border-[var(--color-border)] py-2.5 pl-5">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Pilih semua siswa"
                    className={CHECKBOX_CLASS}
                  />
                </th>
                <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Siswa</th>
                <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Status</th>
                <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Login</th>
                <th scope="col" className="w-[24%] border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Progres jawaban</th>
                <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 font-semibold">Peringatan</th>
                <th scope="col" className="border-b border-[var(--color-border)] px-3 py-2.5 text-right font-semibold">Skor</th>
                <th scope="col" className="border-b border-[var(--color-border)] py-2.5 pl-3 pr-5">
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-[var(--color-text-muted)]">
                    {sessions.length === 0
                      ? "Belum ada siswa yang bergabung ke ujian ini."
                      : "Tidak ada siswa yang cocok dengan saringan ini."}
                  </td>
                </tr>
              ) : (
                filteredSessions.map((s) => {
                  const isDone = isFinalStatus(s.status);
                  const flagged = s.infraction_count > 0 && !isDone;
                  const unfinished = isDone && s.answered_count < totalQuestions;
                  return (
                    <tr
                      key={s.id}
                      className={clsx(
                        "border-b border-[var(--color-border)] last:border-0",
                        flagged && "bg-[var(--color-danger-bg)]"
                      )}
                    >
                      <td className="w-10 py-3 pl-5">
                        <input
                          type="checkbox"
                          checked={selected.has(s.id)}
                          onChange={() => toggleSelect(s.id)}
                          aria-label={`Pilih ${s.nama}`}
                          className={CHECKBOX_CLASS}
                        />
                      </td>
                      <th scope="row" className="px-3 py-3 font-normal">
                        <span className="block font-medium">{s.nama}</span>
                        <span className="block text-[13px] text-[var(--color-text-muted)]">{s.kelas}</span>
                      </th>
                      <td className="px-3 py-3">
                        <StatusLabel status={s.status} />
                        <span suppressHydrationWarning className="block text-[13px] text-[var(--color-text-muted)]">
                          {s.status === "login" ? (
                            "belum mulai"
                          ) : isDone ? (
                            s.status === "exit_verified" ? "SEB ditutup" : "selesai"
                          ) : (
                            <>
                              sisa{" "}
                              <RemainingTime
                                waktuSelesai={
                                  durasiPerSiswa
                                    ? new Date(getSessionDeadlineMs(timingExam, s, currentTimeMs + offset)).toISOString()
                                    : waktuSelesai
                                }
                                now={new Date(currentTimeMs)}
                                offset={offset}
                              />
                            </>
                          )}
                        </span>
                      </td>
                      <td suppressHydrationWarning className="whitespace-nowrap px-3 py-3 text-sm tabular-nums">
                        {formatClock(s.waktu_login)}
                        {s.waktu_selesai_pengerjaan && (
                          <span className="block text-[13px] text-[var(--color-text-muted)]">s/d {formatClock(s.waktu_selesai_pengerjaan)}</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <ProgressBar
                          answered={s.answered_count}
                          total={totalQuestions}
                          tone={flagged ? "danger" : unfinished ? "warning" : "default"}
                        />
                      </td>
                      <td className="px-3 py-3">
                        {s.infraction_count > 0 ? (
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-medium text-[var(--color-danger-fg)]">
                            <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-[var(--color-danger)]" />
                            Melanggar {s.infraction_count}×
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-sm font-medium text-[var(--color-success-fg)]">
                            <Icon name="check" size={14} strokeWidth={2.4} />
                            Aman
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {s.score !== null && s.score !== undefined ? (
                          <span className="text-[17px] font-semibold tabular-nums">{s.score}</span>
                        ) : (
                          <span className="text-[var(--color-text-muted)]">—</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right">
                        <DropdownMenu label={`Aksi untuk ${s.nama}`}>
                          <DropdownItem tone="danger" onClick={() => setPendingDelete({ ids: [s.id], label: s.nama })} disabled={isDeleting}>
                            Hapus data siswa
                          </DropdownItem>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="border-t border-[var(--color-border)] px-5 py-3 text-sm text-[var(--color-text-muted)]">
          Menampilkan {filteredSessions.length} dari {sessions.length} siswa
          {sortBy === "perhatian" && " · yang melanggar dan yang belum mulai selalu di atas"}
        </div>
      </section>

      <LiveRankingBoard
        sessions={baseSessions}
        totalBobot={totalBobot}
        badge={autoRefresh ? "diperbarui otomatis" : `data per ${formatClock(lastUpdated)}`}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title={
          pendingDelete && pendingDelete.ids.length > 1
            ? `Hapus ${pendingDelete.ids.length} data siswa?`
            : "Hapus data siswa ini?"
        }
        description={
          pendingDelete
            ? `Log ujian "${pendingDelete.label}" beserta SELURUH datanya (jawaban, skor, pelanggaran) akan dihapus permanen dari ujian ini. Tindakan ini tidak bisa dibatalkan.`
            : ""
        }
        confirmLabel={pendingDelete && pendingDelete.ids.length > 1 ? "Ya, hapus semua" : "Ya, hapus"}
        tone="danger"
        loading={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

// === Sub-komponen ===

function StatusLabel({ status }: { status: MonitorSession["status"] }) {
  if (status === "in_progress") return <Badge variant="info">Mengerjakan</Badge>;
  if (status === "submitted") return <Badge variant="success">Dikumpulkan</Badge>;
  if (status === "time_expired") return <Badge variant="warning">Waktu habis</Badge>;
  if (status === "exit_verified") return <Badge variant="success">Keluar SEB</Badge>;
  return <Badge variant="neutral">Login</Badge>;
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1400);
      }}
      aria-label={label}
      className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-[var(--radius-md)] px-2 text-sm text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
    >
      <Icon name={copied ? "check" : "copy"} size={15} />
      {copied ? "Tersalin" : "Salin"}
    </button>
  );
}

function CodeBox({ label, value, hint, masked = false }: { label: string; value: string | null; hint: string; masked?: boolean }) {
  const [shown, setShown] = useState(!masked);
  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
      <p className="text-sm text-[var(--color-text-muted)]">{label}</p>
      {value ? (
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <span className="font-mono text-xl font-semibold tracking-[0.12em]">{shown ? value : "•".repeat(Math.max(4, value.length))}</span>
          <span className="flex items-center">
            {masked && (
              <button
                type="button"
                onClick={() => setShown((v) => !v)}
                aria-label={shown ? `Sembunyikan ${label}` : `Tampilkan ${label}`}
                title="Disembunyikan supaya tidak terbaca siswa dari layar"
                className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]"
              >
                <Icon name="eye" size={16} />
              </button>
            )}
            <CopyButton value={value} label={`Salin ${label}`} />
          </span>
        </div>
      ) : (
        <p className="mt-1 text-sm font-medium text-[var(--color-danger-fg)]">Belum diisi di Pengaturan</p>
      )}
      <p className="mt-0.5 text-[13px] text-[var(--color-text-muted)]">{hint}</p>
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
  /** Merah: melanggar. Kuning: dikumpulkan sebelum semua soal terjawab. */
  tone?: "default" | "warning" | "danger";
}) {
  if (total === 0) return <span className="text-sm text-[var(--color-text-muted)]">—</span>;

  // Cap answered at total to handle realtime over-counting
  const safeAnswered = Math.min(answered, total);
  const pct = Math.round((safeAnswered / total) * 100);

  return (
    <div className="flex items-center gap-2.5">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--color-surface-hover)]">
        <div
          className={clsx(
            "h-full rounded-full transition-all duration-300",
            tone === "danger"
              ? "bg-[var(--color-danger)]"
              : tone === "warning"
                ? "bg-[var(--color-warning)]"
                : safeAnswered === total
                  ? "bg-[var(--color-success)]"
                  : "bg-[var(--color-primary)]"
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-14 text-right text-[13px] tabular-nums text-[var(--color-text-muted)]">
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
  const remainingMs = new Date(waktuSelesai).getTime() - (now.getTime() + offset);
  const remaining = formatRemainingTime(waktuSelesai, now.toISOString(), offset);
  const isUrgent = remainingMs > 0 && remainingMs <= 5 * 60 * 1000;

  return (
    <span
      suppressHydrationWarning
      className={clsx(
        "font-mono tabular-nums",
        remainingMs <= 0 || isUrgent ? "font-semibold text-[var(--color-danger-fg)]" : "text-[var(--color-text-muted)]"
      )}
    >
      {remaining}
    </span>
  );
}
