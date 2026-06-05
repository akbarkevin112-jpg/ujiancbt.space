-- ============================================================
-- Monitor live — agregasi jumlah jawaban & skor sementara per sesi.
-- Memperbaiki bug "terjawab undercount": kode lama menarik SEMUA baris
-- student_answers untuk semua siswa sekaligus, lalu kena batas baris API
-- (default 1000) sehingga sebagian terpotong → kolom "Jawaban" & live
-- ranking kurang dari aslinya. Agregasi di DB → hasil kecil, tak terpotong.
--
-- Aman: READ-ONLY (hanya SELECT count/sum), SECURITY DEFINER dengan
-- search_path dipatok, dan HANYA service_role yang boleh execute
-- (tidak diekspos ke anon/authenticated). Dipanggil server action monitor
-- SETELAH gerbang akses (decideExamAccess) lolos. Idempoten.
-- ============================================================

create or replace function public.monitor_answer_stats(p_exam_id uuid)
returns table (
  session_id uuid,
  answered_count bigint,
  live_score numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    sa.session_id,
    count(*) filter (
      where sa.option_id is not null
         or coalesce(btrim(sa.jawaban_teks), '') <> ''
         or (sa.jawaban_json is not null and sa.jawaban_json::text not in ('null', '[]', '{}'))
    ) as answered_count,
    coalesce(sum(sa.nilai_diperoleh), 0) as live_score
  from public.student_answers sa
  join public.student_sessions ss on ss.id = sa.session_id
  where ss.exam_id = p_exam_id
  group by sa.session_id;
$$;

revoke all on function public.monitor_answer_stats(uuid) from public, anon, authenticated;
grant execute on function public.monitor_answer_stats(uuid) to service_role;
