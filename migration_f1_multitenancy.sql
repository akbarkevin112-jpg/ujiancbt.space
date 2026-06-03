-- ============================================================================
-- F1 — FONDASI MULTI-TENANCY (Portal Ujian CBT → SaaS)
-- ============================================================================
-- TUJUAN:
--   Mengubah database dari 1 sekolah menjadi multi-sekolah (multi-tenant)
--   dengan isolasi data ketat per sekolah lewat Row Level Security (RLS).
--
-- STRATEGI ISOLASI:
--   Tambah `institution_id` pada tabel akar (profiles, exams, student_sessions),
--   lalu scope SATU fungsi `can_access_exam()` ke institusi. Karena
--   questions/options/student_answers/seb_* semuanya bergantung pada fungsi itu,
--   seluruh data turunan otomatis ikut terisolasi. Surface minimal = risiko minimal.
--
-- CARA PAKAI (WAJIB urut):
--   1. Jalankan di project Supabase STAGING/clone dulu — JANGAN produksi.
--   2. Verifikasi: data SRMA 14 utuh, buat institusi dummy ke-2, uji isolasi.
--   3. Setelah aman, jalankan di PRODUKSI saat jam sepi (tidak ada ujian).
--   4. Deploy kode tenant-aware (F1.2) SETELAH migrasi produksi sukses.
--
-- CATATAN:
--   - Idempotent: aman dijalankan ulang (IF NOT EXISTS / drop-create policy).
--   - Student flow pakai Service Role (bypass RLS) — tidak terganggu migrasi ini.
--   - Akses admin/guru kini dibatasi ke institusinya sendiri (bukan god-mode global).
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 0) Tambah role 'super_admin' ke enum (pemilik platform / lintas-tenant).
--    Jika SQL Editor menolak ("ALTER TYPE ... cannot run inside a transaction
--    block / unsafe use of new value"), jalankan BARIS INI SENDIRI dulu,
--    baru jalankan sisanya.
-- ----------------------------------------------------------------------------
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'super_admin';


-- ----------------------------------------------------------------------------
-- 1) Tabel institutions (sekolah / tenant)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.institutions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama        text NOT NULL,
  slug        text UNIQUE,
  logo_url    text,
  status      text NOT NULL DEFAULT 'trial',
  founding    boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT institutions_status_check
    CHECK (status IN ('trial','active','past_due','suspended','canceled','founding_free'))
);

ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;


-- ----------------------------------------------------------------------------
-- 2) Founding institution: SRMA 14 Bandung Barat (gratis selamanya)
-- ----------------------------------------------------------------------------
INSERT INTO public.institutions (nama, slug, status, founding)
VALUES ('SRMA 14 Bandung Barat', 'srma14', 'founding_free', true)
ON CONFLICT (slug) DO NOTHING;


-- ----------------------------------------------------------------------------
-- 3) Kolom institution_id pada tabel akar (nullable dulu, biar aman backfill)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS institution_id uuid REFERENCES public.institutions(id);

ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS institution_id uuid REFERENCES public.institutions(id);

ALTER TABLE public.student_sessions
  ADD COLUMN IF NOT EXISTS institution_id uuid REFERENCES public.institutions(id);


-- ----------------------------------------------------------------------------
-- 4) Backfill SEMUA data lama -> SRMA 14
-- ----------------------------------------------------------------------------
DO $$
DECLARE inst uuid;
BEGIN
  SELECT id INTO inst FROM public.institutions WHERE slug = 'srma14';

  UPDATE public.profiles         SET institution_id = inst WHERE institution_id IS NULL;
  UPDATE public.exams            SET institution_id = inst WHERE institution_id IS NULL;
  UPDATE public.student_sessions SET institution_id = inst WHERE institution_id IS NULL;
END $$;


-- ----------------------------------------------------------------------------
-- 5) Index untuk performa filter per-tenant
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_institution         ON public.profiles(institution_id);
CREATE INDEX IF NOT EXISTS idx_exams_institution            ON public.exams(institution_id);
CREATE INDEX IF NOT EXISTS idx_student_sessions_institution ON public.student_sessions(institution_id);


-- ----------------------------------------------------------------------------
-- 6) Helper functions
-- ----------------------------------------------------------------------------

-- institution_id milik user yang sedang login (admin/guru)
CREATE OR REPLACE FUNCTION public.current_institution_id()
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT institution_id FROM public.profiles WHERE id = auth.uid() LIMIT 1
$$;

-- pemilik platform (lintas-tenant)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'super_admin' AND status = 'active'
  )
$$;


-- ----------------------------------------------------------------------------
-- 7) Scope can_access_exam() ke institusi.
--    Ini titik kunci: questions/options/student_sessions/student_answers/seb_*
--    semuanya memanggil fungsi ini, jadi cukup di sini untuk mengisolasi semua.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_access_exam(target_exam_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.exams e
    WHERE e.id = target_exam_id
      AND (
        public.is_super_admin()
        OR (
          e.institution_id = public.current_institution_id()
          AND (
            public.is_admin()
            OR (public.is_active_teacher() AND e.created_by = auth.uid())
          )
        )
      )
  )
$$;


-- ----------------------------------------------------------------------------
-- 8) Scope policy EXAMS ke institusi (admin = god-mode HANYA di institusinya)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "exams_admin_all_teacher_own" ON public.exams;
CREATE POLICY "exams_admin_all_teacher_own"
  ON public.exams
  FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR (
      institution_id = public.current_institution_id()
      AND (public.is_admin() OR (public.is_active_teacher() AND created_by = auth.uid()))
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR (
      institution_id = public.current_institution_id()
      AND (public.is_admin() OR (public.is_active_teacher() AND created_by = auth.uid()))
    )
  );


-- ----------------------------------------------------------------------------
-- 9) Scope policy PROFILES ke institusi
--    (admin hanya lihat/kelola profil di institusinya; user tetap lihat dirinya)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_select_self_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_self_or_admin"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin()
    OR (public.is_admin() AND institution_id = public.current_institution_id())
  );

DROP POLICY IF EXISTS "profiles_admin_update" ON public.profiles;
CREATE POLICY "profiles_admin_update"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR (public.is_admin() AND institution_id = public.current_institution_id())
  )
  WITH CHECK (
    public.is_super_admin()
    OR (public.is_admin() AND institution_id = public.current_institution_id())
  );

DROP POLICY IF EXISTS "profiles_admin_delete" ON public.profiles;
CREATE POLICY "profiles_admin_delete"
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING (
    public.is_super_admin()
    OR (public.is_admin() AND institution_id = public.current_institution_id())
  );


-- ----------------------------------------------------------------------------
-- 10) RLS tabel institutions: anggota institusi bisa baca institusinya;
--     super_admin bisa lihat semua. Insert/update institusi dilakukan via
--     server (Service Role) saat onboarding/billing — tidak dari client.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "institutions_member_read" ON public.institutions;
CREATE POLICY "institutions_member_read"
  ON public.institutions
  FOR SELECT
  TO authenticated
  USING (id = public.current_institution_id() OR public.is_super_admin());


-- ----------------------------------------------------------------------------
-- 11) DROP policy LEGACY era-MVP yang membocorkan isolasi.
--     Policy lama ini memberi admin akses global (tanpa filter institusi) dan
--     membuat profil bisa dibaca semua user. Di multi-tenant WAJIB dibuang;
--     yang dipakai adalah policy ter-scope (*_admin_all_teacher_own_exam, dst).
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins have full access to exams" ON public.exams;
DROP POLICY IF EXISTS "Teachers can fully manage own exams" ON public.exams;
DROP POLICY IF EXISTS "Teachers can view bank exams" ON public.exams;

DROP POLICY IF EXISTS "Admins have full access to questions" ON public.questions;
DROP POLICY IF EXISTS "Teachers can manage own questions" ON public.questions;
DROP POLICY IF EXISTS "Teachers can view bank questions" ON public.questions;

DROP POLICY IF EXISTS "Admins have full access to options" ON public.options;
DROP POLICY IF EXISTS "Teachers can manage own options" ON public.options;
DROP POLICY IF EXISTS "Teachers can view bank options" ON public.options;

DROP POLICY IF EXISTS "Profiles viewable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Profiles updateable by admins" ON public.profiles;

DROP POLICY IF EXISTS "Admins can view all sessions" ON public.student_sessions;
DROP POLICY IF EXISTS "Teachers can view sessions of own exams" ON public.student_sessions;

DROP POLICY IF EXISTS "Admins can view all answers" ON public.student_answers;
DROP POLICY IF EXISTS "Teachers can view answers of own exams" ON public.student_answers;


-- ----------------------------------------------------------------------------
-- 12) Bank Soal tetap bisa dilihat/dikloning, TAPI hanya dalam institusi yang
--     sama (SELECT-only). Menggantikan policy "view bank" legacy yang global.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "exams_view_bank_in_institution" ON public.exams;
CREATE POLICY "exams_view_bank_in_institution"
  ON public.exams FOR SELECT TO authenticated
  USING (
    tipe_ujian = 'bank'
    AND (public.is_super_admin() OR institution_id = public.current_institution_id())
  );

DROP POLICY IF EXISTS "questions_view_bank_in_institution" ON public.questions;
CREATE POLICY "questions_view_bank_in_institution"
  ON public.questions FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.exams e
    WHERE e.id = questions.exam_id
      AND e.tipe_ujian = 'bank'
      AND (public.is_super_admin() OR e.institution_id = public.current_institution_id())
  ));

DROP POLICY IF EXISTS "options_view_bank_in_institution" ON public.options;
CREATE POLICY "options_view_bank_in_institution"
  ON public.options FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.questions q
    JOIN public.exams e ON e.id = q.exam_id
    WHERE q.id = options.question_id
      AND e.tipe_ujian = 'bank'
      AND (public.is_super_admin() OR e.institution_id = public.current_institution_id())
  ));


-- ============================================================================
-- SELESAI.
-- Tabel turunan (questions, options, student_sessions, student_answers,
-- seb_quit_codes, seb_quit_code_usages) TIDAK perlu diubah policy-nya karena
-- sudah memakai can_access_exam() yang kini sudah ter-scope ke institusi.
--
-- VERIFIKASI CEPAT (jalankan setelah migrasi di staging):
--   select count(*) from public.exams where institution_id is null;          -- harus 0
--   select count(*) from public.profiles where institution_id is null;       -- harus 0
--   select count(*) from public.student_sessions where institution_id is null; -- harus 0
--   select nama, slug, status, founding from public.institutions;            -- ada SRMA 14 founding_free
-- ============================================================================
