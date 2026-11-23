/**
 * Rencana "Set Total 100" — fungsi murni (tanpa DB) agar bisa dipakai server
 * action sekaligus pratinjau di dialog, dan mudah dites.
 *
 * - "keep_manual": soal ber-`bobot_manual` (diatur sendiri oleh guru) tidak
 *   diubah; sisa poin (100 − total bobot manual) dibagi rata ke soal lain.
 * - "all": semua soal diratakan menjadi total 100 (perilaku lama), dan tanda
 *   bobot manual dilepas.
 */
import { distributePoints, formatPoin } from "@/lib/utils";

export type DistributionMode = "keep_manual" | "all";

export interface DistributionQuestion {
  id: string;
  bobot: number;
  bobot_manual?: boolean | null;
}

export interface DistributionPlan {
  mode: DistributionMode;
  /** Bobot baru untuk soal yang diubah (soal manual tidak tercantum). */
  updates: { id: string; bobot: number }[];
  manualCount: number;
  manualTotal: number;
  autoCount: number;
  /** Poin yang dibagi ke soal otomatis. */
  remaining: number;
}

const round = (value: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
};

export function planScoreDistribution(
  questions: DistributionQuestion[],
  mode: DistributionMode
): { plan?: DistributionPlan; error?: string } {
  if (questions.length === 0) return { error: "Ujian belum memiliki soal" };

  const manual = mode === "keep_manual" ? questions.filter((q) => q.bobot_manual) : [];
  const auto = mode === "keep_manual" ? questions.filter((q) => !q.bobot_manual) : questions;
  const manualTotal = round(manual.reduce((sum, q) => sum + (Number(q.bobot) || 0), 0), 2);

  if (auto.length === 0) {
    return {
      error: `Semua soal berbobot manual (total ${formatPoin(manualTotal)} poin). Pilih "Ratakan semua soal", atau jadikan sebagian bobot otomatis lewat centang soal → "Bobot otomatis".`,
    };
  }

  const remaining = round(100 - manualTotal, 1);
  // Minimal 0,1 poin per soal otomatis.
  if (Math.round(remaining * 10) < auto.length) {
    return {
      error:
        manualTotal >= 100
          ? `Total bobot manual sudah ${formatPoin(manualTotal)} poin, tidak tersisa poin untuk ${auto.length} soal lain. Kurangi bobot manual atau pilih "Ratakan semua soal".`
          : `Sisa poin (${formatPoin(remaining)}) terlalu kecil untuk ${auto.length} soal lain. Kurangi bobot manual atau pilih "Ratakan semua soal".`,
    };
  }

  const points = distributePoints(auto.length, remaining);
  return {
    plan: {
      mode,
      updates: auto.map((q, i) => ({ id: q.id, bobot: points[i] })),
      manualCount: manual.length,
      manualTotal,
      autoCount: auto.length,
      remaining,
    },
  };
}
