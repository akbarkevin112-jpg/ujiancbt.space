-- ============================================================================
-- AUDIT — CEK DRIFT DATABASE (read-only). Jalankan di Supabase → SQL Editor.
-- Tiap blok mengembalikan daftar objek yang DIHARAPKAN kode + kolom "ada".
-- Baris dengan ada=false → migrasi terkait BELUM dijalankan.
-- Aman: hanya SELECT, tak mengubah apa pun.
-- ============================================================================

-- 1) TABEL ------------------------------------------------------------------
select t as objek, (to_regclass('public.'||t) is not null) as ada
from unnest(array[
  'institutions','profiles','exams','questions','options','student_sessions',
  'student_answers','seb_quit_codes','seb_quit_code_usages','security_audit_events',
  'student_roster','testimonials','teacher_invites','notifications',
  'conversations','conversation_participants','messages',
  'rapor_school_profile','rapor_student_profile','rapor_entry',
  'ref_mapel','ref_nonakademik','ref_kokuri','ref_ekskul','ref_predikat',
  'ref_prestasi_jenis','ref_prestasi_tingkat',
  'rapor_penilaian','rapor_absensi','rapor_keputusan',
  'platform_announcements','platform_settings','billing_records'
]) as t
order by ada, objek;

-- 2) KOLOM PENTING ----------------------------------------------------------
select c.tbl || '.' || c.col as kolom,
  exists(
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = c.tbl and column_name = c.col
  ) as ada
from (values
  ('profiles','welcomed_at'), ('profiles','status'), ('profiles','institution_id'),
  ('institutions','max_students_override'), ('institutions','founding'), ('institutions','trial_ends_at'),
  ('exams','peserta_mode'), ('exams','archived_at'), ('exams','kategori'),
  ('student_roster','kelas'), ('billing_records','status')
) as c(tbl, col)
order by ada, kolom;

-- 3) FUNGSI -----------------------------------------------------------------
select p as fungsi, exists(select 1 from pg_proc where proname = p) as ada
from unnest(array[
  'current_institution_id','is_super_admin','is_admin','is_active_teacher',
  'can_access_exam','is_conversation_participant','current_institution',
  'platform_db_size','prevent_profile_privilege_escalation'
]) as p
order by ada, fungsi;

-- 4) TRIGGER KEAMANAN (fix P1) ---------------------------------------------
select 'trg_prevent_profile_priv_esc' as trigger_name,
  exists(select 1 from pg_trigger where tgname = 'trg_prevent_profile_priv_esc') as ada;

-- 5) RLS aktif pada tabel sensitif -----------------------------------------
select c.relname as tabel, c.relrowsecurity as rls_aktif
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'profiles','exams','questions','options','student_sessions','student_answers',
    'institutions','notifications','conversations','conversation_participants','messages',
    'billing_records','platform_settings','platform_announcements','testimonials',
    'rapor_entry','rapor_student_profile','rapor_penilaian'
  )
order by rls_aktif, tabel;

-- 6) Integritas tenant (harus 0 semua) -------------------------------------
select 'profiles tanpa institution_id' as cek, count(*) as jml
from public.profiles where institution_id is null and role <> 'super_admin'
union all
select 'exams tanpa institution_id', count(*) from public.exams where institution_id is null
union all
select 'student_sessions tanpa institution_id', count(*) from public.student_sessions where institution_id is null;
