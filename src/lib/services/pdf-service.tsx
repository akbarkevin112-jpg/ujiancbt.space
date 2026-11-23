// Export PDF rekap hasil ujian (siap cetak). Memakai @react-pdf/renderer
// (server-side, tanpa headless browser). Konsumsi ReportModel bersama.

import React from "react";
import { Document, Page, View, Text, StyleSheet, renderToBuffer } from "@react-pdf/renderer";
import type { ReportModel } from "./report-model";

const C = {
  navy: "#0B1220",
  headBg: "#111827",
  brand: "#059669",
  green: "#047857",
  greenBg: "#D1FAE5",
  red: "#DC2626",
  redBg: "#FEE2E2",
  amber: "#B45309",
  amberBg: "#FEF3C7",
  slate: "#334155",
  muted: "#64748B",
  border: "#CBD5E1",
  zebra: "#F8FAFC",
  blueBg: "#EFF6FF",
  white: "#FFFFFF",
};

const s = StyleSheet.create({
  page: { paddingTop: 32, paddingBottom: 44, paddingHorizontal: 32, fontFamily: "Helvetica", fontSize: 9, color: C.slate },
  // Kop
  kop: { borderBottomWidth: 2, borderBottomColor: C.navy, paddingBottom: 8, marginBottom: 12 },
  school: { fontFamily: "Helvetica-Bold", fontSize: 15, color: C.navy, textTransform: "uppercase" },
  reportTitle: { fontFamily: "Helvetica-Bold", fontSize: 11, color: C.brand, marginTop: 2, letterSpacing: 1 },
  metaRow: { flexDirection: "row", flexWrap: "wrap", marginTop: 6 },
  metaItem: { width: "50%", flexDirection: "row", marginBottom: 2 },
  metaLabel: { width: 70, color: C.muted },
  metaValue: { flex: 1, fontFamily: "Helvetica-Bold", color: C.slate },
  // Section
  sectionTitle: { fontFamily: "Helvetica-Bold", fontSize: 10, color: C.navy, marginBottom: 6, marginTop: 4 },
  // KPI
  kpiWrap: { flexDirection: "row", flexWrap: "wrap", marginBottom: 10 },
  kpiBox: { width: "25%", padding: 4 },
  kpiInner: { borderWidth: 1, borderColor: C.border, borderRadius: 4, padding: 6, backgroundColor: C.zebra },
  kpiVal: { fontFamily: "Helvetica-Bold", fontSize: 14, color: C.navy },
  kpiLabel: { fontSize: 7.5, color: C.muted, marginTop: 1 },
  // Distribusi
  distRow: { flexDirection: "row", alignItems: "center", marginBottom: 3 },
  distLabel: { width: 46, fontSize: 8, color: C.muted },
  distBarTrack: { flex: 1, height: 9, backgroundColor: "#E2E8F0", borderRadius: 2 },
  distBarFill: { height: 9, backgroundColor: C.brand, borderRadius: 2 },
  distCount: { width: 24, textAlign: "right", fontSize: 8, fontFamily: "Helvetica-Bold", color: C.slate },
  // Table
  tHead: { flexDirection: "row", backgroundColor: C.headBg },
  tHeadCell: { color: C.white, fontFamily: "Helvetica-Bold", fontSize: 8, paddingVertical: 4, paddingHorizontal: 4 },
  tRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: C.border },
  tCell: { fontSize: 8, paddingVertical: 3, paddingHorizontal: 4, color: C.slate },
  badge: { fontFamily: "Helvetica-Bold", fontSize: 7.5, paddingVertical: 2, paddingHorizontal: 4, borderRadius: 3, textAlign: "center" },
  // Footer
  footer: { position: "absolute", bottom: 20, left: 32, right: 32, flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: C.border, paddingTop: 4 },
  footerText: { fontSize: 7.5, color: C.muted },
  // Tanda tangan
  signWrap: { flexDirection: "row", justifyContent: "space-between", marginTop: 28 },
  signCol: { width: "42%", alignItems: "center" },
  signLabel: { fontSize: 9, color: C.slate, marginBottom: 40, textAlign: "center" },
  signName: { fontSize: 9, fontFamily: "Helvetica-Bold", color: C.navy, borderTopWidth: 1, borderTopColor: C.slate, paddingTop: 2, width: "100%", textAlign: "center" },
});

function fmt(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }) + " WIB";
  } catch {
    return "—";
  }
}

function fmtDateOnly(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" } as Intl.DateTimeFormatOptions);
}

function ketStyle(ket: string) {
  if (ket === "Tuntas") return { backgroundColor: C.greenBg, color: C.green };
  if (ket === "Remedial") return { backgroundColor: C.redBg, color: C.red };
  if (ket === "Tidak ikut") return { backgroundColor: C.zebra, color: C.muted };
  return { backgroundColor: C.amberBg, color: C.amber };
}

const REKAP_COLS = [
  { key: "rank", label: "No", w: "7%", align: "center" as const },
  { key: "nama", label: "Nama", w: "29%", align: "left" as const },
  { key: "kelas", label: "Kelas", w: "12%", align: "left" as const },
  { key: "benar", label: "B", w: "7%", align: "center" as const },
  { key: "salah", label: "S", w: "7%", align: "center" as const },
  { key: "kosong", label: "K", w: "7%", align: "center" as const },
  { key: "skor", label: "Skor", w: "12%", align: "center" as const },
  { key: "ket", label: "Keterangan", w: "19%", align: "center" as const },
];

function Footer({ school }: { school: string }) {
  return (
    <View style={s.footer} fixed>
      <Text style={s.footerText}>{school} · Dibuat via Ujian CBT</Text>
      <Text style={s.footerText} render={({ pageNumber, totalPages }) => `Halaman ${pageNumber} dari ${totalPages}`} />
    </View>
  );
}

function Kop({ model }: { model: ReportModel }) {
  return (
    <View style={s.kop}>
      <Text style={s.school}>{model.school.nama}</Text>
      <Text style={s.reportTitle}>REKAP HASIL UJIAN</Text>
      <View style={s.metaRow}>
        <View style={s.metaItem}><Text style={s.metaLabel}>Mata Pelajaran</Text><Text style={s.metaValue}>: {model.exam.mapel}</Text></View>
        <View style={s.metaItem}><Text style={s.metaLabel}>Jenis</Text><Text style={s.metaValue}>: {model.exam.kategoriLabel ?? "—"}</Text></View>
        <View style={s.metaItem}><Text style={s.metaLabel}>Pelaksanaan</Text><Text style={s.metaValue}>: {fmt(model.exam.waktuMulai)}</Text></View>
        <View style={s.metaItem}><Text style={s.metaLabel}>KKM</Text><Text style={s.metaValue}>: {model.exam.kkm}</Text></View>
        {model.exportedBy && (
          <View style={s.metaItem}><Text style={s.metaLabel}>Guru</Text><Text style={s.metaValue}>: {model.exportedBy}</Text></View>
        )}
      </View>
    </View>
  );
}

function KpiGrid({ model }: { model: ReportModel }) {
  const st = model.stats;
  const items = [
    { v: st.peserta, l: "Peserta" },
    { v: st.rataRata ?? "—", l: "Rata-rata" },
    { v: st.tertinggi ?? "—", l: "Tertinggi" },
    { v: st.terendah ?? "—", l: "Terendah" },
    { v: st.tuntas, l: "Tuntas" },
    { v: st.remedial, l: "Remedial" },
    { v: st.pendingEssay, l: "Essay belum dinilai" },
    { v: st.pelanggaran, l: "Total pelanggaran" },
  ];
  return (
    <View style={s.kpiWrap}>
      {items.map((it, i) => (
        <View key={i} style={s.kpiBox}>
          <View style={s.kpiInner}>
            <Text style={s.kpiVal}>{it.v}</Text>
            <Text style={s.kpiLabel}>{it.l}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function Distribution({ model }: { model: ReportModel }) {
  const max = Math.max(1, ...model.distribution.map((d) => d.count));
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={s.sectionTitle}>Distribusi Nilai</Text>
      {model.distribution.map((d) => (
        <View key={d.label} style={s.distRow}>
          <Text style={s.distLabel}>{d.label}</Text>
          <View style={s.distBarTrack}>
            <View style={[s.distBarFill, { width: `${(d.count / max) * 100}%` }]} />
          </View>
          <Text style={s.distCount}>{d.count}</Text>
        </View>
      ))}
    </View>
  );
}

function PerClass({ model }: { model: ReportModel }) {
  if (model.perClass.length <= 1) return null;
  return (
    <View style={{ marginBottom: 6 }}>
      <Text style={s.sectionTitle}>Rekap per Kelas</Text>
      <View style={s.tHead}>
        <Text style={[s.tHeadCell, { width: "34%" }]}>Kelas</Text>
        <Text style={[s.tHeadCell, { width: "16%", textAlign: "center" }]}>Jumlah</Text>
        <Text style={[s.tHeadCell, { width: "20%", textAlign: "center" }]}>Rata-rata</Text>
        <Text style={[s.tHeadCell, { width: "15%", textAlign: "center" }]}>Tuntas</Text>
        <Text style={[s.tHeadCell, { width: "15%", textAlign: "center" }]}>Remedial</Text>
      </View>
      {model.perClass.map((c, i) => (
        <View key={c.kelas} style={[s.tRow, i % 2 === 1 ? { backgroundColor: C.zebra } : {}]} wrap={false}>
          <Text style={[s.tCell, { width: "34%", fontFamily: "Helvetica-Bold" }]}>{c.kelas}</Text>
          <Text style={[s.tCell, { width: "16%", textAlign: "center" }]}>{c.jumlah}</Text>
          <Text style={[s.tCell, { width: "20%", textAlign: "center" }]}>{c.rataRata ?? "—"}</Text>
          <Text style={[s.tCell, { width: "15%", textAlign: "center", color: C.green }]}>{c.tuntas}</Text>
          <Text style={[s.tCell, { width: "15%", textAlign: "center", color: C.red }]}>{c.remedial}</Text>
        </View>
      ))}
    </View>
  );
}

function RekapHeader() {
  return (
    <View style={s.tHead} fixed>
      {REKAP_COLS.map((c) => (
        <Text key={c.key} style={[s.tHeadCell, { width: c.w, textAlign: c.align }]}>{c.label}</Text>
      ))}
    </View>
  );
}

function RekapTable({ model }: { model: ReportModel }) {
  return (
    <View break>
      <Text style={s.sectionTitle}>Rekap Nilai ({model.studentOrderTitle ?? "urut peringkat"})</Text>
      <RekapHeader />
      {model.students.map((r, i) => (
        <View key={r.session_id} style={[s.tRow, i % 2 === 1 ? { backgroundColor: C.zebra } : {}]} wrap={false}>
          <Text style={[s.tCell, { width: "7%", textAlign: "center", color: C.muted }]}>{r.noLabel ?? r.rank}</Text>
          <Text style={[s.tCell, { width: "29%", fontFamily: "Helvetica-Bold", color: C.navy }]}>{r.nama}</Text>
          <Text style={[s.tCell, { width: "12%" }]}>{r.kelas}</Text>
          <Text style={[s.tCell, { width: "7%", textAlign: "center", color: C.green }]}>{r.benar ?? "—"}</Text>
          <Text style={[s.tCell, { width: "7%", textAlign: "center", color: C.red }]}>{r.salah ?? "—"}</Text>
          <Text style={[s.tCell, { width: "7%", textAlign: "center", color: C.muted }]}>{r.kosong ?? "—"}</Text>
          <Text style={[s.tCell, { width: "12%", textAlign: "center", fontFamily: "Helvetica-Bold", color: C.navy }]}>{r.score ?? "—"}</Text>
          <View style={[s.tCell, { width: "19%" }]}>
            <Text style={[s.badge, ketStyle(r.ketLabel)]}>{r.ketLabel}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function AnalysisTable({ model }: { model: ReportModel }) {
  if (model.questions.length === 0) return null;
  return (
    <View break>
      <Text style={s.sectionTitle}>Analisis Butir Soal</Text>
      <View style={s.tHead} fixed>
        <Text style={[s.tHeadCell, { width: "7%", textAlign: "center" }]}>No</Text>
        <Text style={[s.tHeadCell, { width: "53%" }]}>Soal</Text>
        <Text style={[s.tHeadCell, { width: "13%", textAlign: "center" }]}>Benar</Text>
        <Text style={[s.tHeadCell, { width: "12%", textAlign: "center" }]}>% Benar</Text>
        <Text style={[s.tHeadCell, { width: "15%", textAlign: "center" }]}>Tingkat</Text>
      </View>
      {model.questions.map((q, i) => {
        const tone = q.difficulty === "Sulit" ? { color: C.red } : q.difficulty === "Sedang" ? { color: C.amber } : { color: C.green };
        return (
          <View key={q.order} style={[s.tRow, i % 2 === 1 ? { backgroundColor: C.zebra } : {}]} wrap={false}>
            <Text style={[s.tCell, { width: "7%", textAlign: "center", color: C.muted }]}>{q.order}</Text>
            <Text style={[s.tCell, { width: "53%" }]}>{q.teks || "—"}</Text>
            <Text style={[s.tCell, { width: "13%", textAlign: "center" }]}>{q.benar}/{model.stats.peserta}</Text>
            <Text style={[s.tCell, { width: "12%", textAlign: "center", fontFamily: "Helvetica-Bold" }]}>{q.persenBenar}%</Text>
            <Text style={[s.tCell, { width: "15%", textAlign: "center", fontFamily: "Helvetica-Bold" }, tone]}>{q.difficulty}</Text>
          </View>
        );
      })}
    </View>
  );
}

function AnswerKeyTable({ model }: { model: ReportModel }) {
  if (model.answerKey.length === 0) return null;
  return (
    <View break>
      <Text style={s.sectionTitle}>Kunci Jawaban</Text>
      <View style={s.tHead} fixed>
        <Text style={[s.tHeadCell, { width: "7%", textAlign: "center" }]}>No</Text>
        <Text style={[s.tHeadCell, { width: "50%" }]}>Soal</Text>
        <Text style={[s.tHeadCell, { width: "43%" }]}>Kunci</Text>
      </View>
      {model.answerKey.map((q, i) => (
        <View key={q.order} style={[s.tRow, i % 2 === 1 ? { backgroundColor: C.zebra } : {}]} wrap={false}>
          <Text style={[s.tCell, { width: "7%", textAlign: "center", color: C.muted }]}>{q.order}</Text>
          <Text style={[s.tCell, { width: "50%" }]}>{q.teks || "—"}</Text>
          <Text style={[s.tCell, { width: "43%", fontFamily: "Helvetica-Bold", color: C.green }]}>{q.kunci}</Text>
        </View>
      ))}
    </View>
  );
}

function Signature({ model }: { model: ReportModel }) {
  const today = fmtDateOnly(model.generatedAt);
  return (
    <View style={s.signWrap} wrap={false}>
      <View style={s.signCol}>
        <Text style={s.signLabel}>Mengetahui,{"\n"}Kepala Sekolah</Text>
        <Text style={s.signName}>(________________________)</Text>
      </View>
      <View style={s.signCol}>
        <Text style={s.signLabel}>{`${today}\nGuru Mata Pelajaran`}</Text>
        <Text style={s.signName}>{model.exportedBy ? model.exportedBy : "(________________________)"}</Text>
      </View>
    </View>
  );
}

export interface PdfOptions {
  includeAnalysis?: boolean;
  includeAnswerKey?: boolean;
  includeSignature?: boolean;
}

export async function generateExamPdfBuffer(model: ReportModel, opts: PdfOptions = {}): Promise<Buffer> {
  const { includeAnalysis = true, includeAnswerKey = true, includeSignature = true } = opts;
  const doc = (
    <Document title={`Rekap ${model.exam.mapel}`} author="Ujian CBT">
      <Page size="A4" style={s.page}>
        <Kop model={model} />
        <KpiGrid model={model} />
        <Distribution model={model} />
        <PerClass model={model} />
        <RekapTable model={model} />
        {includeAnalysis && <AnalysisTable model={model} />}
        {includeAnswerKey && <AnswerKeyTable model={model} />}
        {includeSignature && <Signature model={model} />}
        <Footer school={model.school.nama} />
      </Page>
    </Document>
  );
  const buf = await renderToBuffer(doc);
  return buf as Buffer;
}
