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
    <section className="rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <h2 className="text-lg font-semibold">Papan peringkat</h2>
      <p suppressHydrationWarning className="mt-0.5 text-sm text-[var(--color-text-muted)]">
        Skor sementara: yang masih mengerjakan dihitung dari jawabannya sejauh ini · {badge}
      </p>
      <div className="mt-4 grid gap-x-8 gap-y-5 lg:grid-cols-2">
        <RankList title="5 teratas" students={top5} />
        <RankList title="5 terbawah" students={bottom5} low empty="Belum cukup data." />
      </div>
    </section>
  );
}

function RankList({
  title,
  students,
  low = false,
  empty,
}: {
  title: string;
  students: RankedStudent[];
  low?: boolean;
  empty?: string;
}) {
  return (
    <div>
      <h3 className="border-b border-[var(--color-border)] pb-2 text-sm font-medium text-[var(--color-text-muted)]">{title}</h3>
      {students.length === 0 ? (
        <p className="py-4 text-sm text-[var(--color-text-muted)]">{empty}</p>
      ) : (
        <ol>
          {students.map((student) => (
            <li key={student.id} className="flex items-baseline gap-3 border-b border-[var(--color-border-light)] py-2.5 last:border-0">
              <span className="w-6 shrink-0 text-right text-sm tabular-nums text-[var(--color-text-muted)]">{student.rank}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{student.nama}</span>
                <span className="block text-[13px] text-[var(--color-text-muted)]">
                  {student.kelas} ·{" "}
                  {["submitted", "time_expired", "exit_verified"].includes(student.status) ? "selesai" : "mengerjakan"}
                </span>
              </span>
              <span
                className={`text-xl font-semibold tabular-nums ${low ? "text-[var(--color-danger-fg)]" : ""}`}
              >
                {student.absoluteScore}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
