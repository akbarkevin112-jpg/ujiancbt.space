-- Phase 6B: Kode Keluar SEB per ujian
-- Model baru:
-- - Satu kode aktif berlaku untuk satu exam_id.
-- - Kode boleh dipakai banyak peserta pada ujian yang sama.
-- - Pemakaian dicatat per student_session di seb_quit_code_usages.
-- - Kolom lama is_used/used_at tetap dibiarkan untuk kompatibilitas data lama.

alter table public.seb_quit_codes
  add column if not exists exam_id uuid references public.exams(id) on delete cascade,
  add column if not exists is_active boolean not null default true,
  add column if not exists expires_at timestamptz,
  add column if not exists revoked_at timestamptz;

create table if not exists public.seb_quit_code_usages (
  id uuid primary key default gen_random_uuid(),
  code_id uuid not null references public.seb_quit_codes(id) on delete cascade,
  exam_id uuid not null references public.exams(id) on delete cascade,
  session_id uuid not null references public.student_sessions(id) on delete cascade,
  used_at timestamptz not null default now()
);

create index if not exists idx_seb_quit_codes_exam_active
  on public.seb_quit_codes (exam_id, is_active, created_at desc)
  where exam_id is not null;

create unique index if not exists idx_seb_quit_codes_active_code_unique
  on public.seb_quit_codes ((upper(code)))
  where is_active = true and exam_id is not null;

create index if not exists idx_seb_quit_code_usages_exam_id
  on public.seb_quit_code_usages (exam_id, used_at desc);

create unique index if not exists seb_quit_code_usages_session_id_key
  on public.seb_quit_code_usages (session_id);
