import { StatCard } from "@/components/ui/card";
import type { BusinessMetrics } from "@/lib/platform-metrics";

const pct = (v: number) => `${Math.round(v * 100)}%`;
const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");

export default function BusinessMetricsPanel({ metrics, monthlyRevenue = 0 }: { metrics: BusinessMetrics; monthlyRevenue?: number }) {
  return (
    <div>
      <h2 className="mb-3 text-lg font-bold">Metrik Bisnis</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Sekolah Berbayar"
          value={metrics.paidSchools}
          trend={metrics.paidSchools > 0 ? "up" : "neutral"}
          sub="aktif & non-gratis"
        />
        <StatCard
          label="Pemasukan Bulan Ini"
          value={rupiah(monthlyRevenue)}
          trend={monthlyRevenue > 0 ? "up" : "neutral"}
          sub="billing tercatat (lunas)"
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
