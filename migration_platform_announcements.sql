-- migration_platform_announcements.sql — Pengumuman platform (banner).
-- Additive & idempotent. Jalankan di Supabase SQL Editor.

create table if not exists public.platform_announcements (
  id uuid primary key default gen_random_uuid(),
  judul text not null,
  isi text not null,
  level text not null default 'info',   -- info | warning
  target text not null default 'all',   -- all | admin | teacher
  aktif boolean not null default true,
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_platform_announcements_aktif
  on public.platform_announcements (aktif, created_at desc);

alter table public.platform_announcements enable row level security;

-- Baca: semua user login (untuk banner). Tulis/hapus: hanya service-role.
drop policy if exists platform_announcements_read on public.platform_announcements;
create policy platform_announcements_read on public.platform_announcements
  for select using (auth.uid() is not null);
