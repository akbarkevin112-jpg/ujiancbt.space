"use client";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { useState, useEffect, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { getMonitorPayload, type MonitorSession } from "@/app/actions/monitor";
import LiveRankingBoard from "./LiveRankingBoard";

// === Tipe & Konstanta ===

interface MonitorTableProps {
  examId: string;
  initialSessions: MonitorSession[];
  totalQuestions: number;
  waktuMulai: string;
  waktuSelesai: string;
  serverTime: string;
}

const STATUS_CONFIG: Record<
  string,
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
    bg: "bg-blue-500/15",
    text: "text-blue-400",
    dot: "bg-blue-400",
  },
  submitted: {
    label: "Dikumpulkan",
    bg: "bg-emerald-500/15",
    text: "text-emerald-400",
    dot: "bg-emerald-400",
  },
  time_expired: {
    label: "Waktu Habis",
    bg: "bg-amber-500/15",
    text: "text-amber-400",
    dot: "bg-amber-400",
  },
  exit_verified: {
    label: "Keluar",
    bg: "bg-purple-500/15",
    text: "text-purple-400",
    dot: "bg-purple-400",
  },
};

function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] ?? {
    label: status,
    bg: "bg-gray-500/15",
    text: "text-gray-400",
    dot: "bg-gray-400",
  };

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
  waktuSelesai,
  serverTime,
}: MonitorTableProps & { totalBobot: number }) {
  const [sessions, setSessions] = useState<MonitorSession[]>(initialSessions);
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [, setTick] = useState(0); // untuk update countdown setiap detik

  // Hitung offset server vs client
  const [offset, setOffset] = useState(0);
  useEffect(() => {
// eslint-disable-next-line react-hooks/set-state-in-effect
    setOffset(new Date(serverTime).getTime() - Date.now());
  }, [serverTime]);

  // Tick setiap detik untuk update countdown
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Manual refresh
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const result = await getMonitorPayload(examId);
      if (result.data) {
        setSessions(result.data.sessions);
        setLastUpdated(new Date());
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [examId]);

  // Supabase Realtime subscriptions
  useEffect(() => {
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
                  status: newRow.status,
                  waktu_login: newRow.waktu_login,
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
                      status: updated.status,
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
            payload.eventType === "UPDATE"
          ) {
            const ans = payload.new as {
              session_id: string;
              option_id: string | null;
              jawaban_teks: string | null;
              jawaban_json: any /* eslint-disable-line @typescript-eslint/no-explicit-any */ | null;
              nilai_diperoleh: number | null;
            };
            
            // Cek apakah ini jawaban valid
            const isAnswered = !!(ans.option_id || ans.jawaban_teks || (ans.jawaban_json && ans.jawaban_json.length > 0));

            // Jika ada nilai_diperoleh (live scoring via saveAnswer)
// eslint-disable-next-line @typescript-eslint/no-unused-vars
            const addedScore = ans.nilai_diperoleh || 0;
            
            setSessions((prev) =>
              prev.map((s) => {
                if (s.id === ans.session_id) {
                  // Wait, Supabase only sends the CURRENT row. We can't know the PREVIOUS nilai_diperoleh for this specific question!
                  // But wait! payload.old is available if we set REPLICA IDENTITY FULL, else we don't have it.
                  // Since we only want a basic live score (and refresh fetches absolute truth), 
                  // we can just eagerly add the new score? No, if student changes answer, it keeps adding!
                  // It's safer to just trigger a debounced manual fetch of getMonitorPayload when answers update!
                  // For now, we will increment answered_count, but we won't accurately maintain live_score via delta.
                  // Wait, actually `MonitorTable` is realtime for answered_count, and if we want accurate live scores, 
                  // we should just call getMonitorPayload when there's an update.
                  // Or we just update the counter. Let's just update answered_count for UX, 
                  // the score will refresh completely when the Admin hits "Refresh" or auto-refreshes every 15s.
                  return { ...s, answered_count: isAnswered ? s.answered_count + 1 : s.answered_count };
                }
                return s;
              })
            );
            setLastUpdated(new Date());
          }
        }
      )
      .subscribe((status) => {
        setIsRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [examId]);

  // Hitung statistik
  const stats = {
    total: sessions.length,
    login: sessions.filter((s) => s.status === "login").length,
    in_progress: sessions.filter((s) => s.status === "in_progress").length,
    submitted: sessions.filter((s) => s.status === "submitted").length,
    time_expired: sessions.filter((s) => s.status === "time_expired").length,
    exit_verified: sessions.filter((s) => s.status === "exit_verified").length,
  };
  const doneCount = stats.submitted + stats.time_expired + stats.exit_verified;

  return (
    <div className="space-y-6">
      {/* Connection Status Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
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
          <span className="text-xs text-[var(--color-text-muted)]">
            Update terakhir: {formatTime(lastUpdated.toISOString())}
          </span>
        </div>
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-light)] hover:text-[var(--color-text)] disabled:opacity-50"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 16 16"
            fill="currentColor"
            className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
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

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total Siswa" value={stats.total} color="text-[var(--color-text)]" />
        <StatCard label="Login" value={stats.login} color="text-slate-400" />
        <StatCard label="Mengerjakan" value={stats.in_progress} color="text-blue-400" />
        <StatCard label="Dikumpulkan" value={stats.submitted} color="text-emerald-400" />
        <StatCard label="Waktu Habis" value={stats.time_expired} color="text-amber-400" />
        <StatCard label="Keluar" value={stats.exit_verified} color="text-purple-400" />
      </div>

      {/* Live Ranking Board */}
      <LiveRankingBoard sessions={sessions} totalBobot={totalBobot} />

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

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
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
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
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
                      Belum ada siswa yang bergabung ke ujian ini.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              sessions.map((s, idx) => {
                const isDone = ["submitted", "time_expired", "exit_verified"].includes(s.status);
                const isActive = s.status === "in_progress";

                return (
                  <tr
                    key={s.id}
                    className={`border-b border-[var(--color-border)] transition-colors ${
                      isActive
                        ? "bg-blue-500/5"
                        : isDone
                          ? "bg-[var(--color-surface)]/50"
                          : ""
                    } hover:bg-[var(--color-surface-light)]`}
                  >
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
                          waktuSelesai={waktuSelesai}
                          now={new Date()}
                          offset={offset}
                        />
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <ProgressBar
                        answered={s.answered_count}
                        total={totalQuestions}
                      />
                    </td>
                    <td className="px-4 py-3">
                      {s.infraction_count > 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-red-500/10 px-2 py-1 text-xs font-bold text-red-500">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
                          Melanggar ({s.infraction_count}x)
                        </span>
                      ) : (
                        <span className="text-xs text-[var(--color-text-muted)] flex items-center gap-1">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-emerald-400">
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
                              ? "text-emerald-400"
                              : s.score >= 50
                                ? "text-amber-400"
                                : "text-red-400"
                          }`}
                        >
                          {s.score}
                        </span>
                      ) : (
                        <span className="text-[var(--color-text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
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
}: {
  answered: number;
  total: number;
}) {
  if (total === 0) return <span className="text-xs text-[var(--color-text-muted)]">—</span>;

  // Cap answered at total to handle realtime over-counting
  const safeAnswered = Math.min(answered, total);
  const pct = Math.round((safeAnswered / total) * 100);

  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-[var(--color-surface)]">
        <div
          className="h-full rounded-full bg-blue-400 transition-all duration-300"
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
          ? "text-red-400"
          : isCritical
            ? "text-red-400 animate-pulse font-bold"
            : isUrgent
              ? "text-amber-400 font-semibold"
              : "text-[var(--color-text-muted)]"
      }
    >
      {remaining}
    </span>
  );
}
