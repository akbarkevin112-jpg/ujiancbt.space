-- ============================================================
-- Link undangan guru PERMANEN (reusable) — berlaku terus sampai admin cabut.
--   - expires_at jadi NULLABLE (link permanen tak punya kadaluarsa).
--   - reusable: bila true, link bisa dipakai banyak guru & tak ditandai "terpakai".
--   - redeemed_count: berapa guru sudah pakai (untuk info).
-- Idempoten. Jalankan di Supabase -> SQL Editor.
-- ============================================================

alter table public.teacher_invites
  alter column expires_at drop not null;

alter table public.teacher_invites
  add column if not exists reusable boolean not null default false,
  add column if not exists redeemed_count integer not null default 0;
