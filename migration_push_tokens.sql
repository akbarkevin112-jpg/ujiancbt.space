-- migration_push_tokens.sql — daftar token FCM perangkat (push notification APK)
-- Additive + idempotent. Aman dijalankan berulang. Tanpa policy publik
-- (fail-closed): hanya server (service role) yang membaca/menulis.

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token text not null,
  platform text not null default 'android',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (token)
);

create index if not exists idx_push_tokens_user on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
-- Tidak ada policy → anon/authenticated diblokir total; hanya service role lewat.
