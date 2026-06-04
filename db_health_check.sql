-- ============================================================
-- DB HEALTH CHECK  (READ-ONLY — aman, tidak mengubah apa pun)
-- Jalankan di Supabase -> SQL Editor.
-- Lihat kolom "status": OK = sudah ada; MISSING = jalankan file di "fix".
--
-- Catatan idempotensi:
--   * phase7_security_hardening.sql  -> AMAN dijalankan ulang kapan saja.
--   * migration_kkm/kategori/arsip/e3_results_release.sql -> AMAN (IF NOT EXISTS).
--   * migration_e2_roster.sql -> jalankan HANYA bila student_roster MISSING
--       (file ini membuat POLICY tanpa guard, error bila dijalankan ulang).
-- ============================================================

with checks(sort_order, item, fix) as (
  values
    -- Fitur (kolom pada tabel exams)
    (1, 'exams.peserta_mode (E2 Roster)',        'migration_e2_roster.sql'),
    (2, 'tabel student_roster (E2 Roster)',      'migration_e2_roster.sql (HANYA jika MISSING)'),
    (3, 'exams.kkm (KKM/remedial)',              'migration_kkm.sql'),
    (4, 'exams.kategori (UH/STS/SAS)',           'migration_kategori_ujian.sql'),
    (5, 'exams.archived_at (Arsip ujian)',       'migration_arsip_ujian.sql'),
    (6, 'exams.results_published (E3 rilis nilai)', 'migration_e3_results_release.sql'),
    -- Keamanan & kapasitas (phase7)
    (7, 'tabel security_rate_limits (rate-limit)',  'phase7_security_hardening.sql'),
    (8, 'tabel security_audit_events (audit log)',  'phase7_security_hardening.sql'),
    (9, 'index student_answers_session_id_idx (kapasitas)', 'phase7_security_hardening.sql'),
    (10,'index student_answers_session_question_key (kapasitas/upsert)', 'phase7_security_hardening.sql'),
    (11,'index questions_exam_order_idx (kapasitas)',       'phase7_security_hardening.sql'),
    (12,'index student_sessions_exam_id_idx (kapasitas)',   'phase7_security_hardening.sql'),
    (13,'RLS aktif: exams',                       'phase7_security_hardening.sql'),
    (14,'RLS aktif: student_answers',             'phase7_security_hardening.sql')
),
present(sort_order, ok) as (
  values
    (1,  (select exists(select 1 from information_schema.columns where table_schema='public' and table_name='exams' and column_name='peserta_mode'))),
    (2,  (select exists(select 1 from information_schema.tables  where table_schema='public' and table_name='student_roster'))),
    (3,  (select exists(select 1 from information_schema.columns where table_schema='public' and table_name='exams' and column_name='kkm'))),
    (4,  (select exists(select 1 from information_schema.columns where table_schema='public' and table_name='exams' and column_name='kategori'))),
    (5,  (select exists(select 1 from information_schema.columns where table_schema='public' and table_name='exams' and column_name='archived_at'))),
    (6,  (select exists(select 1 from information_schema.columns where table_schema='public' and table_name='exams' and column_name='results_published'))),
    (7,  (select exists(select 1 from information_schema.tables  where table_schema='public' and table_name='security_rate_limits'))),
    (8,  (select exists(select 1 from information_schema.tables  where table_schema='public' and table_name='security_audit_events'))),
    (9,  (select exists(select 1 from pg_indexes where schemaname='public' and indexname='student_answers_session_id_idx'))),
    (10, (select exists(select 1 from pg_indexes where schemaname='public' and indexname='student_answers_session_question_key'))),
    (11, (select exists(select 1 from pg_indexes where schemaname='public' and indexname='questions_exam_order_idx'))),
    (12, (select exists(select 1 from pg_indexes where schemaname='public' and indexname='student_sessions_exam_id_idx'))),
    (13, (select coalesce((select relrowsecurity from pg_class where oid='public.exams'::regclass), false))),
    (14, (select coalesce((select relrowsecurity from pg_class where oid='public.student_answers'::regclass), false)))
)
select
  c.item                                   as "Objek",
  case when p.ok then 'OK' else 'MISSING' end as "Status",
  case when p.ok then '-' else c.fix end   as "Jalankan migrasi"
from checks c
join present p using (sort_order)
order by p.ok asc, c.sort_order asc;
