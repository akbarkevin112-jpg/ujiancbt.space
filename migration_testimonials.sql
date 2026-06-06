-- ============================================================
-- Testimoni platform — dikelola super admin, tampil di landing page.
--   - published=false => draft (tak tampil ke publik).
--   - sort_order kecil = tampil lebih atas.
--   - logo_url = foto/logo sekolah (opsional; kosong => fallback inisial).
-- RLS: publik (anon) HANYA boleh membaca testimoni yang published. Operasi
--       tulis lewat service role (super admin via server action) => fail-closed.
-- Idempoten. Jalankan di Supabase -> SQL Editor.
-- ============================================================

create table if not exists public.testimonials (
  id          uuid primary key default gen_random_uuid(),
  school_name text not null,
  author_name text,
  author_role text,
  quote       text not null,
  logo_url    text,
  rating      smallint check (rating is null or rating between 1 and 5),
  published   boolean not null default false,
  sort_order  integer not null default 0,
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists testimonials_published_order_idx
  on public.testimonials (published, sort_order);

alter table public.testimonials enable row level security;

-- Publik boleh membaca testimoni yang sudah dipublikasikan (untuk landing page).
drop policy if exists "testimonials public read published" on public.testimonials;
create policy "testimonials public read published"
  on public.testimonials for select
  to anon, authenticated
  using (published = true);

-- Tidak ada policy insert/update/delete => hanya service role (super admin via
-- server action) yang bisa menulis. RLS fail-closed, konsisten dgn pola lain.
