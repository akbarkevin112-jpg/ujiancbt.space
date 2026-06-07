-- Fase 7 — Kesehatan platform: RPC ukuran database (super admin only).
-- Additive & idempotent. SECURITY DEFINER agar bisa baca pg_database_size,
-- tapi hanya boleh dipanggil service_role (dipakai server action super admin).

create or replace function public.platform_db_size()
returns bigint
language sql
security definer
set search_path = public
as $$
  select pg_database_size(current_database());
$$;

-- Cabut akses publik; hanya service_role (server-side) yang boleh memanggil.
revoke all on function public.platform_db_size() from public;
revoke all on function public.platform_db_size() from anon;
revoke all on function public.platform_db_size() from authenticated;
grant execute on function public.platform_db_size() to service_role;
