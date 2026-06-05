-- ============================================================
-- Kunci sesi PERSISTEN (anti "restart buat kabur").
-- Status terkunci disimpan di DB, bukan cuma di memori browser. Restart/
-- reload/crash → siswa kembali ke layar terkunci & tetap wajib PIN pengawas.
-- Idempoten (add column if not exists).
-- ============================================================

alter table public.student_sessions
  add column if not exists locked boolean not null default false,
  add column if not exists lock_reason text,
  add column if not exists locked_at timestamptz;
