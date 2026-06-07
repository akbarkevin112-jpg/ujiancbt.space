-- migration_welcome_chat.sql — Welcome onboarding + Chat real-time.
-- Additive & idempotent. Jalankan di Supabase SQL Editor.

-- ============ 1) Welcome flag ============
alter table public.profiles add column if not exists welcomed_at timestamptz;

-- ============ 2) Tabel chat ============
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid references public.institutions(id) on delete set null,
  jenis text not null default 'dm',          -- dm | broadcast
  judul text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz,
  primary key (conversation_id, profile_id)
);
create index if not exists idx_conv_participant_profile on public.conversation_participants (profile_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_conv_created on public.messages (conversation_id, created_at);

-- ============ 3) Helper SECURITY DEFINER (hindari rekursi RLS) ============
create or replace function public.is_conversation_participant(conv uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_participants
    where conversation_id = conv and profile_id = auth.uid()
  );
$$;

-- ============ 4) RLS (SELECT berbasis peserta; semua tulis via service-role) ============
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;

drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations for select using (
  public.is_super_admin() or public.is_conversation_participant(id)
);

-- Peserta hanya boleh melihat baris-keanggotaannya sendiri (super admin: semua).
-- Tidak mengekspos UUID co-participant (penting utk broadcast lintas-sekolah).
-- Daftar peserta dibaca aplikasi via server action service-role.
drop policy if exists conv_participants_select on public.conversation_participants;
create policy conv_participants_select on public.conversation_participants for select using (
  public.is_super_admin() or profile_id = auth.uid()
);

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select using (
  public.is_super_admin() or public.is_conversation_participant(conversation_id)
);

-- INSERT/UPDATE/DELETE: tanpa policy → hanya service-role (server action).

-- ============ 5) Realtime (idempoten) ============
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
