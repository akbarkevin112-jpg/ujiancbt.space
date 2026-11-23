-- ============================================================================
-- migration_bobot_manual_kunci_nomor.sql
-- Dua penanda per-soal:
--   bobot_manual  — bobot diatur sendiri oleh guru (edit inline, form, atau
--                   "Bobot:" di file import). "Set Total 100" tidak mengubah
--                   soal ini; sisa poin dibagi ke soal lain.
--   kunci_nomor   — soal tetap di nomor aslinya walau "Acak Soal" aktif.
--
-- Murni penambahan kolom (default false) → perilaku lama tidak berubah.
-- Jalankan sekali di Supabase SQL Editor (project produksi). Aman diulang.
-- ============================================================================

alter table public.questions
  add column if not exists bobot_manual boolean not null default false;

alter table public.questions
  add column if not exists kunci_nomor boolean not null default false;

comment on column public.questions.bobot_manual is 'Bobot diatur manual oleh guru; Set Total 100 tidak mengubahnya.';
comment on column public.questions.kunci_nomor is 'Soal tetap di nomor aslinya saat soal diacak.';

-- VERIFIKASI:
--   select column_name, data_type, column_default from information_schema.columns
--   where table_schema = 'public' and table_name = 'questions'
--     and column_name in ('bobot_manual', 'kunci_nomor');
