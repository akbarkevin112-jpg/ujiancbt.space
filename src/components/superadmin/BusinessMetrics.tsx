import { StatCard } from "@/components/ui/card";
import type { BusinessMetrics } from "@/lib/platform-metrics";

const pct = (v: number) => `${Math.round(v * 100)}%`;

export default function BusinessMetricsPanel({ metrics }: { metrics: BusinessMetrics }) {
  return (
    <div>
      <h2 className="mb-3 text-lg font-bold">Metrik Bisnis</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Sekolah Berbayar"
          value={metrics.paidSchools}
          trend={metrics.paidSchools > 0 ? "up" : "neutral"}
          sub="aktif & non-gratis"
        />
        <StatCard label="Konversi ke Bayar" value={pct(metrics.conversionRate)} sub="bayar / (bayar + trial)" />
        <StatCard
          label="Churn"
          value={pct(metrics.churnRate)}
          trend={metrics.churnRate > 0 ? "down" : "neutral"}
          sub="suspended / total sekolah"
        />
        <StatCard
          label="Rata-rata Sesi / Sekolah"
          value={metrics.avgSessionsPerSchool.toLocaleString("id-ID", { maximumFractionDigits: 1 })}
          sub="sepanjang waktu"
        />
      </div>
    </div>
  );
}
