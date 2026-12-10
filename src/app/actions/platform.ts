"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createServiceClient } from "@/lib/supabase/server";
import { getActiveUser } from "@/lib/auth";
import { isSuperAdmin } from "@/lib/super-admin";
import { getEffectivePlan, PLAN_LIMITS, planLabel } from "@/lib/plan";
import { recordAuditEvent } from "@/lib/security/audit-log";
import { notifyMany } from "@/lib/notify";
import { computeBusinessMetrics, emptyBusinessMetrics, type BusinessMetrics } from "@/lib/platform-metrics";
import { activateSubscriptionRequest } from "@/lib/services/subscription-activate";
import { sendPendampinganEmails } from "@/lib/email/first-purchase";
import type { Institution, InstitutionStatus, InstitutionPlan } from "@/types";
import { activeSessionsQuery } from "@/lib/exam-capacity";

const VALID_PLANS: InstitutionPlan[] = ["gratis", "basic", "pro", "institusi", "guru"];

export interface PlatformInstitution {
  id: string;
  nama: string;
  slug: string | null;
  status: InstitutionStatus;
  founding: boolean;
  plan: string;
  /** Jenis tenant: 'school' (sekolah) atau 'individual' (guru mandiri). */
  institutionType: "school" | "individual";
  effectivePlanLabel: string;
  effectivePlanKey: InstitutionPlan;
  trialDaysLeft: number;
  trialEndsAt: string | null;
  maxConcurrentStudents: number;
  maxStudentsOverride: number | null;
  teacherCount: number;
  pendingTeacherCount: number;
  examCount: number;
  studentSessionCount: number;
  activeNow: number;
  sessionsThisWeek: number;
  adminName: string | null;
  adminPhone: string | null;
  createdAt: string;
}

export interface PlanDistribution {
  gratis: number;
  basic: number;
  pro: number;
  institusi: number;
  guru: number;
}

export interface PlatformStats {
  totalInstitutions: number;
  trialing: number;
  active: number;
  suspended: number;
  totalTeachers: number;
  pendingTeachers: number;
  newSchools7d: number;
  newSchools30d: number;
  activeNow: number;
  sessionsThisWeek: number;
  totalStudentSessions: number;
  planDistribution: PlanDistribution;
  business: BusinessMetrics;
  /** Pemasukan tercatat (billing manual, status paid) bulan berjalan. */
  monthlyRevenue: number;
}

export interface NearQuotaItem {
  institution: PlatformInstitution;
  activeNow: number;
  max: number;
  pct: number;
}

export interface PlatformAlerts {
  trialsExpiring: PlatformInstitution[];
  nearQuota: NearQuotaItem[];
  pendingTeachers: number;
}

export interface TrendPoint {
  weekStart: string;
  label: string;
  signups: number;
  sessions: number;
}

export interface PlatformOverview {
  institutions: PlatformInstitution[];
  stats: PlatformStats;
  alerts: PlatformAlerts;
  trend: TrendPoint[];
  error?: string;
}

export interface PlatformHealthTable {
  name: string;
  label: string;
  rows: number;
}

export interface PlatformHealth {
  available: boolean;
  /** Ukuran database (byte) via RPC platform_db_size(); null bila RPC belum ada. */
  dbBytes: number | null;
  /** Batas referensi free-tier Supabase (500 MB). */
  dbLimitBytes: number;
  tables: PlatformHealthTable[];
}

interface InstitutionMetric {
  teacherCount: number;
  pendingTeacherCount: number;
  examCount: number;
  sessionTotal: number;
  sessionActive: number;
  sessionWeek: number;
}

function zeroMetric(): InstitutionMetric {
  return { teacherCount: 0, pendingTeacherCount: 0, examCount: 0, sessionTotal: 0, sessionActive: 0, sessionWeek: 0 };
}

async function requireSuperAdmin(): Promise<{ ok: boolean; userId?: string; error?: string }> {
  const session = await getActiveUser();
  // Wajib role super_admin DAN email di allowlist (fail-closed).
  if (!isSuperAdmin(session)) {
    return { ok: false, error: "Akses ditolak (khusus super admin)." };
  }
  return { ok: true, userId: session?.user.id };
}

function emptyOverview(error?: string): PlatformOverview {
  return {
    institutions: [],
    stats: {
      totalInstitutions: 0,
      trialing: 0,
      active: 0,
      suspended: 0,
      totalTeachers: 0,
      pendingTeachers: 0,
      newSchools7d: 0,
      newSchools30d: 0,
      activeNow: 0,
      sessionsThisWeek: 0,
      totalStudentSessions: 0,
      planDistribution: { gratis: 0, basic: 0, pro: 0, institusi: 0, guru: 0 },
      business: emptyBusinessMetrics(),
      monthlyRevenue: 0,
    },
    alerts: { trialsExpiring: [], nearQuota: [], pendingTeachers: 0 },
    trend: [],
    error,
  };
}

type Svc = ReturnType<typeof createServiceClient>;

/**
 * Metrik per institusi via RPC platform_metrics() (1 round-trip, agregasi di DB).
 * Bila RPC belum dideploy → fallback ke loop per-institusi (lebih lambat, tetap benar).
 */
async function loadInstitutionMetrics(svc: Svc, institutions: Institution[]): Promise<Map<string, InstitutionMetric>> {
  const map = new Map<string, InstitutionMetric>();
  const { data, error } = await svc.rpc("platform_metrics");
  if (!error && Array.isArray(data)) {
    for (const row of data as Record<string, unknown>[]) {
      map.set(String(row.institution_id), {
        teacherCount: Number(row.teacher_count) || 0,
        pendingTeacherCount: Number(row.pending_teacher_count) || 0,
        examCount: Number(row.exam_count) || 0,
        sessionTotal: Number(row.session_total) || 0,
        sessionActive: Number(row.session_active) || 0,
        sessionWeek: Number(row.session_week) || 0,
      });
    }
    return map;
  }

  // Fallback (RPC belum ada): hitung per institusi.
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  for (const inst of institutions) {
    const [t, p, e, total, active, week] = await Promise.all([
      svc.from("profiles").select("id", { count: "exact", head: true }).eq("institution_id", inst.id).eq("role", "teacher"),
      svc.from("profiles").select("id", { count: "exact", head: true }).eq("institution_id", inst.id).eq("role", "teacher").eq("status", "pending"),
      svc.from("exams").select("id", { count: "exact", head: true }).eq("institution_id", inst.id),
      svc.from("student_sessions").select("id", { count: "exact", head: true }).eq("institution_id", inst.id),
      activeSessionsQuery(svc, inst.id),
      svc.from("student_sessions").select("id", { count: "exact", head: true }).eq("institution_id", inst.id).gte("waktu_login", weekAgo),
    ]);
    map.set(inst.id, {
      teacherCount: t.count ?? 0,
      pendingTeacherCount: p.count ?? 0,
      examCount: e.count ?? 0,
      sessionTotal: total.count ?? 0,
      sessionActive: active.count ?? 0,
      sessionWeek: week.count ?? 0,
    });
  }
  return map;
}

function weekStartMonday(input: Date): Date {
  const x = new Date(input.getFullYear(), input.getMonth(), input.getDate());
  const dow = (x.getDay() + 6) % 7; // Senin=0 ... Minggu=6
  x.setDate(x.getDate() - dow);
  return x;
}

function shortWeekLabel(d: Date): string {
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

/** 8 minggu terakhir: signups dari institutions (in-memory), sesi dari RPC. */
async function buildTrend(svc: Svc, institutions: Institution[]): Promise<TrendPoint[]> {
  const WEEKS = 8;
  const thisWeek = weekStartMonday(new Date());
  const buckets: { start: number; end: number; label: string; signups: number; sessions: number }[] = [];
  for (let i = WEEKS - 1; i >= 0; i -= 1) {
    const start = new Date(thisWeek);
    start.setDate(start.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    buckets.push({ start: start.getTime(), end: end.getTime(), label: shortWeekLabel(start), signups: 0, sessions: 0 });
  }

  for (const inst of institutions) {
    const t = new Date(inst.created_at).getTime();
    const b = buckets.find((bk) => t >= bk.start && t < bk.end);
    if (b) b.signups += 1;
  }

  const { data, error } = await svc.rpc("platform_session_trend", { weeks: WEEKS });
  if (!error && Array.isArray(data)) {
    for (const row of data as Record<string, unknown>[]) {
      const ws = new Date(String(row.week_start)).getTime();
      const b = buckets.find((bk) => ws >= bk.start && ws < bk.end);
      if (b) b.sessions += Number(row.session_count) || 0;
    }
  }

  return buckets.map((b) => ({
    weekStart: new Date(b.start).toISOString(),
    label: b.label,
    signups: b.signups,
    sessions: b.sessions,
  }));
}

export async function getPlatformOverview(): Promise<PlatformOverview> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return emptyOverview(guard.error);

  const svc = createServiceClient();
  const { data: insts, error } = await svc
    .from("institutions")
    .select("*")
    .order("created_at", { ascending: false });
  if (error || !insts) return emptyOverview("Gagal memuat data sekolah.");

  const institutions = insts as Institution[];

  const [metrics, trend] = await Promise.all([
    loadInstitutionMetrics(svc, institutions),
    buildTrend(svc, institutions),
  ]);

  // Kontak admin pertama per institusi (1 query ringan).
  const adminByInst = new Map<string, { name: string | null; phone: string | null }>();
  const { data: admins } = await svc
    .from("profiles")
    .select("institution_id, full_name, phone, created_at")
    .in("role", ["admin", "teacher_solo"])
    .order("created_at", { ascending: true });
  for (const a of (admins || []) as { institution_id: string | null; full_name: string | null; phone: string | null }[]) {
    if (a.institution_id && !adminByInst.has(a.institution_id)) {
      adminByInst.set(a.institution_id, { name: a.full_name, phone: a.phone });
    }
  }

  const result: PlatformInstitution[] = institutions.map((inst) => {
    const m = metrics.get(inst.id) ?? zeroMetric();
    const eff = getEffectivePlan(inst);
    const admin = adminByInst.get(inst.id);
    return {
      id: inst.id,
      nama: inst.nama,
      slug: inst.slug,
      status: inst.status,
      founding: inst.founding,
      plan: inst.plan,
      institutionType: inst.institution_type === "individual" ? "individual" : "school",
      effectivePlanLabel: eff.label,
      effectivePlanKey: eff.plan,
      trialDaysLeft: eff.trialDaysLeft,
      trialEndsAt: inst.trial_ends_at,
      maxConcurrentStudents: eff.limits.maxConcurrentStudents,
      maxStudentsOverride: inst.max_students_override ?? null,
      teacherCount: m.teacherCount,
      pendingTeacherCount: m.pendingTeacherCount,
      examCount: m.examCount,
      studentSessionCount: m.sessionTotal,
      activeNow: m.sessionActive,
      sessionsThisWeek: m.sessionWeek,
      adminName: admin?.name ?? null,
      adminPhone: admin?.phone ?? null,
      createdAt: inst.created_at,
    };
  });

  const now = Date.now();
  const d7 = now - 7 * 86400000;
  const d30 = now - 30 * 86400000;
  const dist: PlanDistribution = { gratis: 0, basic: 0, pro: 0, institusi: 0, guru: 0 };
  for (const i of result) dist[i.effectivePlanKey] += 1;

  // Pemasukan bulan berjalan dari billing manual (defensif: tabel boleh belum ada).
  let monthlyRevenue = 0;
  {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const { data: bills, error: billErr } = await svc
      .from("billing_records")
      .select("jumlah, status, created_at")
      .eq("status", "paid")
      .gte("created_at", monthStart.toISOString());
    if (!billErr && bills) {
      monthlyRevenue = (bills as { jumlah: number | string | null }[]).reduce((s, b) => s + (Number(b.jumlah) || 0), 0);
    }
  }

  const stats: PlatformStats = {
    totalInstitutions: result.length,
    trialing: result.filter((i) => i.status === "trial").length,
    active: result.filter((i) => i.status === "active" || i.status === "founding_free").length,
    suspended: result.filter((i) => i.status === "suspended").length,
    totalTeachers: result.reduce((s, i) => s + i.teacherCount, 0),
    pendingTeachers: result.reduce((s, i) => s + i.pendingTeacherCount, 0),
    newSchools7d: result.filter((i) => new Date(i.createdAt).getTime() >= d7).length,
    newSchools30d: result.filter((i) => new Date(i.createdAt).getTime() >= d30).length,
    activeNow: result.reduce((s, i) => s + i.activeNow, 0),
    sessionsThisWeek: result.reduce((s, i) => s + i.sessionsThisWeek, 0),
    totalStudentSessions: result.reduce((s, i) => s + i.studentSessionCount, 0),
    planDistribution: dist,
    business: computeBusinessMetrics(result),
    monthlyRevenue,
  };

  const trialsExpiring = result
    .filter((i) => i.status === "trial" && i.trialDaysLeft > 0 && i.trialDaysLeft <= 3)
    .sort((a, b) => a.trialDaysLeft - b.trialDaysLeft);
  const nearQuota: NearQuotaItem[] = result
    .filter((i) => i.maxConcurrentStudents > 0 && i.activeNow >= Math.ceil(i.maxConcurrentStudents * 0.8))
    .map((i) => ({ institution: i, activeNow: i.activeNow, max: i.maxConcurrentStudents, pct: Math.round((i.activeNow / i.maxConcurrentStudents) * 100) }))
    .sort((a, b) => b.pct - a.pct);

  const alerts: PlatformAlerts = { trialsExpiring, nearQuota, pendingTeachers: stats.pendingTeachers };

  return { institutions: result, stats, alerts, trend };
}

const HEALTH_TABLES: [string, string][] = [
  ["institutions", "Sekolah"],
  ["profiles", "Pengguna"],
  ["exams", "Ujian"],
  ["questions", "Soal"],
  ["student_sessions", "Sesi ujian"],
  ["messages", "Pesan"],
  ["notifications", "Notifikasi"],
  ["security_audit_events", "Audit"],
];

/**
 * Kesehatan platform: ukuran DB (RPC platform_db_size) + jumlah baris tabel
 * utama. Defensif — RPC/tabel yang belum ada dianggap tidak tersedia / 0.
 */
export async function getPlatformHealth(): Promise<PlatformHealth> {
  const DB_LIMIT = 500 * 1024 * 1024; // free-tier Supabase ~500 MB
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { available: false, dbBytes: null, dbLimitBytes: DB_LIMIT, tables: [] };

  const svc = createServiceClient();

  let dbBytes: number | null = null;
  try {
    const { data, error } = await svc.rpc("platform_db_size");
    if (!error && data != null) dbBytes = Number(data as number);
  } catch {
    /* RPC belum dibuat — biarkan null */
  }

  const counts = await Promise.all(
    HEALTH_TABLES.map(async ([name]) => {
      try {
        const { count } = await svc.from(name).select("*", { count: "exact", head: true });
        return count ?? 0;
      } catch {
        return 0;
      }
    })
  );
  const tables = HEALTH_TABLES.map(([name, label], i) => ({ name, label, rows: counts[i] }));

  return { available: true, dbBytes, dbLimitBytes: DB_LIMIT, tables };
}

export async function setInstitutionStatus(
  institutionId: string,
  status: InstitutionStatus
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };

  const svc = createServiceClient();
  // Lindungi institusi founding dari suspend tak sengaja
  const { data: inst } = await svc.from("institutions").select("nama, founding").eq("id", institutionId).single();
  if (inst?.founding && status === "suspended") {
    return { error: "Institusi founding tidak boleh di-suspend." };
  }
  const { error } = await svc.from("institutions").update({ status }).eq("id", institutionId);
  if (error) return { error: "Gagal mengubah status sekolah." };

  await recordAuditEvent({
    eventType: "institution_status_changed",
    actorUserId: guard.userId,
    metadata: { institutionId, institutionName: inst?.nama ?? null, status },
  });
  revalidatePath("/super-admin");
  return { success: true };
}

export async function extendTrial(
  institutionId: string,
  days: number
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };

  const svc = createServiceClient();
  const { data: inst } = await svc.from("institutions").select("nama").eq("id", institutionId).single();
  const newEnd = new Date(Date.now() + days * 86400000).toISOString();
  const { error } = await svc
    .from("institutions")
    .update({ status: "trial", plan: "pro", trial_ends_at: newEnd })
    .eq("id", institutionId);
  if (error) return { error: "Gagal memperpanjang trial." };

  await recordAuditEvent({
    eventType: "institution_trial_extended",
    actorUserId: guard.userId,
    metadata: { institutionId, institutionName: inst?.nama ?? null, days, trialEndsAt: newEnd },
  });
  revalidatePath("/super-admin");
  return { success: true };
}

/**
 * Ubah paket sekolah langsung (Gratis/Basic/Pro/Institusi). Super admin saja.
 * Set status='active' agar getEffectivePlan menghormati paket tersimpan, dan
 * bersihkan trial_ends_at. Boleh dipanggil walau institusi masih founding=true
 * (getEffectivePlan mengabaikan plan/status tersimpan selama founding=true, jadi
 * ini aman — nilai baru langsung berlaku begitu founding dicabut lewat Override
 * lanjutan; lihat setInstitutionOverrides).
 */
export async function setInstitutionPlan(
  institutionId: string,
  plan: InstitutionPlan
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!VALID_PLANS.includes(plan)) return { error: "Paket tidak valid." };

  const svc = createServiceClient();
  const { data: inst } = await svc.from("institutions").select("nama, founding").eq("id", institutionId).single();
  if (!inst) return { error: "Sekolah tidak ditemukan." };

  const { error } = await svc
    .from("institutions")
    .update({
      plan,
      status: "active",
      trial_ends_at: null,
      max_concurrent_students: PLAN_LIMITS[plan].maxConcurrentStudents,
    })
    .eq("id", institutionId);
  if (error) return { error: "Gagal mengubah paket sekolah." };

  await recordAuditEvent({
    eventType: "institution_plan_changed",
    actorUserId: guard.userId,
    metadata: { institutionId, institutionName: inst.nama, plan },
  });
  revalidatePath("/super-admin");
  return { success: true };
}

/**
 * Override lanjutan per sekolah: kuota peserta custom, status founding, & tanggal
 * trial manual — di luar preset paket. Super admin saja.
 */
export async function setInstitutionOverrides(
  institutionId: string,
  opts: { quotaOverride?: number | null; founding?: boolean; trialEndsAt?: string | null }
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };

  const svc = createServiceClient();
  const { data: inst } = await svc.from("institutions").select("nama").eq("id", institutionId).single();
  if (!inst) return { error: "Sekolah tidak ditemukan." };

  const patch: Record<string, unknown> = {};
  if ("quotaOverride" in opts) {
    const v = opts.quotaOverride;
    if (v != null && (!Number.isFinite(v) || v <= 0 || v > 10_000)) return { error: "Kuota override tidak valid (maks 10.000)." };
    patch.max_students_override = v != null ? Math.trunc(v) : null;
  }
  if (typeof opts.founding === "boolean") patch.founding = opts.founding;
  if ("trialEndsAt" in opts) {
    patch.trial_ends_at = opts.trialEndsAt ?? null;
    if (opts.trialEndsAt) patch.status = "trial";
  }
  if (Object.keys(patch).length === 0) return { error: "Tidak ada perubahan." };

  const { error } = await svc.from("institutions").update(patch).eq("id", institutionId);
  if (error) return { error: "Gagal menyimpan override." };

  await recordAuditEvent({
    eventType: "institution_overrides_changed",
    actorUserId: guard.userId,
    metadata: { institutionId, institutionName: inst.nama, ...patch },
  });
  revalidatePath("/super-admin");
  return { success: true };
}

/**
 * HAPUS SEKOLAH beserta SELURUH datanya (permanen). Super admin saja.
 * Urutan: ujian (cascade soal/opsi/sesi/jawaban/seb/akses) -> roster ->
 * undangan -> akun (auth users) + profil -> institusi. Founding diblokir.
 */
export async function deleteInstitution(
  institutionId: string
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!institutionId) return { error: "Institusi tidak valid." };

  const svc = createServiceClient();
  const { data: inst } = await svc
    .from("institutions")
    .select("id, nama, founding")
    .eq("id", institutionId)
    .single();
  if (!inst) return { error: "Sekolah tidak ditemukan." };
  if (inst.founding) return { error: "Sekolah founding tidak boleh dihapus." };

  // 1) Ujian (cascade: soal, opsi, sesi siswa, jawaban, kode SEB, akses rekap).
  const { error: examErr } = await svc.from("exams").delete().eq("institution_id", institutionId);
  if (examErr) {
    console.error("Gagal hapus ujian sekolah:", examErr);
    return { error: "Gagal menghapus ujian sekolah." };
  }
  // Defensif: bersihkan sesi yatim (kalau ada) agar tak memblok hapus institusi.
  await svc.from("student_sessions").delete().eq("institution_id", institutionId);

  // 2) Roster & undangan guru.
  await svc.from("student_roster").delete().eq("institution_id", institutionId);
  await svc.from("teacher_invites").delete().eq("institution_id", institutionId);

  // 3) Akun login (auth users) + profil admin/guru sekolah.
  //    PENGAMAN: JANGAN pernah hapus super_admin (lintas-tenant) walau
  //    institution_id-nya kebetulan terisi sekolah ini.
  const { data: members } = await svc
    .from("profiles")
    .select("id")
    .eq("institution_id", institutionId)
    .neq("role", "super_admin");
  for (const m of members || []) {
    try {
      await svc.auth.admin.deleteUser(m.id as string);
    } catch (e) {
      console.error("Gagal hapus akun:", m.id, e);
    }
  }
  await svc.from("profiles").delete().eq("institution_id", institutionId).neq("role", "super_admin");

  // Lepaskan super_admin dari sekolah ini (jangan dihapus) agar tak memblok
  // penghapusan institusi & akun super admin tetap selamat.
  await svc
    .from("profiles")
    .update({ institution_id: null })
    .eq("institution_id", institutionId)
    .eq("role", "super_admin");

  // 4) Institusi.
  const { error: instErr } = await svc.from("institutions").delete().eq("id", institutionId);
  if (instErr) {
    console.error("Gagal hapus institusi:", instErr);
    return { error: "Gagal menghapus sekolah (masih ada data terkait)." };
  }

  await recordAuditEvent({
    eventType: "institution_deleted",
    actorUserId: guard.userId,
    metadata: { institutionId, institutionName: inst.nama },
  });
  console.warn(`[SUPERADMIN] Sekolah dihapus: ${inst.nama} (${institutionId})`);
  revalidatePath("/super-admin");
  return { success: true };
}

// ============================================================
// Detail per sekolah (drill-down, lazy)
// ============================================================

export interface InstitutionMember {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  role: "admin" | "teacher";
  examCount?: number;
}

export interface InstitutionInviteLite {
  id: string;
  reusable: boolean;
  redeemedCount: number;
  expiresAt: string | null;
  createdAt: string | null;
}

export interface InstitutionExamLite {
  id: string;
  mapel: string;
  kategori: string | null;
  archived: boolean;
  createdAt: string;
}

export interface InstitutionEventLite {
  id: string;
  eventType: string;
  createdAt: string;
}

export interface BillingRecord {
  id: string;
  institutionId: string;
  jumlah: number;
  plan: string | null;
  periodeMulai: string | null;
  periodeSelesai: string | null;
  metode: string | null;
  catatan: string | null;
  status: "paid" | "pending";
  createdAt: string;
}

interface BillingRow {
  id: string;
  institution_id: string;
  jumlah: number | string | null;
  plan: string | null;
  periode_mulai: string | null;
  periode_selesai: string | null;
  metode: string | null;
  catatan: string | null;
  status: string | null;
  created_at: string;
}

function mapBilling(r: BillingRow): BillingRecord {
  return {
    id: r.id,
    institutionId: r.institution_id,
    jumlah: Number(r.jumlah) || 0,
    plan: r.plan ?? null,
    periodeMulai: r.periode_mulai ?? null,
    periodeSelesai: r.periode_selesai ?? null,
    metode: r.metode ?? null,
    catatan: r.catatan ?? null,
    status: r.status === "pending" ? "pending" : "paid",
    createdAt: r.created_at,
  };
}

export interface InstitutionDetail {
  id: string;
  nama: string;
  slug: string | null;
  status: InstitutionStatus;
  founding: boolean;
  effectivePlanLabel: string;
  trialDaysLeft: number;
  trialEndsAt: string | null;
  planExpiresAt: string | null;
  maxConcurrentStudents: number;
  createdAt: string;
  admins: InstitutionMember[];
  teachers: InstitutionMember[];
  invites: InstitutionInviteLite[];
  recentExams: InstitutionExamLite[];
  usage: { sessionsTotal: number; sessionsWeek: number; activeNow: number };
  recentEvents: InstitutionEventLite[];
  billing: BillingRecord[];
  billingTotal: number;
}

async function emailForUser(svc: Svc, userId: string): Promise<string | null> {
  try {
    const { data } = await svc.auth.admin.getUserById(userId);
    return data.user?.email ?? null;
  } catch {
    return null;
  }
}

export async function getInstitutionDetail(
  institutionId: string
): Promise<{ data?: InstitutionDetail; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!institutionId) return { error: "Institusi tidak valid." };

  const svc = createServiceClient();
  const { data: inst } = await svc.from("institutions").select("*").eq("id", institutionId).single();
  if (!inst) return { error: "Sekolah tidak ditemukan." };
  const institution = inst as Institution;

  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const [
    profilesRes,
    examsRes,
    examByCreatorRes,
    sessTotalRes,
    sessWeekRes,
    sessActiveRes,
    eventsRes,
    invitesRes,
    billingRes,
  ] = await Promise.all([
    svc.from("profiles").select("id, role, full_name, phone, status").eq("institution_id", institutionId).neq("role", "super_admin"),
    svc.from("exams").select("id, mapel, kategori, archived_at, created_at").eq("institution_id", institutionId).order("created_at", { ascending: false }).limit(8),
    svc.from("exams").select("created_by").eq("institution_id", institutionId),
    svc.from("student_sessions").select("id", { count: "exact", head: true }).eq("institution_id", institutionId),
    svc.from("student_sessions").select("id", { count: "exact", head: true }).eq("institution_id", institutionId).gte("waktu_login", weekAgo),
    svc.from("student_sessions").select("id", { count: "exact", head: true }).eq("institution_id", institutionId).in("status", ["login", "in_progress"]),
    svc.from("security_audit_events").select("id, event_type, created_at").filter("metadata->>institutionId", "eq", institutionId).order("created_at", { ascending: false }).limit(10),
    svc.from("teacher_invites").select("id, reusable, redeemed_count, expires_at, created_at").eq("institution_id", institutionId).is("used_at", null).order("created_at", { ascending: false }),
    svc.from("billing_records").select("*").eq("institution_id", institutionId).order("created_at", { ascending: false }),
  ]);

  const profiles = (profilesRes.data || []) as { id: string; role: string; full_name: string | null; phone: string | null; status: string }[];

  // Hitung jumlah ujian per pembuat (guru).
  const examCountByCreator = new Map<string, number>();
  for (const e of (examByCreatorRes.data || []) as { created_by: string | null }[]) {
    if (e.created_by) examCountByCreator.set(e.created_by, (examCountByCreator.get(e.created_by) ?? 0) + 1);
  }

  // Email per akun (terbatas pada anggota sekolah ini → ringan).
  const emails = new Map<string, string | null>();
  await Promise.all(profiles.map(async (p) => emails.set(p.id, await emailForUser(svc, p.id))));

  const toMember = (p: typeof profiles[number]): InstitutionMember => ({
    id: p.id,
    name: p.full_name ?? "(tanpa nama)",
    email: emails.get(p.id) ?? null,
    phone: p.phone,
    status: p.status,
    role: p.role === "admin" ? "admin" : "teacher",
    examCount: p.role === "teacher" ? examCountByCreator.get(p.id) ?? 0 : undefined,
  });

  const admins = profiles.filter((p) => p.role === "admin").map(toMember);
  const teachers = profiles.filter((p) => p.role === "teacher").map(toMember);

  const recentExams: InstitutionExamLite[] = ((examsRes.data || []) as { id: string; mapel: string; kategori: string | null; archived_at: string | null; created_at: string }[]).map((e) => ({
    id: e.id,
    mapel: e.mapel,
    kategori: e.kategori,
    archived: !!e.archived_at,
    createdAt: e.created_at,
  }));

  const recentEvents: InstitutionEventLite[] = ((eventsRes.data || []) as { id: string; event_type: string; created_at: string }[]).map((e) => ({
    id: e.id,
    eventType: e.event_type,
    createdAt: e.created_at,
  }));

  const invites: InstitutionInviteLite[] = ((invitesRes.data || []) as { id: string; reusable: boolean | null; redeemed_count: number | null; expires_at: string | null; created_at: string | null }[]).map((iv) => ({
    id: iv.id,
    reusable: iv.reusable === true,
    redeemedCount: Number(iv.redeemed_count) || 0,
    expiresAt: iv.expires_at,
    createdAt: iv.created_at,
  }));

  // Catatan pembayaran manual (defensif: tabel mungkin belum ada → kosong).
  const billing: BillingRecord[] = billingRes.error ? [] : ((billingRes.data || []) as BillingRow[]).map(mapBilling);
  const billingTotal = billing.reduce((s, b) => (b.status === "paid" ? s + b.jumlah : s), 0);

  const eff = getEffectivePlan(institution);

  return {
    data: {
      id: institution.id,
      nama: institution.nama,
      slug: institution.slug,
      status: institution.status,
      founding: institution.founding,
      effectivePlanLabel: eff.label,
      trialDaysLeft: eff.trialDaysLeft,
      trialEndsAt: institution.trial_ends_at,
      planExpiresAt: institution.plan_expires_at ?? null,
      maxConcurrentStudents: eff.limits.maxConcurrentStudents,
      createdAt: institution.created_at,
      admins,
      teachers,
      invites,
      recentExams,
      usage: {
        sessionsTotal: sessTotalRes.count ?? 0,
        sessionsWeek: sessWeekRes.count ?? 0,
        activeNow: sessActiveRes.count ?? 0,
      },
      recentEvents,
      billing,
      billingTotal,
    },
  };
}

// ============================================================
// Catatan billing/langganan manual (Fase 8)
// ============================================================

export async function addBillingRecord(input: {
  institutionId: string;
  jumlah: number;
  plan?: string | null;
  periodeMulai?: string | null;
  periodeSelesai?: string | null;
  metode?: string | null;
  catatan?: string | null;
  status?: "paid" | "pending";
}): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!input.institutionId) return { error: "Sekolah tidak valid." };
  const jumlah = Number(input.jumlah);
  if (!Number.isFinite(jumlah) || jumlah < 0) return { error: "Jumlah tidak valid." };

  const svc = createServiceClient();
  const { data: inst } = await svc.from("institutions").select("nama").eq("id", input.institutionId).single();
  if (!inst) return { error: "Sekolah tidak ditemukan." };

  const { error } = await svc.from("billing_records").insert({
    institution_id: input.institutionId,
    jumlah,
    plan: input.plan || null,
    periode_mulai: input.periodeMulai || null,
    periode_selesai: input.periodeSelesai || null,
    metode: input.metode || null,
    catatan: input.catatan || null,
    status: input.status === "pending" ? "pending" : "paid",
    created_by: guard.userId ?? null,
  });
  if (error) {
    return { error: error.code === "42P01" ? "Tabel billing belum dibuat. Jalankan migrasi terlebih dahulu." : "Gagal menyimpan catatan pembayaran." };
  }

  await recordAuditEvent({
    eventType: "billing_record_added",
    actorUserId: guard.userId,
    metadata: { institutionId: input.institutionId, institutionName: inst.nama, jumlah, status: input.status ?? "paid" },
  });
  revalidatePath("/super-admin");
  return { success: true };
}

export async function deleteBillingRecord(id: string): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!id) return { error: "Catatan tidak valid." };

  const svc = createServiceClient();
  const { error } = await svc.from("billing_records").delete().eq("id", id);
  if (error) return { error: "Gagal menghapus catatan pembayaran." };

  await recordAuditEvent({ eventType: "billing_record_deleted", actorUserId: guard.userId, metadata: { id } });
  revalidatePath("/super-admin");
  return { success: true };
}

/**
 * Kirim (ulang) email pendampingan ke admin sekolah / guru mandiri sebuah tenant
 * berbayar. Dipakai untuk pembeli yang aktif sebelum email otomatis ada, sekaligus
 * menguji konfigurasi SMTP (error SMTP dilaporkan apa adanya).
 */
export async function sendPendampinganEmail(
  institutionId: string
): Promise<{ success?: boolean; error?: string; sentTo?: string[] }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!institutionId) return { error: "Sekolah tidak valid." };

  const svc = createServiceClient();
  const { data: inst } = await svc
    .from("institutions")
    .select("nama, plan, status, plan_expires_at")
    .eq("id", institutionId)
    .maybeSingle();
  if (!inst) return { error: "Sekolah tidak ditemukan." };
  const plan = inst.plan as InstitutionPlan;
  if (inst.status !== "active" || !plan || plan === "gratis" || !inst.plan_expires_at) {
    return { error: "Email pendampingan hanya untuk sekolah dengan paket berbayar aktif." };
  }

  const { data: owners } = await svc
    .from("profiles")
    .select("id, full_name")
    .eq("institution_id", institutionId)
    .in("role", ["admin", "teacher_solo"]);
  if (!owners || owners.length === 0) return { error: "Sekolah ini belum punya admin." };

  const res = await sendPendampinganEmails(svc, {
    namaInstitusi: (inst.nama as string) || "sekolah Anda",
    planLabel: planLabel(plan),
    berlakuHingga: new Date(inst.plan_expires_at as string),
    owners: owners.map((o) => ({ id: o.id as string, full_name: (o.full_name as string | null) ?? null })),
  });
  if (res.notConfigured) return { error: "SMTP_PASSWORD belum diset di Vercel (atau belum di-redeploy)." };
  if (res.sentTo.length === 0) {
    const detail = res.failed[0]?.error;
    return { error: detail ? `Gagal kirim email: ${detail}` : "Tidak ada alamat email admin yang bisa dikirimi." };
  }

  await recordAuditEvent({
    eventType: "pendampingan_email_sent",
    actorUserId: guard.userId,
    metadata: { institutionId, institutionName: inst.nama, sentTo: res.sentTo.length, failed: res.failed.length },
  });
  return { success: true, sentTo: res.sentTo };
}

// ============================================================
// Permintaan langganan (alur pembayaran manual + WhatsApp)
// ============================================================

export interface SubscriptionRequestItem {
  id: string;
  institutionId: string;
  institutionName: string;
  plan: string;
  durationMonths: number;
  amount: number;
  method: string | null;
  proofUrl: string | null;
  note: string | null;
  status: "pending" | "approved" | "rejected" | "canceled" | "expired";
  requesterName: string | null;
  adminPhone: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
}

interface SubReqRow {
  id: string;
  institution_id: string;
  plan: string | null;
  duration_months: number | string | null;
  amount: number | string | null;
  method: string | null;
  proof_url: string | null;
  note: string | null;
  status: string | null;
  requested_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
}

/** Daftar permintaan langganan (terbaru dulu) + jumlah pending untuk badge. */
export async function getSubscriptionRequests(): Promise<{ items: SubscriptionRequestItem[]; pendingCount: number; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { items: [], pendingCount: 0, error: guard.error };

  const svc = createServiceClient();
  const { data, error } = await svc
    .from("subscription_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    if (error.code === "42P01") return { items: [], pendingCount: 0 };
    return { items: [], pendingCount: 0, error: "Gagal memuat permintaan langganan." };
  }
  const rows = (data || []) as SubReqRow[];

  // Nama sekolah + nama/telepon pemohon (query .in ringkas).
  const instIds = Array.from(new Set(rows.map((r) => r.institution_id)));
  const reqIds = Array.from(new Set(rows.map((r) => r.requested_by).filter((x): x is string => !!x)));
  const instName = new Map<string, string>();
  const reqInfo = new Map<string, { name: string | null; phone: string | null }>();
  if (instIds.length) {
    const { data: insts } = await svc.from("institutions").select("id, nama").in("id", instIds);
    for (const i of (insts || []) as { id: string; nama: string }[]) instName.set(i.id, i.nama);
  }
  if (reqIds.length) {
    const { data: profs } = await svc.from("profiles").select("id, full_name, phone").in("id", reqIds);
    for (const p of (profs || []) as { id: string; full_name: string | null; phone: string | null }[]) reqInfo.set(p.id, { name: p.full_name, phone: p.phone });
  }

  const items: SubscriptionRequestItem[] = rows.map((r) => {
    const status = (["pending", "approved", "rejected", "canceled", "expired"] as const).find((s) => s === r.status) ?? "pending";
    const info = r.requested_by ? reqInfo.get(r.requested_by) : undefined;
    return {
      id: r.id,
      institutionId: r.institution_id,
      institutionName: instName.get(r.institution_id) ?? "(sekolah)",
      plan: r.plan ?? "pro",
      durationMonths: Number(r.duration_months) || 1,
      amount: Number(r.amount) || 0,
      method: r.method ?? null,
      proofUrl: r.proof_url ?? null,
      note: r.note ?? null,
      status,
      requesterName: info?.name ?? null,
      adminPhone: info?.phone ?? null,
      reviewedAt: r.reviewed_at ?? null,
      reviewNote: r.review_note ?? null,
      createdAt: r.created_at,
    };
  });
  return { items, pendingCount: items.filter((i) => i.status === "pending").length };
}

async function notifyInstitutionAdmins(svc: Svc, institutionId: string, title: string, body: string): Promise<void> {
  const { data: admins } = await svc.from("profiles").select("id").eq("institution_id", institutionId).eq("role", "admin");
  await notifyMany(
    (admins || []).map((a) => ({
      userId: a.id as string,
      institutionId,
      type: "message" as const,
      title,
      body,
      href: "/admin/langganan",
    }))
  );
}

/**
 * Setujui permintaan & AKTIFKAN paket: set plan + status active + masa aktif
 * (now + durasi, menumpuk bila masih aktif) + catat billing. Founding diblokir.
 */
export async function approveSubscriptionRequest(
  id: string,
  opts?: { amount?: number }
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!id) return { error: "Permintaan tidak valid." };

  const svc = createServiceClient();
  const { data: reqRow, error: reqErr } = await svc.from("subscription_requests").select("*").eq("id", id).single();
  if (reqErr || !reqRow) return { error: "Permintaan tidak ditemukan." };
  const req = reqRow as SubReqRow;
  if (req.status !== "pending") return { error: "Permintaan sudah diproses." };

  const res = await activateSubscriptionRequest(svc, req, {
    amount: opts?.amount,
    method: req.method || "manual",
    actorUserId: guard.userId ?? null,
    auto: false,
  });
  if (res.error) return { error: res.error };
  revalidatePath("/super-admin");
  return { success: true };
}

export async function rejectSubscriptionRequest(id: string, reason?: string): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!id) return { error: "Permintaan tidak valid." };

  const svc = createServiceClient();
  const { data: reqRow } = await svc.from("subscription_requests").select("institution_id, status").eq("id", id).single();
  if (!reqRow) return { error: "Permintaan tidak ditemukan." };
  if (reqRow.status !== "pending") return { error: "Permintaan sudah diproses." };

  const { error } = await svc
    .from("subscription_requests")
    .update({ status: "rejected", reviewed_by: guard.userId ?? null, reviewed_at: new Date().toISOString(), review_note: (reason || "").slice(0, 300) || null })
    .eq("id", id);
  if (error) return { error: "Gagal menolak permintaan." };

  await notifyInstitutionAdmins(
    svc,
    reqRow.institution_id as string,
    "Permintaan langganan ditinjau",
    reason ? `Permintaan belum dapat diproses: ${reason}` : "Permintaan langganan belum dapat diproses. Silakan hubungi kami via WhatsApp."
  );

  await recordAuditEvent({ eventType: "subscription_rejected", actorUserId: guard.userId, metadata: { requestId: id, institutionId: reqRow.institution_id } });
  revalidatePath("/super-admin");
  return { success: true };
}

// ============================================================
// Kelola pengguna per akun (Fase 1)
// ============================================================

interface TargetMember {
  id: string;
  role: string;
  institution_id: string | null;
  status: string;
}

async function loadMember(svc: Svc, profileId: string): Promise<TargetMember | null> {
  const { data } = await svc
    .from("profiles")
    .select("id, role, institution_id, status")
    .eq("id", profileId)
    .maybeSingle();
  return (data as TargetMember) ?? null;
}

/** Jumlah admin AKTIF lain di institusi (untuk lindungi admin terakhir). */
async function otherActiveAdminCount(svc: Svc, institutionId: string, excludeId: string): Promise<number> {
  const { count } = await svc
    .from("profiles")
    .select("id", { count: "exact", head: true })
    .eq("institution_id", institutionId)
    .eq("role", "admin")
    .eq("status", "active")
    .neq("id", excludeId);
  return count ?? 0;
}

export async function setMemberStatus(
  profileId: string,
  status: "active" | "suspended"
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  const svc = createServiceClient();
  const m = await loadMember(svc, profileId);
  if (!m) return { error: "Pengguna tidak ditemukan." };
  if (m.role === "super_admin") return { error: "Tidak boleh mengubah super admin." };
  if (status === "suspended" && m.role === "admin" && m.institution_id) {
    if ((await otherActiveAdminCount(svc, m.institution_id, profileId)) === 0)
      return { error: "Tidak bisa menonaktifkan admin terakhir sekolah." };
  }
  const { error } = await svc.from("profiles").update({ status }).eq("id", profileId);
  if (error) return { error: "Gagal mengubah status pengguna." };
  await recordAuditEvent({ eventType: "member_status_changed", actorUserId: guard.userId, metadata: { profileId, status, institutionId: m.institution_id } });
  revalidatePath("/super-admin");
  return { success: true };
}

export async function setMemberRole(
  profileId: string,
  role: "admin" | "teacher"
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  const svc = createServiceClient();
  const m = await loadMember(svc, profileId);
  if (!m) return { error: "Pengguna tidak ditemukan." };
  if (m.role === "super_admin") return { error: "Tidak boleh mengubah super admin." };
  if (role === "teacher" && m.role === "admin" && m.institution_id) {
    if ((await otherActiveAdminCount(svc, m.institution_id, profileId)) === 0)
      return { error: "Tidak bisa menurunkan admin terakhir sekolah." };
  }
  const { error } = await svc.from("profiles").update({ role, status: "active" }).eq("id", profileId);
  if (error) return { error: "Gagal mengubah peran pengguna." };
  await recordAuditEvent({ eventType: "member_role_changed", actorUserId: guard.userId, metadata: { profileId, role, institutionId: m.institution_id } });
  revalidatePath("/super-admin");
  return { success: true };
}

export async function resetMemberPassword(
  profileId: string
): Promise<{ password?: string; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  const svc = createServiceClient();
  const m = await loadMember(svc, profileId);
  if (!m) return { error: "Pengguna tidak ditemukan." };
  if (m.role === "super_admin") return { error: "Tidak boleh mereset super admin." };
  const password = `Cbt-${randomBytes(6).toString("base64url")}`;
  const { error } = await svc.auth.admin.updateUserById(profileId, { password });
  if (error) return { error: "Gagal mereset sandi." };
  await recordAuditEvent({ eventType: "member_password_reset", actorUserId: guard.userId, metadata: { profileId, institutionId: m.institution_id } });
  return { password };
}

export async function deleteMember(
  profileId: string
): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  const svc = createServiceClient();
  const m = await loadMember(svc, profileId);
  if (!m) return { error: "Pengguna tidak ditemukan." };
  if (m.role === "super_admin") return { error: "Tidak boleh menghapus super admin." };
  if (m.role === "admin" && m.institution_id) {
    if ((await otherActiveAdminCount(svc, m.institution_id, profileId)) === 0)
      return { error: "Tidak bisa menghapus admin terakhir sekolah." };
  }
  try {
    await svc.auth.admin.deleteUser(profileId);
  } catch (e) {
    console.error("deleteMember auth:", e);
  }
  const { error } = await svc.from("profiles").delete().eq("id", profileId);
  if (error) return { error: "Gagal menghapus akun." };
  await recordAuditEvent({ eventType: "member_deleted", actorUserId: guard.userId, metadata: { profileId, institutionId: m.institution_id } });
  revalidatePath("/super-admin");
  return { success: true };
}

export async function revokeInvite(inviteId: string): Promise<{ success?: boolean; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { error: guard.error };
  if (!inviteId) return { error: "Undangan tidak valid." };
  const svc = createServiceClient();
  const { error } = await svc.from("teacher_invites").delete().eq("id", inviteId);
  if (error) return { error: "Gagal mencabut undangan." };
  await recordAuditEvent({ eventType: "invite_revoked", actorUserId: guard.userId, metadata: { inviteId } });
  revalidatePath("/super-admin");
  return { success: true };
}

// ============================================================
// Audit log platform (read-only)
// ============================================================

export interface AuditLogEntry {
  id: string;
  eventType: string;
  createdAt: string;
  actorName: string | null;
  institutionName: string | null;
}

function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42P01" || (error.message ?? "").includes("security_audit_events");
}

export interface AuditLogPage {
  entries: AuditLogEntry[];
  total: number;
  error?: string;
}

async function attachActorNames(svc: Svc, rows: { actor_user_id: string | null }[]): Promise<Map<string, string>> {
  const ids = Array.from(new Set(rows.map((r) => r.actor_user_id).filter((x): x is string => !!x)));
  const map = new Map<string, string>();
  if (ids.length) {
    const { data } = await svc.from("profiles").select("id, full_name").in("id", ids);
    for (const p of (data || []) as { id: string; full_name: string | null }[]) if (p.full_name) map.set(p.id, p.full_name);
  }
  return map;
}

/** Audit log lengkap dengan filter + paginasi. */
export async function getPlatformAuditLogFull(opts: {
  eventType?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}): Promise<AuditLogPage> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { entries: [], total: 0, error: guard.error };

  const svc = createServiceClient();
  const pageSize = Math.min(Math.max(opts.pageSize ?? 50, 1), 200);
  const page = Math.max(opts.page ?? 1, 1);

  let q = svc
    .from("security_audit_events")
    .select("id, event_type, actor_user_id, metadata, created_at", { count: "exact" })
    .order("created_at", { ascending: false });
  if (opts.eventType) q = q.eq("event_type", opts.eventType);
  if (opts.from) q = q.gte("created_at", opts.from);
  if (opts.to) q = q.lte("created_at", opts.to);
  q = q.range((page - 1) * pageSize, page * pageSize - 1);

  const { data, count, error } = await q;
  if (error) {
    if (isMissingTable(error)) return { entries: [], total: 0 };
    return { entries: [], total: 0, error: "Gagal memuat audit log." };
  }
  const rows = (data || []) as { id: string; event_type: string; actor_user_id: string | null; metadata: Record<string, unknown> | null; created_at: string }[];
  const actorName = await attachActorNames(svc, rows);
  const entries: AuditLogEntry[] = rows.map((r) => ({
    id: r.id,
    eventType: r.event_type,
    createdAt: r.created_at,
    actorName: r.actor_user_id ? actorName.get(r.actor_user_id) ?? null : null,
    institutionName: r.metadata && typeof r.metadata.institutionName === "string" ? r.metadata.institutionName : null,
  }));
  return { entries, total: count ?? 0 };
}

export async function getPlatformAuditLog(limit = 20): Promise<{ entries: AuditLogEntry[]; error?: string }> {
  const guard = await requireSuperAdmin();
  if (!guard.ok) return { entries: [], error: guard.error };

  const svc = createServiceClient();
  const { data, error } = await svc
    .from("security_audit_events")
    .select("id, event_type, actor_user_id, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 100));

  if (error) {
    if (isMissingTable(error)) return { entries: [] };
    return { entries: [], error: "Gagal memuat audit log." };
  }

  const rows = (data || []) as { id: string; event_type: string; actor_user_id: string | null; metadata: Record<string, unknown> | null; created_at: string }[];

  // Nama aktor (1 query .in untuk semua actor_user_id unik).
  const actorIds = Array.from(new Set(rows.map((r) => r.actor_user_id).filter((x): x is string => !!x)));
  const actorName = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: profs } = await svc.from("profiles").select("id, full_name").in("id", actorIds);
    for (const p of (profs || []) as { id: string; full_name: string | null }[]) {
      if (p.full_name) actorName.set(p.id, p.full_name);
    }
  }

  const entries: AuditLogEntry[] = rows.map((r) => ({
    id: r.id,
    eventType: r.event_type,
    createdAt: r.created_at,
    actorName: r.actor_user_id ? actorName.get(r.actor_user_id) ?? null : null,
    institutionName: (r.metadata && typeof r.metadata.institutionName === "string" ? r.metadata.institutionName : null),
  }));

  return { entries };
}
