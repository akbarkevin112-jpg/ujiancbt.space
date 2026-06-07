/**
 * Metrik bisnis platform — fungsi murni, dihitung dari data yang sudah dimuat
 * `getPlatformOverview` (tanpa query tambahan). Mudah diuji unit.
 */

export interface BusinessMetrics {
  /** Sekolah aktif berbayar (status active & paket non-gratis). */
  paidSchools: number;
  /** Konversi ke bayar = bayar / (bayar + trial). Rentang 0..1. */
  conversionRate: number;
  /** Churn = suspended / total sekolah. Rentang 0..1. */
  churnRate: number;
  /** Rata-rata total sesi ujian per sekolah (sepanjang waktu). */
  avgSessionsPerSchool: number;
}

export interface BusinessMetricsInput {
  status: string;
  effectivePlanKey: string;
  studentSessionCount: number;
}

export function computeBusinessMetrics(rows: BusinessMetricsInput[]): BusinessMetrics {
  const total = rows.length;
  const paid = rows.filter((r) => r.status === "active" && r.effectivePlanKey !== "gratis").length;
  const trialing = rows.filter((r) => r.status === "trial").length;
  const suspended = rows.filter((r) => r.status === "suspended").length;
  const totalSessions = rows.reduce((s, r) => s + (r.studentSessionCount || 0), 0);

  const conversionDenom = paid + trialing;
  return {
    paidSchools: paid,
    conversionRate: conversionDenom > 0 ? paid / conversionDenom : 0,
    churnRate: total > 0 ? suspended / total : 0,
    avgSessionsPerSchool: total > 0 ? totalSessions / total : 0,
  };
}

export function emptyBusinessMetrics(): BusinessMetrics {
  return { paidSchools: 0, conversionRate: 0, churnRate: 0, avgSessionsPerSchool: 0 };
}
