-- ============================================================
-- migration_subscription.sql
-- Skema langganan manual + konfirmasi WhatsApp (pengganti payment gateway).
-- Additive & idempotent — aman dijalankan ulang. Jalankan di Supabase SQL Editor.
--
-- 1) institutions.plan_expires_at : masa aktif paket berbayar (NULL = tanpa
--    kedaluwarsa, mis. founding). getEffectivePlan menurunkan ke "gratis"
--    secara on-the-fly bila sudah lewat (pola sama seperti trial_ends_at).
-- 2) subscription_requests : permintaan langganan yang diajukan sekolah lewat
--    halaman /admin/langganan. Super admin meninjau & mengaktifkan dari konsol.
--
-- Kode aplikasi ditulis DEFENSIF: bila migrasi ini belum dijalankan, paket
-- berbayar dianggap tanpa kedaluwarsa & aksi langganan memberi pesan ramah.
-- ============================================================

-- ----------------------------------------------------------------------------
-- 1) Masa aktif paket berbayar
-- ----------------------------------------------------------------------------
ALTER TABLE public.institutions
  ADD COLUMN IF NOT EXISTS plan_expires_at timestamptz;

COMMENT ON COLUMN public.institutions.plan_expires_at IS
  'Kapan paket berbayar berakhir. NULL = tanpa kedaluwarsa (mis. founding). Lewat tanggal ini, entitlement turun ke Gratis (dihitung on-the-fly seperti trial_ends_at).';

-- ----------------------------------------------------------------------------
-- 2) Permintaan langganan dari sekolah
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscription_requests (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id   uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  plan             text NOT NULL,
  duration_months  integer NOT NULL DEFAULT 1,
  amount           numeric(12,2) NOT NULL DEFAULT 0,
  method           text,
  proof_url        text,
  note             text,
  status           text NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','approved','rejected','canceled')),
  requested_by     uuid,
  reviewed_by      uuid,
  reviewed_at      timestamptz,
  review_note      text,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS subscription_requests_institution_idx
  ON public.subscription_requests (institution_id, created_at DESC);

CREATE INDEX IF NOT EXISTS subscription_requests_status_idx
  ON public.subscription_requests (status, created_at DESC);

-- Cegah lebih dari satu permintaan 'pending' per sekolah (idempoten via index parsial).
CREATE UNIQUE INDEX IF NOT EXISTS subscription_requests_one_pending_per_inst
  ON public.subscription_requests (institution_id)
  WHERE status = 'pending';

ALTER TABLE public.subscription_requests ENABLE ROW LEVEL SECURITY;
-- Sengaja TANPA policy publik (sama seperti billing_records): anon/authenticated
-- tidak punya akses; service_role (server action ber-guard) yang membaca/menulis.

-- ============================================================================
-- VERIFIKASI:
--   select column_name from information_schema.columns
--     where table_name='institutions' and column_name='plan_expires_at';
--   select count(*) from public.subscription_requests;
-- ============================================================================
