-- ====================== migration_ipaymu.sql ======================
-- Pembayaran OTOMATIS via iPaymu (QRIS/VA in-app) di atas skema langganan yang ada.
-- Additive & idempotent — aman dijalankan ulang. Jalankan di Supabase SQL Editor.
--
-- Invoice gateway memakai subscription_requests.status='pending' + payment_provider='ipaymu'
-- (unique-one-pending index yang ada tetap berlaku: 1 pending per institusi). Saat callback
-- iPaymu "berhasil" → status jadi 'approved' (paket aktif). Kedaluwarsa → 'expired'.
--
-- Kode aplikasi DEFENSIF: bila kolom belum ada (42703) → fitur otomatis dianggap nonaktif,
-- alur manual + WhatsApp tetap jalan.

ALTER TABLE public.subscription_requests
  ADD COLUMN IF NOT EXISTS payment_provider   text,          -- 'ipaymu' | NULL (manual)
  ADD COLUMN IF NOT EXISTS payment_ref        text,          -- iPaymu TransactionId / trx_id
  ADD COLUMN IF NOT EXISTS payment_method     text,          -- 'qris' | 'va'
  ADD COLUMN IF NOT EXISTS payment_channel    text,          -- 'qris' | 'bca' | 'bni' | ...
  ADD COLUMN IF NOT EXISTS payment_no         text,          -- nomor Virtual Account (bila VA)
  ADD COLUMN IF NOT EXISTS payment_qr         text,          -- QR string / URL (bila QRIS)
  ADD COLUMN IF NOT EXISTS payment_expired_at timestamptz,   -- kedaluwarsa invoice
  ADD COLUMN IF NOT EXISTS paid_at            timestamptz;    -- waktu lunas (dari iPaymu)

-- Perluas CHECK status: tambah 'expired' untuk invoice gateway yang kedaluwarsa.
ALTER TABLE public.subscription_requests DROP CONSTRAINT IF EXISTS subscription_requests_status_check;
ALTER TABLE public.subscription_requests
  ADD CONSTRAINT subscription_requests_status_check
  CHECK (status IN ('pending','approved','rejected','canceled','expired'));

-- Lookup cepat saat webhook memetakan callback → request (by iPaymu trx_id).
CREATE INDEX IF NOT EXISTS subscription_requests_payment_ref_idx
  ON public.subscription_requests (payment_ref);

COMMENT ON COLUMN public.subscription_requests.payment_provider IS 'ipaymu = pembayaran otomatis; NULL = manual + WhatsApp.';

-- ============================================================================
-- VERIFIKASI:
--   select column_name from information_schema.columns
--     where table_name='subscription_requests' and column_name='payment_provider';
-- ============================================================================
