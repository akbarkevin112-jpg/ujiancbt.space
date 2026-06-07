-- Fase 8 — Catatan billing/langganan manual (jembatan sebelum gateway).
-- Additive & idempotent. RLS enabled tanpa policy publik → hanya service_role
-- (server action super admin) yang boleh baca/tulis.

create table if not exists public.billing_records (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions(id) on delete cascade,
  jumlah numeric(12,2) not null default 0,
  plan text,
  periode_mulai date,
  periode_selesai date,
  metode text,
  catatan text,
  status text not null default 'paid' check (status in ('paid','pending')),
  created_by uuid,
  created_at timestamptz not null default now()
);

create index if not exists billing_records_institution_idx on public.billing_records (institution_id, created_at desc);
create index if not exists billing_records_created_idx on public.billing_records (created_at desc);
create index if not exists billing_records_status_idx on public.billing_records (status, created_at desc);

alter table public.billing_records enable row level security;
-- Sengaja tanpa policy: anon/authenticated tidak punya akses; service_role bypass RLS.
