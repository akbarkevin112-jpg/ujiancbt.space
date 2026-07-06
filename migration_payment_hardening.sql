-- ====================== migration_payment_hardening.sql ======================
-- Perkuat integritas pembayaran setelah audit keamanan (Juli 2026). Additive &
-- idempotent — aman dijalankan ulang. Jalankan SETELAH migration_ipaymu.sql.
--
-- 1) Dedup billing per subscription_request: activateSubscriptionRequest kini
--    mengklaim baris secara atomik (UPDATE ... WHERE status='pending') sebelum
--    menulis efek samping, tapi kolom ini jadi jaring pengaman kedua di level DB
--    terhadap double-insert billing_records untuk satu pembayaran yang sama.
-- 2) Cegah baris iPaymu (payment_provider='ipaymu') tersimpan dengan amount<=0 —
--    request manual/custom (mis. paket Institusi) tetap boleh amount 0 karena
--    tidak pernah melalui payment_provider='ipaymu'.

ALTER TABLE public.billing_records
  ADD COLUMN IF NOT EXISTS source_request_id uuid REFERENCES public.subscription_requests(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS billing_records_source_request_uidx
  ON public.billing_records (source_request_id)
  WHERE source_request_id IS NOT NULL;

-- NOT VALID: berlaku untuk baris baru/diubah tanpa memvalidasi data lama (aman
-- dijalankan meski ada baris legacy yang kebetulan tak memenuhi kondisi ini).
ALTER TABLE public.subscription_requests
  DROP CONSTRAINT IF EXISTS subscription_requests_ipaymu_amount_positive;
ALTER TABLE public.subscription_requests
  ADD CONSTRAINT subscription_requests_ipaymu_amount_positive
  CHECK (payment_provider IS DISTINCT FROM 'ipaymu' OR amount > 0) NOT VALID;

-- ============================================================================
-- VERIFIKASI:
--   select column_name from information_schema.columns
--     where table_name='billing_records' and column_name='source_request_id';
-- ============================================================================
