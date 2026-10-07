-- ============================================================================
-- migration_ulang_ujian.sql
-- Pengulangan ujian: siswa dengan nilai di bawah batas boleh mengulang
-- (maks 1–5 kali, diatur guru per ujian). Nilai TERTINGGI yang disimpan.
--
-- Desain: satu sesi per siswa tetap (constraint lama tidak diubah). Selama
-- mengulang, status sesi tetap final & student_answers/score tetap milik
-- percobaan terbaik; jawaban percobaan baru masuk ke student_retake_answers.
-- Saat dikumpulkan, nilai baru hanya menggantikan bila lebih tinggi.
--
-- Jalankan sekali di Supabase SQL Editor (project produksi). Aman diulang.
-- ============================================================================

-- 1. Pengaturan per ujian.
alter table public.exams
  add column if not exists ulang_aktif boolean not null default false,
  add column if not exists ulang_batas_nilai integer not null default 75,
  add column if not exists ulang_maks integer not null default 1;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'exams_ulang_batas_nilai_check') then
    alter table public.exams
      add constraint exams_ulang_batas_nilai_check check (ulang_batas_nilai between 0 and 100);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'exams_ulang_maks_check') then
    alter table public.exams
      add constraint exams_ulang_maks_check check (ulang_maks between 1 and 5);
  end if;
end $$;

-- 2. Status percobaan per sesi siswa.
--    percobaan_ke : percobaan yang sedang/terakhir dikerjakan (1 = pertama).
--    ulang_status : null = tidak sedang mengulang; 'siap' = baru dimulai;
--                   'berjalan' = halaman ujian percobaan ulang sudah dibuka.
alter table public.student_sessions
  add column if not exists percobaan_ke integer not null default 1,
  add column if not exists ulang_status text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'student_sessions_ulang_status_check') then
    alter table public.student_sessions
      add constraint student_sessions_ulang_status_check
      check (ulang_status is null or ulang_status in ('siap', 'berjalan'));
  end if;
end $$;

-- 3. Jawaban percobaan ulang yang sedang berjalan (bentuk sama dengan
--    student_answers). Hanya diakses server (service role) → RLS aktif tanpa
--    policy = tertutup untuk klien.
create table if not exists public.student_retake_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.student_sessions(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  option_id uuid references public.options(id) on delete cascade,
  waktu_dijawab timestamptz not null default now(),
  jawaban_teks text,
  jawaban_json jsonb,
  nilai_diperoleh double precision,
  constraint student_retake_answers_session_question_key unique (session_id, question_id)
);

create index if not exists idx_student_retake_answers_session_id
  on public.student_retake_answers (session_id);

alter table public.student_retake_answers enable row level security;
