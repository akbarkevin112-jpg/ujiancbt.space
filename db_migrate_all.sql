-- ============================================================
-- db_migrate_all.sql  (GABUNGAN, IDEMPOTEN — aman dijalankan ulang)
-- Jalankan SEKALI di Supabase -> SQL Editor untuk mengaktifkan SEMUA
-- fitur + keamanan + index kapasitas. Setelahnya jalankan db_health_check.sql
-- untuk memastikan semua OK.
-- ============================================================

-- ====================== phase7_security_hardening.sql ======================
-- Phase 7: Database dan Security Hardening
-- Jalankan setelah migration Phase 6B bila belum diterapkan.
-- Fokus:
-- 1. Index penting untuk query ujian, monitoring, hasil, dan SEB.
-- 2. Tabel rate-limit server-side untuk login token siswa dan verifikasi kode SEB.
-- 3. RLS baseline: admin boleh akses semua; teacher hanya data ujian miliknya.
--    Flow siswa tetap memakai service role dari server action/route handler.

create extension if not exists pgcrypto;

-- ============================================================
-- Index performa utama
-- ============================================================

create unique index if not exists exams_token_key
  on public.exams (token);

create index if not exists exams_created_by_idx
  on public.exams (created_by, waktu_mulai desc);

create index if not exists exams_schedule_idx
  on public.exams (waktu_mulai, waktu_selesai);

create index if not exists questions_exam_order_idx
  on public.questions (exam_id, order_num);

create index if not exists options_question_id_idx
  on public.options (question_id);

create index if not exists student_sessions_exam_id_idx
  on public.student_sessions (exam_id);

create index if not exists student_sessions_exam_name_class_idx
  on public.student_sessions (exam_id, nama, kelas);

create index if not exists student_sessions_exam_status_idx
  on public.student_sessions (exam_id, status);

create index if not exists student_answers_session_id_idx
  on public.student_answers (session_id);

create unique index if not exists student_answers_session_question_key
  on public.student_answers (session_id, question_id);

create index if not exists student_answers_question_id_idx
  on public.student_answers (question_id);

create index if not exists seb_quit_codes_code_idx
  on public.seb_quit_codes ((upper(code)));

create index if not exists seb_quit_codes_exam_active_idx
  on public.seb_quit_codes (exam_id, is_active, created_at desc)
  where exam_id is not null;

create index if not exists seb_quit_code_usages_code_id_idx
  on public.seb_quit_code_usages (code_id);

create index if not exists seb_quit_code_usages_exam_id_idx
  on public.seb_quit_code_usages (exam_id, used_at desc);

create unique index if not exists seb_quit_code_usages_session_id_key
  on public.seb_quit_code_usages (session_id);

-- ============================================================
-- Tabel throttle server-side
-- ============================================================

create table if not exists public.security_rate_limits (
  id uuid primary key default gen_random_uuid(),
  scope text not null,
  rate_key text not null,
  attempt_count integer not null default 1,
  window_start timestamptz not null default now(),
  blocked_until timestamptz,
  last_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint security_rate_limits_attempt_count_check check (attempt_count > 0),
  constraint security_rate_limits_scope_key_unique unique (scope, rate_key)
);

create index if not exists security_rate_limits_blocked_until_idx
  on public.security_rate_limits (blocked_until)
  where blocked_until is not null;

create index if not exists security_rate_limits_last_attempt_idx
  on public.security_rate_limits (last_attempt_at);

alter table public.security_rate_limits enable row level security;

drop policy if exists "security_rate_limits_no_client_access" on public.security_rate_limits;
create policy "security_rate_limits_no_client_access"
  on public.security_rate_limits
  for all
  to authenticated, anon
  using (false)
  with check (false);

-- Opsional maintenance berkala:
-- delete from public.security_rate_limits
-- where last_attempt_at < now() - interval '7 days'
--   and (blocked_until is null or blocked_until < now());

-- ============================================================
-- Audit log ringan
-- ============================================================

create table if not exists public.security_audit_events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  exam_id uuid references public.exams(id) on delete set null,
  session_id uuid references public.student_sessions(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists security_audit_events_type_time_idx
  on public.security_audit_events (event_type, created_at desc);

create index if not exists security_audit_events_exam_time_idx
  on public.security_audit_events (exam_id, created_at desc)
  where exam_id is not null;

create index if not exists security_audit_events_session_time_idx
  on public.security_audit_events (session_id, created_at desc)
  where session_id is not null;

alter table public.security_audit_events enable row level security;

-- ============================================================
-- Helper RLS
-- ============================================================

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role::text
  from public.profiles
  where id = auth.uid()
  limit 1
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() = 'admin', false)
$$;

create or replace function public.can_access_exam(target_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.exams e
    where e.id = target_exam_id
      and (
        public.is_admin()
        or e.created_by = auth.uid()
      )
  )
$$;

drop policy if exists "security_audit_events_admin_read" on public.security_audit_events;
create policy "security_audit_events_admin_read"
  on public.security_audit_events
  for select
  to authenticated
  using (public.is_admin());

drop policy if exists "security_audit_events_no_client_write" on public.security_audit_events;
create policy "security_audit_events_no_client_write"
  on public.security_audit_events
  for insert
  to authenticated, anon
  with check (false);

-- ============================================================
-- RLS baseline admin/guru
-- ============================================================

alter table public.exams enable row level security;
alter table public.questions enable row level security;
alter table public.options enable row level security;
alter table public.student_sessions enable row level security;
alter table public.student_answers enable row level security;
alter table public.seb_quit_codes enable row level security;
alter table public.seb_quit_code_usages enable row level security;

drop policy if exists "exams_admin_all_teacher_own" on public.exams;
create policy "exams_admin_all_teacher_own"
  on public.exams
  for all
  to authenticated
  using (public.is_admin() or created_by = auth.uid())
  with check (public.is_admin() or created_by = auth.uid());

drop policy if exists "questions_admin_all_teacher_own_exam" on public.questions;
create policy "questions_admin_all_teacher_own_exam"
  on public.questions
  for all
  to authenticated
  using (public.can_access_exam(exam_id))
  with check (public.can_access_exam(exam_id));

drop policy if exists "options_admin_all_teacher_own_exam" on public.options;
create policy "options_admin_all_teacher_own_exam"
  on public.options
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.questions q
      where q.id = question_id
        and public.can_access_exam(q.exam_id)
    )
  )
  with check (
    exists (
      select 1
      from public.questions q
      where q.id = question_id
        and public.can_access_exam(q.exam_id)
    )
  );

drop policy if exists "student_sessions_admin_all_teacher_own_exam" on public.student_sessions;
create policy "student_sessions_admin_all_teacher_own_exam"
  on public.student_sessions
  for all
  to authenticated
  using (public.can_access_exam(exam_id))
  with check (public.can_access_exam(exam_id));

drop policy if exists "student_answers_admin_all_teacher_own_exam" on public.student_answers;
create policy "student_answers_admin_all_teacher_own_exam"
  on public.student_answers
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.student_sessions s
      where s.id = session_id
        and public.can_access_exam(s.exam_id)
    )
  )
  with check (
    exists (
      select 1
      from public.student_sessions s
      where s.id = session_id
        and public.can_access_exam(s.exam_id)
    )
  );

drop policy if exists "seb_quit_codes_admin_all_teacher_own_exam" on public.seb_quit_codes;
create policy "seb_quit_codes_admin_all_teacher_own_exam"
  on public.seb_quit_codes
  for all
  to authenticated
  using (exam_id is not null and public.can_access_exam(exam_id))
  with check (exam_id is not null and public.can_access_exam(exam_id));

drop policy if exists "seb_quit_code_usages_admin_all_teacher_own_exam" on public.seb_quit_code_usages;
create policy "seb_quit_code_usages_admin_all_teacher_own_exam"
  on public.seb_quit_code_usages
  for select
  to authenticated
  using (public.can_access_exam(exam_id));


-- ====================== migration_e2_roster.sql ======================
-- Migrasi E2 — Roster peserta (identitas siswa rapi)
-- Jalankan di SQL Editor Supabase (PRODUKSI agar aktif di situs live).
--
-- 1) Tabel student_roster: daftar nama siswa per kelas per sekolah (reusable).
-- 2) Kolom exams.peserta_mode: 'bebas' (default, seperti sekarang) atau 'roster'
--    (peserta harus cocok dengan nama di roster kelasnya).
--
-- Kode aplikasi ditulis defensif: bila migrasi ini belum dijalankan, semua
-- ujian berperilaku 'bebas' (login siswa & buat/edit ujian tetap normal).

-- ----------------------------------------------------------------------------
-- 1) student_roster
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_roster (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id  uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  kelas           text NOT NULL,
  nama            text NOT NULL,
  created_by      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

-- Cegah duplikat nama dalam satu kelas per sekolah (case-insensitive).
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_roster_unique
  ON public.student_roster (institution_id, lower(kelas), lower(nama));

-- Lookup cepat saat login siswa (per sekolah + kelas).
CREATE INDEX IF NOT EXISTS idx_student_roster_lookup
  ON public.student_roster (institution_id, kelas);

ALTER TABLE public.student_roster ENABLE ROW LEVEL SECURITY;

-- Admin & guru anggota institusi mengelola roster institusinya.
-- (Lookup saat login siswa dilakukan server-side via Service Role / bypass RLS.)
DROP POLICY IF EXISTS "roster_member_manage" ON public.student_roster;
CREATE POLICY "roster_member_manage"
  ON public.student_roster FOR ALL TO authenticated
  USING (public.is_super_admin() OR institution_id = public.current_institution_id())
  WITH CHECK (public.is_super_admin() OR institution_id = public.current_institution_id());

-- ----------------------------------------------------------------------------
-- 2) exams.peserta_mode
-- ----------------------------------------------------------------------------
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS peserta_mode text NOT NULL DEFAULT 'bebas';

COMMENT ON COLUMN public.exams.peserta_mode IS 'bebas = nama/kelas diketik bebas (default); roster = nama harus cocok dengan student_roster kelas tsb (nama disimpan kanonik agar rekap bersih).';

-- ============================================================================
-- VERIFIKASI:
--   select count(*) from public.student_roster;
--   select peserta_mode, count(*) from public.exams group by peserta_mode;
-- ============================================================================


-- ====================== migration_e3_results_release.sql ======================
-- Migrasi E3 — Rilis nilai ke siswa (terkontrol guru)
-- Jalankan query ini di SQL Editor Supabase Anda.
--
-- Menambah dua kolom pada tabel exams:
--   results_published     : true bila guru sudah merilis nilai ke siswa.
--   results_published_at  : kapan terakhir nilai dirilis (untuk info).
--
-- Default false → semua ujian lama otomatis "belum dirilis" (aman, tidak
-- mengubah perilaku sampai guru menekan tombol Rilis). Kode aplikasi ditulis
-- defensif: bila kolom ini belum ada, sistem menganggap "belum dirilis".

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS results_published boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS results_published_at timestamptz;

COMMENT ON COLUMN public.exams.results_published IS 'Bila true, siswa dapat melihat skor mereka di halaman selesai ujian. Dikontrol guru/admin lewat tombol Rilis Nilai.';
COMMENT ON COLUMN public.exams.results_published_at IS 'Waktu terakhir nilai dirilis ke siswa (informasi).';


-- ====================== migration_kkm.sql ======================
-- KKM (Kriteria Ketuntasan Minimal) per ujian — untuk penanda Tuntas/Remedial.
-- Jalankan di SQL Editor Supabase (PRODUKSI).
--
-- Default 75. Kode aplikasi defensif: bila kolom belum ada, KKM dianggap 75
-- (export & form ujian tetap jalan sebelum migrasi dijalankan).

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS kkm smallint NOT NULL DEFAULT 75;

COMMENT ON COLUMN public.exams.kkm IS 'Kriteria Ketuntasan Minimal (0-100). Skor di bawah nilai ini ditandai Remedial.';


-- ====================== migration_kategori_ujian.sql ======================
-- Kategori/jenis penilaian per ujian: Ulangan Harian / STS / SAS.
-- Jalankan di SQL Editor Supabase (PRODUKSI).
--
-- Default 'ulangan_harian'. Kode aplikasi defensif: bila kolom belum ada,
-- kategori dianggap 'ulangan_harian' (form & daftar ujian tetap jalan sebelum
-- migrasi dijalankan).

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS kategori text NOT NULL DEFAULT 'ulangan_harian';

-- Batasi nilai yang sah (UH / STS / SAS / Remedial).
ALTER TABLE public.exams
  DROP CONSTRAINT IF EXISTS exams_kategori_check;
ALTER TABLE public.exams
  ADD CONSTRAINT exams_kategori_check
  CHECK (kategori IN ('ulangan_harian', 'sts', 'sas', 'remedial'));

COMMENT ON COLUMN public.exams.kategori IS 'Jenis penilaian: ulangan_harian | sts | sas | remedial. Default ulangan_harian.';


-- ====================== migration_arsip_ujian.sql ======================
-- Arsip ujian: sembunyikan ujian lama dari daftar tanpa menghapusnya.
-- Jalankan di SQL Editor Supabase (PRODUKSI).
--
-- archived_at NULL  = ujian aktif (tampil di daftar).
-- archived_at terisi = ujian diarsipkan (hanya tampil di tampilan "Arsip").
--
-- Kode aplikasi defensif: bila kolom belum ada, semua ujian dianggap aktif
-- (daftar & form tetap jalan sebelum migrasi dijalankan).

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

COMMENT ON COLUMN public.exams.archived_at IS 'Waktu ujian diarsipkan. NULL = aktif, terisi = diarsipkan.';


-- ====================== migration_nonaktif_ujian.sql ======================
-- Tombol "Nonaktifkan Ujian": kolom 'aktif'.
--   aktif = true  → ujian normal (default).
--   aktif = false → dinonaktifkan pengajar: siswa tidak bisa masuk/melanjutkan.
-- Kode aplikasi defensif: bila kolom belum ada, semua ujian dianggap aktif.

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS aktif boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.exams.aktif IS 'true = ujian aktif (default). false = dinonaktifkan pengajar: siswa tidak bisa masuk/melanjutkan.';


-- ====================== migration_exclude_question.sql ======================
-- "Hapus soal dari penilaian": kolom 'excluded_from_scoring'.
--   true  → soal dikeluarkan dari perhitungan skor (skor re-normalisasi atas
--           soal tersisa). Soal TETAP utuh di Kelola Soal; bisa dipulihkan.
-- Kode aplikasi defensif: bila kolom belum ada, semua soal dianggap ikut dinilai.

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS excluded_from_scoring boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS excluded_at timestamptz;

COMMENT ON COLUMN public.questions.excluded_from_scoring IS 'true = soal dikeluarkan dari penilaian (skor re-normalisasi atas soal tersisa). Soal tetap ada di Kelola Soal.';
COMMENT ON COLUMN public.questions.excluded_at IS 'Waktu soal terakhir dikeluarkan dari penilaian (informasi).';


-- ====================== migration_solo_teacher.sql ======================
-- Akun "Guru Mandiri": jenis institusi `individual` (selain 'school' default).
-- CATATAN: nilai enum role baru `teacher_solo` TIDAK dimasukkan ke file gabungan ini
-- (ALTER TYPE ... ADD VALUE tidak boleh di dalam transaksi). Jalankan
-- `migration_solo_teacher.sql` secara terpisah untuk menambah enum 'teacher_solo'.
-- Kode aplikasi defensif: bila kolom belum ada, semua institusi dianggap 'school'.

ALTER TABLE public.institutions
  ADD COLUMN IF NOT EXISTS institution_type text NOT NULL DEFAULT 'school';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'institutions_institution_type_check'
  ) THEN
    ALTER TABLE public.institutions
      ADD CONSTRAINT institutions_institution_type_check
      CHECK (institution_type IN ('school', 'individual'));
  END IF;
END $$;

COMMENT ON COLUMN public.institutions.institution_type IS 'Jenis tenant: school (sekolah, default) atau individual (guru mandiri / teacher_solo).';


