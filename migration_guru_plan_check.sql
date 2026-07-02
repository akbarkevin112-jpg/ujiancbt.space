-- ====================== migration_guru_plan_check.sql ======================
-- FIX: izinkan paket 'guru' pada institutions.plan.
--
-- Bug: constraint `institutions_plan_check` (dari migration_f2_onboarding.sql) hanya
-- mengizinkan ('gratis','basic','pro','institusi') → pendaftaran GURU MANDIRI
-- (insert institusi dengan plan='guru') DITOLAK (error 23514) sehingga gagal.
-- Paket 'guru' ditambahkan di kode (PR fondasi guru mandiri) tapi constraint DB
-- belum ikut dilonggarkan. Migrasi ini memperbaikinya. Idempotent (drop+add).

ALTER TABLE public.institutions DROP CONSTRAINT IF EXISTS institutions_plan_check;
ALTER TABLE public.institutions
  ADD CONSTRAINT institutions_plan_check
  CHECK (plan IN ('gratis','basic','pro','institusi','guru'));

-- ============================================================================
-- VERIFIKASI:
--   select pg_get_constraintdef(oid) from pg_constraint
--     where conname='institutions_plan_check';
-- ============================================================================
