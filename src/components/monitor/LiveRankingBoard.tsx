"use client";

import { useMemo } from "react";
import type { MonitorSession } from "@/app/actions/monitor";
import { roundScore } from "@/lib/scoring";

interface LiveRankingBoardProps {
  sessions: MonitorSession[];
  totalBobot: number;
  /** Label kecil di pojok kartu (mis. "Realtime Live" atau "Per 07.31.22"). */
  badge?: string;
}

interface RankedStudent {
  id: string;
  nama: string;
  kelas: string;
  status: string;
  absoluteScore: number;
  answeredCount: number;
  rank: number;
}

export default function LiveRankingBoard({ sessions, totalBobot, badge = "Realtime Live" }: LiveRankingBoardProps) {
  // Hitung absoluteScore dan sort
  const ranked = useMemo(() => {
    // 1. Filter out students who just logged in and haven't started/answered anything, 
    // or keep everyone? Let's keep everyone who is not "login" status or has answered > 0
    const activeSessions = sessions.filter(
      (s) => s.status !== "login" || s.answered_count > 0 || s.score !== null
    );

    const mapped: RankedStudent[] = activeSessions.map((s) => {
      let absoluteScore = 0;
      if (s.score !== null && s.score !== undefined) {
        // Sudah selesai, gunakan final score
        absoluteScore = s.score;
      } else {
        // Masih mengerjakan, gunakan live_score (raw bobot)
        absoluteScore = totalBobot > 0 ? roundScore((s.live_score / totalBobot) * 100) : 0;
      }

      return {
        id: s.id,
        nama: s.nama,
        kelas: s.kelas,
        status: s.status,
        absoluteScore,
        answeredCount: s.answered_count,
        rank: 0, // Akan diisi saat disort
      };
    });

    // 2. Sort: Score DESC, Answered DESC, Name ASC
    mapped.sort((a, b) => {
      if (b.absoluteScore !== a.absoluteScore) {
        return b.absoluteScore - a.absoluteScore; // Score tinggi di atas
      }
      if (b.answeredCount !== a.answeredCount) {
        return b.answeredCount - a.answeredCount; // Progress lebih banyak di atas
      }
      return a.nama.localeCompare(b.nama); // Nama alfabetis
    });

    // 3. Assign rank
    mapped.forEach((student, index) => {
      student.rank = index + 1;
    });

    return mapped;
  }, [sessions, totalBobot]);

  if (ranked.length === 0) return null; // Belum ada data untuk diranking

  const top5 = ranked.slice(0, 5);
  // Ambil bottom 5 yang unik dari top 5 (jangan overlap jika total siswa < 10)
  const bottom5 = ranked.slice(Math.max(ranked.length - 5, top5.length)).reverse();

  return (
    <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Top 5 Card */}
      <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-gradient-to-br from-emerald-500/10 to-transparent">
        <div className="border-b border-[var(--color-border)] bg-[var(--color-success-bg)] px-4 py-3 flex items-center justify-between">
          <h3 className="font-bold text-[var(--color-success-fg)] flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
              <path fillRule="evenodd" d="M10.788 3.21c.448-1.077 1.976-1.077 2.424 0l2.082 5.006 5.404.434c1.164.093 1.636 1.545.749 2.305l-4.117 3.527 1.257 5.273c.271 1.136-.964 2.033-1.96 1.425L12 18.354 7.373 21.18c-.996.608-2.231-.29-1.96-1.425l1.257-5.273-4.117-3.527c-.887-.76-.415-2.212.749-2.305l5.404-.434 2.082-5.005Z" clipRule="evenodd" />
            </svg>
            Top 5 Teratas
          </h3>
          <span className="text-xs font-semibold text-[var(--color-success-fg)] uppercase">{badge}</span>
        </div>
        <div className="p-2">
          {top5.map((student, idx) => (
            <div key={student.id} className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--color-success-bg)]">
              <div className="flex items-center gap-3">
                <div className={`flex h-7 w-7 items-center justify-center rounded-full font-bold text-xs ${idx === 0 ? "bg-amber-400 text-slate-900 shadow-sm" : idx === 1 ? "bg-slate-300 text-slate-800" : idx === 2 ? "bg-orange-300 text-slate-900" : "bg-[var(--color-neutral-bg)] text-[var(--color-text-muted)]"}`}>
                  {student.rank}
                </div>
                <div>
                  <p className="font-semibold text-sm line-clamp-1">{student.nama}</p>
                  <p className="text-[10px] text-[var(--color-text-muted)] flex items-center gap-1.5">
                    {student.kelas} 
                    <span className="h-1 w-1 rounded-full bg-[var(--color-border)]" />
                    {["submitted", "time_expired", "exit_verified"].includes(student.status) ? "Selesai" : "Mengerjakan"}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-bold text-[var(--color-success-fg)]">{student.absoluteScore}</p>
                <p className="text-[10px] text-[var(--color-text-muted)]">Skor</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom 5 Card */}
      <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-gradient-to-br from-red-500/5 to-transparent">
        <div className="border-b border-[var(--color-border)] bg-[var(--color-danger-bg)] px-4 py-3 flex items-center justify-between">
          <h3 className="font-bold text-[var(--color-danger-fg)] flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
              <path fillRule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25Zm-1.72 6.97a.75.75 0 1 0-1.06 1.06L10.94 12l-1.72 1.72a.75.75 0 1 0 1.06 1.06L12 13.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L13.06 12l1.72-1.72a.75.75 0 1 0-1.06-1.06L12 10.94l-1.72-1.72Z" clipRule="evenodd" />
            </svg>
            5 Terbawah
          </h3>
          <span className="text-xs font-semibold text-[var(--color-danger-fg)] uppercase">{badge}</span>
        </div>
        <div className="p-2">
          {bottom5.length === 0 ? (
             <div className="flex h-32 items-center justify-center text-sm text-[var(--color-text-muted)]">Belum cukup data.</div>
          ) : (
            bottom5.map((student) => (
              <div key={student.id} className="flex items-center justify-between rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--color-danger-bg)]">
                <div className="flex items-center gap-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-danger-bg)] text-xs font-bold text-[var(--color-danger-fg)]">
                    {student.rank}
                  </div>
                  <div>
                    <p className="font-semibold text-sm line-clamp-1">{student.nama}</p>
                    <p className="text-[10px] text-[var(--color-text-muted)] flex items-center gap-1.5">
                      {student.kelas}
                      <span className="h-1 w-1 rounded-full bg-[var(--color-border)]" />
                      {["submitted", "time_expired", "exit_verified"].includes(student.status) ? "Selesai" : "Mengerjakan"}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[var(--color-danger-fg)]">{student.absoluteScore}</p>
                  <p className="text-[10px] text-[var(--color-text-muted)]">Skor</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
