-- ============================================================
-- Notifikasi in-app per user (saat ini: guru terdaftar).
-- Dipakai untuk: aksi admin atas akun guru (approve/suspend/dsb),
-- pemberian akses ujian (rekap/edit), & peringatan ujian akan dimulai.
-- IDEMPOTEN — aman dijalankan ulang. Jalankan di Supabase -> SQL Editor.
-- ============================================================

create extension if not exists pgcrypto;

-- 1) Tabel notifikasi -----------------------------------------------------
create table if not exists public.notifications (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id)     on delete cascade,
  institution_id  uuid          references public.institutions(id) on delete set null,
  type            text not null default 'system',
  title           text not null,
  body            text,
  href            text,
  -- Kunci anti-duplikat untuk notif yang di-generate sistem (mis. peringatan
  -- ujian). NULL untuk notif satu kali (aksi admin) yang tak perlu dedupe.
  dedupe_key      text,
  read_at         timestamptz,
  created_at      timestamptz not null default now()
);

-- Daftar notif terbaru per user (urut waktu).
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

-- Idempotensi notif sistem: satu (user, dedupe_key) hanya boleh sekali.
-- NON-parsial dengan sengaja: di Postgres NULL bersifat DISTINCT, sehingga notif
-- aksi-admin (dedupe_key NULL) tetap boleh banyak, sementara notif sistem
-- (dedupe_key terisi) ter-dedupe. Index penuh ini juga membuat ON CONFLICT
-- (user_id, dedupe_key) bisa di-infer oleh PostgREST saat upsert.
create unique index if not exists notifications_user_dedupe_idx
  on public.notifications (user_id, dedupe_key);

alter table public.notifications enable row level security;

-- 2) RLS ------------------------------------------------------------------
-- Baca: hanya notif milik sendiri.
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select to authenticated
  using (user_id = auth.uid());

-- Update: hanya notif milik sendiri (dipakai untuk menandai sudah dibaca).
drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Insert/Delete: TIDAK ada policy -> klien default ditolak. Hanya service-role
-- (server action) yang boleh menulis notif. Mencegah user memalsukan notif.

-- ============================================================
-- VERIFIKASI:
--   select count(*) from public.notifications;
-- ============================================================
