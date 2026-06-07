-- migration_platform_settings.sql — Pengaturan platform (key/value).
-- Additive & idempotent. Jalankan di Supabase SQL Editor.

create table if not exists public.platform_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.platform_settings enable row level security;

-- Baca: user login. Tulis: hanya service-role (server action super admin).
drop policy if exists platform_settings_read on public.platform_settings;
create policy platform_settings_read on public.platform_settings
  for select using (auth.uid() is not null);
