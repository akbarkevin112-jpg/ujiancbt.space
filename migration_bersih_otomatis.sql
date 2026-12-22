-- ============================================================================
-- Pembersihan otomatis: gambar soal yatim di Storage
-- ----------------------------------------------------------------------------
-- Masalah: gambar soal/opsi disimpan di bucket `question-images`, tapi file-nya
-- tidak ikut terhapus saat soal/opsi/ujian dihapus atau gambarnya diganti.
-- File yatim menumpuk dan memakan kuota Storage.
--
-- Cara kerja:
-- 1. Trigger di tabel questions & options mencatat nama file gambar yang
--    dihapus/diganti ke antrean `storage_cleanup_queue` (tanpa menghapus apa pun).
-- 2. Cron harian aplikasi (/api/cron/bersih) memanggil
--    claim_orphan_question_images(): mengambil antrean yang sudah > 1 jam,
--    membuang yang MASIH dipakai di mana pun (soal, opsi, ujian, sekolah, profil,
--    pengaturan platform, testimoni, pengumuman, pesan), lalu mengembalikan
--    sisanya untuk dihapus lewat Storage API.
-- 3. Satu kali di bawah: file lama buatan aplikasi yang sudah ada di bucket ikut
--    dimasukkan antrean, supaya yatim dari masa lalu juga terbersihkan. Foto
--    profil (avatars/...) dan file yang diunggah manual tidak disentuh.
--
-- Jalankan sekali di Supabase SQL Editor (project produksi). Aman diulang.
-- Sebelum dijalankan, aplikasi tetap berjalan seperti biasa (cron melewati
-- langkah gambar bila fungsi ini belum ada).
-- ============================================================================

create table if not exists public.storage_cleanup_queue (
  name text primary key,
  queued_at timestamptz not null default now()
);

alter table public.storage_cleanup_queue enable row level security;
revoke all on public.storage_cleanup_queue from anon, authenticated;

-- Nama objek di bucket question-images yang disebut dalam sebuah teks.
create or replace function public.question_image_names(p_text text)
returns setof text
language sql
immutable
set search_path = ''
as $$
  select distinct (regexp_matches(coalesce(p_text, ''), 'question-images/([A-Za-z0-9._~%/-]+)', 'g'))[1];
$$;

-- Trigger: soal dihapus → catat semua gambarnya.
create or replace function public.queue_images_questions_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.storage_cleanup_queue (name)
  select distinct n from old_rows r, lateral public.question_image_names(r::text) as n
  on conflict (name) do nothing;
  return null;
end;
$$;

-- Trigger: soal diubah → catat gambar yang hilang dari isinya.
create or replace function public.queue_images_questions_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.storage_cleanup_queue (name)
  select gone.n
  from (
    select n from old_rows r, lateral public.question_image_names(r::text) as n
    except
    select n from new_rows r, lateral public.question_image_names(r::text) as n
  ) as gone
  on conflict (name) do nothing;
  return null;
end;
$$;

drop trigger if exists questions_queue_images_deleted on public.questions;
create trigger questions_queue_images_deleted
  after delete on public.questions
  referencing old table as old_rows
  for each statement execute function public.queue_images_questions_deleted();

drop trigger if exists questions_queue_images_updated on public.questions;
create trigger questions_queue_images_updated
  after update on public.questions
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.queue_images_questions_updated();

drop trigger if exists options_queue_images_deleted on public.options;
create trigger options_queue_images_deleted
  after delete on public.options
  referencing old table as old_rows
  for each statement execute function public.queue_images_questions_deleted();

drop trigger if exists options_queue_images_updated on public.options;
create trigger options_queue_images_updated
  after update on public.options
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.queue_images_questions_updated();

revoke all on function public.queue_images_questions_deleted() from public, anon, authenticated;
revoke all on function public.queue_images_questions_updated() from public, anon, authenticated;

-- Ambil antrean siap hapus: > 1 jam di antrean DAN tidak dipakai di mana pun.
-- Antrean yang diambil dikeluarkan; yang masih dipakai juga dikeluarkan tanpa
-- dihapus. Hanya untuk service role (cron aplikasi).
create or replace function public.claim_orphan_question_images(p_limit integer default 300)
returns setof text
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with cand as (
    select q.name
    from public.storage_cleanup_queue q
    where q.queued_at < now() - interval '1 hour'
    order by q.queued_at
    limit greatest(1, least(coalesce(p_limit, 300), 1000))
    for update skip locked
  ),
  refs as (
    select n from public.questions t, lateral public.question_image_names(t::text) n
      where t::text like '%question-images/%'
    union select n from public.options t, lateral public.question_image_names(t::text) n
      where t::text like '%question-images/%'
    union select n from public.exams t, lateral public.question_image_names(t::text) n
      where t::text like '%question-images/%'
    union select n from public.institutions t, lateral public.question_image_names(t::text) n
      where t::text like '%question-images/%'
    union select n from public.profiles t, lateral public.question_image_names(t::text) n
      where t::text like '%question-images/%'
    union select n from public.platform_settings t, lateral public.question_image_names(t::text) n
      where t::text like '%question-images/%'
    union select n from public.testimonials t, lateral public.question_image_names(t::text) n
      where t::text like '%question-images/%'
    union select n from public.platform_announcements t, lateral public.question_image_names(t::text) n
      where t::text like '%question-images/%'
    union select n from public.messages t, lateral public.question_image_names(t::text) n
      where t::text like '%question-images/%'
  ),
  taken as (
    delete from public.storage_cleanup_queue d
    using cand c
    where d.name = c.name
    returning d.name
  )
  select tk.name from taken tk
  where tk.name not like 'avatars/%'
    and not exists (select 1 from refs r where r.n = tk.name);
end;
$$;

revoke all on function public.claim_orphan_question_images(integer) from public, anon, authenticated;
grant execute on function public.claim_orphan_question_images(integer) to service_role;

-- Satu kali: file lama buatan aplikasi (nama "1712345678901-abc123.png" atau
-- "import-1712345678901-abc123.png") masuk antrean. Tetap dicek ulang
-- pemakaiannya sebelum dihapus.
insert into public.storage_cleanup_queue (name)
select o.name
from storage.objects o
where o.bucket_id = 'question-images'
  and o.created_at < now() - interval '1 day'
  and o.name ~* '^(import-)?[0-9]{13}-[a-z0-9]+\.[a-z0-9]+$'
on conflict (name) do nothing;
