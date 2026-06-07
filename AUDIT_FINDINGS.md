# Audit & Hardening — Temuan

Branch: `audit/hardening` · Baseline: `d761bc7` (tsc/lint/vitest 238/build semua hijau)

Severity: **P0** kritis (keamanan/kebocoran/produksi down) · **P1** tinggi (bug nyata) ·
**P2** sedang (korektnes/perf) · **P3** rendah (kebersihan/DX).

Status: 🔴 belum · 🟡 sedang · ✅ selesai · ⏸️ tunggu keputusan user.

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
| _menunggu audit_ | | | | | |

## Fase 3 — Migrasi & drift DB
| # | Sev | Lokasi | Temuan | Perbaikan | Status |
|---|-----|--------|--------|-----------|--------|
| _menunggu audit_ | | | | | |

## Fase 4 — Type, lint, config & DX
| # | Sev | Lokasi | Temuan | Perbaikan | Status |
|---|-----|--------|--------|-----------|--------|
| _menunggu audit_ | | | | | |

---

## Item menunggu keputusan user (⏸️)
- _belum ada_

## Daftar migrasi untuk dijalankan di Supabase (rekonsiliasi Fase 3)
- _disusun di Fase 3_
