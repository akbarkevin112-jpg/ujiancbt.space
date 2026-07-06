-- ====================== migration_sales_agent.sql ======================
-- Skema pendukung AI Admin Sales (n8n + Evolution API). Additive & idempotent.
-- Jalankan di Supabase SQL Editor setelah migration_ipaymu.sql +
-- migration_payment_hardening.sql.
--
-- sales_conversations = satu baris per thread WhatsApp (per nomor telepon).
-- sales_messages      = riwayat pesan per thread (audit trail — siapa yang
--                        kirim apa, kapan; dipakai AI untuk ingat konteks).
--
-- last_sales_contact_at di institutions: denormalized, dipakai query cron
-- (sweep harian trial_ends_at/plan_expires_at) tanpa join ke sales_conversations.

ALTER TABLE public.institutions
  ADD COLUMN IF NOT EXISTS last_sales_contact_at timestamptz;

CREATE TABLE IF NOT EXISTS public.sales_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid REFERENCES public.institutions(id) ON DELETE SET NULL,
  phone text NOT NULL,
  stage text NOT NULL DEFAULT 'lead', -- lead|trial_nurture|trial_urgent|invoice_pending|active|renewal|winback
  wa_opt_out boolean NOT NULL DEFAULT false,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sales_conversations_phone_idx ON public.sales_conversations (phone);
CREATE INDEX IF NOT EXISTS sales_conversations_institution_idx ON public.sales_conversations (institution_id);
CREATE UNIQUE INDEX IF NOT EXISTS sales_conversations_phone_unique ON public.sales_conversations (phone);

CREATE TABLE IF NOT EXISTS public.sales_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.sales_conversations(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('in','out')),
  sender text NOT NULL CHECK (sender IN ('ai','human','customer')),
  body text NOT NULL,
  wa_message_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sales_messages_conversation_idx ON public.sales_messages (conversation_id, created_at);

ALTER TABLE public.sales_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_messages ENABLE ROW LEVEL SECURITY;
-- Sengaja tanpa policy publik: hanya service_role (n8n via service-role key,
-- atau server action lewat createServiceClient) yang boleh baca/tulis.

COMMENT ON TABLE public.sales_conversations IS 'Thread WhatsApp AI Admin Sales — satu baris per nomor telepon.';
COMMENT ON TABLE public.sales_messages IS 'Riwayat pesan per thread sales_conversations (audit trail AI/human/customer).';

-- ============================================================================
-- VERIFIKASI:
--   select column_name from information_schema.columns
--     where table_name='sales_conversations' and column_name='wa_opt_out';
-- ============================================================================
