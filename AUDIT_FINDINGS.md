# Audit & Hardening — Temuan

Branch: `audit/hardening` · Baseline: `d761bc7` (tsc/lint/vitest 238/build semua hijau)

Severity: **P0** kritis (keamanan/kebocoran/produksi down) · **P1** tinggi (bug nyata) ·
**P2** sedang (korektnes/perf) · **P3** rendah (kebersihan/DX).

Status: 🔴 belum · 🟡 sedang · ✅ selesai · ⏸️ tunggu keputusan user.

---

## Ringkasan eksekutif
Audit 4 domain (keamanan/RLS, korektnes, migrasi, type/config). **1 temuan P1**
(eskalasi privilege lintas-tenant) ditemukan & diperbaiki. Sisanya sehat: isolasi
kunci jawaban, XSS, SSRF, guard service-role, defensif migrasi-pending, idempotensi
migrasi, pola Next 16 — semua terverifikasi aman. Beberapa hardening P3 diterapkan;
sisa P3 didokumentasikan (nilai rendah / churn-risk).

**Tindakan user diperlukan:**
1. **Jalankan di Supabase** `migration_fix_profile_priv_esc.sql` (tutup P1) —
   prioritas tertinggi.
2. **Jalankan** `audit_db_drift_check.sql` (read-only) lalu jalankan migrasi yang
   `ada=false` sesuai urutan di bawah.
3. Setelah PR di-merge & deploy: **smoke-test login/route-guard** (perubahan
   `middleware`→`proxy` menyentuh gerbang auth, perilaku identik tapi pastikan).

---

## Fase 1 — Keamanan & RLS
| # | Sev | Lokasi | Temuan | Perbaikan | Status |
|---|-----|--------|--------|-----------|--------|
| 1.1 | **P1** | `migration_f1_multitenancy.sql` / `migration_teacher_registration.sql` (policy `profiles_admin_update`) | Eskalasi privilege lintas-tenant: admin bisa `PATCH` langsung ke PostgREST `profiles` ubah `role`→`super_admin` (policy tak batasi kolom). DB `is_super_admin()` hanya cek `role`+`status` (bukan allowlist email), jadi akun itu dapat god-mode lintas-tenant via REST API (lewat gate UI). | Trigger `before update` blokir ubah `role`/`institution_id` oleh sesi authenticated non-super-admin (service-role & super_admin bypass). Migrasi baru `migration_fix_profile_priv_esc.sql`. | ✅ fixed (user setuju) — **jalankan SQL di Supabase** |
| 1.2 | ✅ | answer-key isolation | `getQuestionsByExam` (pilih `is_correct`) hanya dipakai di admin/teacher; payload siswa pilih opsi TANPA `is_correct`; `is_correct` siswa hanya dibaca saat scoring server-side. AMAN. | — | ✅ verified |
| 1.3 | ✅ | XSS | `sanitizeRichText` dipanggil saat tulis (create/update/import) & baca (admin & siswa); render siswa pakai `MathText html=false` (escaped). `html=true` hanya di ExamPreview (sumber tersanitasi) & importer preview. | — | ✅ verified |
| 1.4 | ✅ | SSRF | `inlineFoto` (rapor export) host-pinned ke Supabase, https-only, content-type+4MB cap, fail-closed. Upload gambar = file (bukan fetch URL), magic-byte + auth + 2MB. | — | ✅ verified |
| 1.5 | ✅ | guard service-role | `teachers.ts`/`question.ts`/`platform.ts` dll: mutasi terjaga (requireActiveAdmin/getActiveUser/requireSuperAdmin) + RLS client utk scoping tenant. | — | ✅ verified |
| 1.6 | P3 | `actions/question.ts` (`getQuestionsByExam`, `getQuestionById`) | Reader hanya andalkan RLS (tanpa cek sesi). Reachable hanya dari halaman admin/teacher (middleware-gated). Defense-in-depth. | Tambah `getActiveUser()` guard. | ✅ fixed |
| 1.7 | P3 | `api/rapor/export/route.ts` `inlineFoto` | `fetch` ikut redirect default. | `redirect: "error"` (anti-redirect-bypass). | ✅ fixed |
| 1.8 | P3 | `components/question/UnifiedImporter.tsx:262` | Preview impor render `html` mentah dari file user (self-XSS pengupload sendiri). | Didokumentasikan; finalisasi impor tetap `sanitizeRichText`. Tak diubah (klien tak bisa impor sanitize-html). | 🟡 noted |
| 1.9 | ✅ | RLS notifications/billing/platform_settings | notifications: select/update own; insert/delete service-role. billing_records: RLS on tanpa policy (service-role only). platform_settings: read authenticated (non-sensitif). | — | ✅ verified |

## Fase 2 — Korektnes runtime & bug
| # | Sev | Lokasi | Temuan | Perbaikan | Status |
|---|-----|--------|--------|-----------|--------|
| 2.1 | ✅ | DashboardLayout hot-path | Semua reader defensif thd migrasi PENDING: `getPlatformSettings` (default), `getActiveAnnouncement` (null on error), `getWelcomeState` (show:false), `getChatBootstrap` (baca `profiles` saja), `listConversations` (error→[]). Dashboard tak crash walau tabel belum ada. | — | ✅ verified |
| 2.2 | ✅ | `(student)/exam/[sessionId]/actions.ts` `submitExam` | Idempoten (short-circuit status sudah selesai), validasi jawaban lengkap, scoring server-side. | — | ✅ verified |
| 2.3 | P3 | `submitExam` | Race TOCTOU double-submit (dua panggilan serempak lolos cek status sebelum update). Dampak benign: skor deterministik sama ditulis 2×, tak ada korupsi. | (opsional) jadikan update bersyarat `.eq("status","in_progress")`. Tak diubah. | 🟡 noted |
| 2.4 | P3 | `actions/platform.ts` `getInstitutionDetail` (`emailForUser`/profil), `actions/teachers.ts` (`getUserById`/guru) | N+1: panggil admin API per akun. Hanya jalur super-admin/admin (kardinalitas rendah). | (opsional) batch via `listUsers`. Tak diubah (nilai rendah, risiko churn). | 🟡 noted |
| 2.5 | ✅ | pola Next 16 | tsc + build hijau → `params`/`searchParams` Promise di-await benar, `useSearchParams` di Suspense, `"use server"` hanya fungsi async, route handler mandiri. | — | ✅ verified |

## Fase 3 — Migrasi & drift DB
| # | Sev | Lokasi | Temuan | Perbaikan | Status |
|---|-----|--------|--------|-----------|--------|
| 3.1 | ✅ | semua `migration_*.sql` | Idempoten: 26/26 `create table if not exists`, 37/37 `add column if not exists`, `drop policy if exists` (62) ≥ `create policy` (48), fungsi `create or replace`, index `if not exists`. Tak ada DDL destruktif. | — | ✅ verified |
| 3.2 | ✅ | schema↔kode | Kolom/fungsi yang dirujuk kode ADA di migrasi: `max_students_override`, `welcomed_at`, `peserta_mode`, `archived_at`, `is_conversation_participant`, `platform_db_size`. | — | ✅ verified |
| 3.3 | ✅ | drift tooling | Skrip `audit_db_drift_check.sql` (read-only) untuk cek tabel/kolom/fungsi/trigger/RLS yang sudah ada di DB + integritas tenant. | jalankan di Supabase | ✅ delivered |

## Fase 4 — Type, lint, config & DX
| # | Sev | Lokasi | Temuan | Perbaikan | Status |
|---|-----|--------|--------|-----------|--------|
| 4.1 | P3 | `next.config.ts` | Warning Turbopack salah pilih workspace root (ada `C:\Users\akbar\package-lock.json` di induk). | Set `turbopack.root = path.resolve(__dirname)`. Warning hilang (build verified). | ✅ fixed |
| 4.2 | P3 | `src/middleware.ts` | Konvensi `middleware` deprecated di Next 16 → `proxy`. (gerbang auth) | Rename → `src/proxy.ts` (export `proxy`, matcher & perilaku identik). User setuju. | ✅ fixed |
| 4.3 | ✅ | TODO/FIXME/@ts-ignore | Tidak ada (2 "temuan" awal = false positive `placeholder="XXXXXXXX"`). `strict:true` aktif. | — | ✅ verified |
| 4.4 | P3 | 27× `any`, 83× `eslint-disable` | Lint hijau → tak menutupi error lint. `any` di blok catch/JSON; disable mayoritas `react-hooks/set-state-in-effect` & `no-img-element` (sah). | Dibiarkan (churn-risk > nilai). | 🟡 noted |
| 4.5 | P3 | `actions/pricing.ts` `sanitizePricing` | Logika sanitasi harga belum ada unit test (internal di file `"use server"`, tak bisa diimpor test). | (opsional) ekstrak ke modul murni + test. Tak diubah (hindari churn kode baru). | 🟡 noted |

---

## Item menunggu keputusan user (⏸️)
- _Tidak ada yang menggantung._ Dua item berisiko (fix P1 RLS trigger & rename
  middleware→proxy) sudah dikonfirmasi user & diterapkan. Sisa P3 sengaja
  dibiarkan (didokumentasikan di tabel).

## Daftar migrasi untuk dijalankan di Supabase (rekonsiliasi Fase 3)
1. Jalankan **`audit_db_drift_check.sql`** dulu → lihat objek mana yang `ada=false`.
2. Jalankan migrasi yang kurang, **urut dependensi** di bawah. Semua idempoten →
   yang sudah pernah dijalankan aman diulang (no-op).

Urutan aman (foundational → fitur → keamanan):
```
migration_e2_roster.sql            -- student_roster (dipakai rapor)
migration_invite_reusable.sql
migration_testimonials.sql
migration_notifications.sql
migration_rapor.sql                -- butuh student_roster
migration_penilaian.sql            -- butuh roster/rapor
migration_welcome_chat.sql         -- welcomed_at + tabel chat
migration_chat_rls_fix.sql         -- sesudah welcome_chat
migration_superadmin_overrides.sql
migration_platform_announcements.sql
migration_platform_settings.sql    -- WAJIB utk editor harga (fase 9 pakai key "pricing")
migration_platform_health.sql
migration_billing_records.sql
migration_fix_profile_priv_esc.sql -- BARU: fix keamanan P1 (audit)
```
> Tabel fondasi (f1_multitenancy, teacher_registration, exam_access, dst) diasumsikan
> sudah live. Kalau drift-check menunjukkan ada yang `false`, jalankan juga.
