-- =====================================================================
-- migration_penanda_koreksi_essay.sql
-- Penanda "Perlu koreksi" di Daftar Ujian + kartu dashboard yang langsung
-- menunjuk ujiannya.
--
-- pending_grading_counts(exam_ids) mengembalikan, per ujian, jumlah siswa
-- yang sudah selesai (submitted / time_expired / exit_verified) tetapi
-- nilainya masih kosong karena jawaban essay belum dikoreksi guru.
--
-- Hanya bisa dipanggil server (service_role): server sudah menyaring id ujian
-- milik sekolah/guru yang sedang masuk sebelum memanggil fungsi ini.
-- Memakai index (exam_id, status) yang sudah ada — tidak ada index baru.
--
-- Aman dijalankan ulang. Sebelum dijalankan, aplikasi tetap berfungsi
-- (menghitung dengan cara lama, dibatasi 1.000 baris).
-- =====================================================================

create or replace function public.pending_grading_counts(p_exam_ids uuid[])
returns table (exam_id uuid, pending integer)
language sql
stable
set search_path = ''
as $$
  select s.exam_id, count(*)::integer as pending
  from public.student_sessions s
  where s.exam_id = any (p_exam_ids)
    and s.status in ('submitted', 'time_expired', 'exit_verified')
    and s.score is null
  group by s.exam_id;
$$;

revoke all on function public.pending_grading_counts(uuid[]) from public, anon, authenticated;
grant execute on function public.pending_grading_counts(uuid[]) to service_role;

notify pgrst, 'reload schema';
