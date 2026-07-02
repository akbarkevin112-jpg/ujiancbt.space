-- ============================================================================
-- F2 — ONBOARDING SELF-SERVE (daftar sekolah mandiri + undangan guru)
-- ============================================================================
-- Jalankan SETELAH migration_f1_multitenancy.sql. Idempotent. Staging dulu.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1) institutions: kolom paket & masa trial
--    Model: status (siklus langganan) + plan (entitlement tier).
--    Sekolah baru: status='trial', plan='pro', trial_ends_at = now()+3 hari.
--    Setelah trial habis (job F3): plan='gratis', status='active'.
-- ----------------------------------------------------------------------------
ALTER TABLE public.institutions
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'pro',
  ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS max_concurrent_students integer NOT NULL DEFAULT 50;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='institutions_plan_check' AND conrelid='public.institutions'::regclass
  ) THEN
    ALTER TABLE public.institutions
      ADD CONSTRAINT institutions_plan_check CHECK (plan IN ('gratis','basic','pro','institusi','guru'));
  END IF;
END $$;

-- Founding (SRMA 14): plan pro + kapasitas besar (bukan trial)
UPDATE public.institutions
SET plan = 'pro', max_concurrent_students = 100000, trial_ends_at = NULL
WHERE founding = true;

-- ----------------------------------------------------------------------------
-- 2) teacher_invites: undangan guru via link (token)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teacher_invites (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id  uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  token           text NOT NULL UNIQUE,
  email           text,
  created_by      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  expires_at      timestamptz NOT NULL,
  used_at         timestamptz,
  used_by         uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_teacher_invites_institution ON public.teacher_invites(institution_id);
CREATE INDEX IF NOT EXISTS idx_teacher_invites_token ON public.teacher_invites(token);

ALTER TABLE public.teacher_invites ENABLE ROW LEVEL SECURITY;

-- Admin institusi (atau super_admin) kelola undangan institusinya.
-- Pembacaan via token saat join dilakukan server-side (Service Role, bypass RLS).
DROP POLICY IF EXISTS "invites_admin_manage" ON public.teacher_invites;
CREATE POLICY "invites_admin_manage"
  ON public.teacher_invites FOR ALL TO authenticated
  USING (public.is_super_admin() OR (public.is_admin() AND institution_id = public.current_institution_id()))
  WITH CHECK (public.is_super_admin() OR (public.is_admin() AND institution_id = public.current_institution_id()));

-- ============================================================================
-- VERIFIKASI:
--   select nama, plan, status, trial_ends_at, max_concurrent_students from public.institutions;
--   select count(*) from public.teacher_invites;
-- ============================================================================
