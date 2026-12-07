-- ============================================================================
-- migration_batas_sesi_admin.sql
-- Batas 5 perangkat untuk ADMIN SEKOLAH + daftar "Perangkat yang sedang masuk"
-- di halaman Akun Saya (semua peran dasbor).
--
-- Cara kerja:
-- - Setiap login berhasil, server memanggil register_login_session() dengan
--   sesi baru itu: perangkat (user agent + IP asli dari header) dicatat di
--   public.login_devices, lalu khusus role 'admin' sesi lama yang paling lama
--   tidak dipakai dihapus sampai tersisa 5 (sesi yang baru masuk selalu tetap).
-- - Proxy memanggil dashboard_session_gate() SEBAGAI PENGGANTI query
--   profiles(role, status) yang sudah ada di setiap halaman dasbor → tidak ada
--   query tambahan. Bila sesi JWT sudah dihapus, perangkat itu langsung
--   diarahkan ke halaman login.
-- - list_my_sessions() / revoke_my_session() / revoke_my_other_sessions():
--   daftar & tombol "Keluarkan" di halaman Akun Saya, hanya sesi milik sendiri.
--
-- Keamanan: semua fungsi SECURITY DEFINER dengan search_path kosong, hanya
-- memakai auth.uid() dan session_id dari JWT pemanggil → tidak bisa menyentuh
-- sesi pengguna lain. Hanya SELECT/DELETE pada auth.sessions (tanpa mengubah
-- struktur skema auth). Tabel login_devices tanpa policy (RLS aktif) → tidak
-- terbaca langsung dari API, hanya lewat fungsi-fungsi ini.
--
-- Jalankan sekali di Supabase SQL Editor (project produksi). Aman diulang.
-- Sebelum dijalankan, aplikasi tetap berjalan seperti biasa (tanpa batas).
-- ============================================================================

create table if not exists public.login_devices (
  session_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  user_agent text,
  ip text,
  created_at timestamptz not null default now()
);

create index if not exists login_devices_user_id_idx on public.login_devices (user_id);

alter table public.login_devices enable row level security;
revoke all on table public.login_devices from anon, authenticated;

comment on table public.login_devices is
  'Perangkat per sesi login (user agent & IP asli browser). Diisi register_login_session().';

-- ----------------------------------------------------------------------------
-- 1) Dipanggil sesudah login berhasil (sebagai sesi baru itu).
--    Mengembalikan jumlah sesi lama yang dikeluarkan (-1 = gagal memangkas).
-- ----------------------------------------------------------------------------
create or replace function public.register_login_session(
  p_user_agent text default null,
  p_ip text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_admin_sessions constant integer := 5;
  v_uid uuid := auth.uid();
  v_sid uuid;
  v_role text;
  v_removed integer := 0;
begin
  if v_uid is null then
    return 0;
  end if;

  begin
    v_sid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  exception when others then
    v_sid := null;
  end;

  if v_sid is not null then
    insert into public.login_devices (session_id, user_id, user_agent, ip)
    values (v_sid, v_uid, left(p_user_agent, 500), left(p_ip, 64))
    on conflict (session_id) do update
      set user_agent = excluded.user_agent,
          ip = excluded.ip
      where public.login_devices.user_id = v_uid;
  end if;

  select p.role::text into v_role from public.profiles p where p.id = v_uid;

  if v_role = 'admin' then
    begin
      delete from auth.sessions s
      where s.user_id = v_uid
        and s.id in (
          select r.id
          from (
            select x.id,
                   row_number() over (
                     order by coalesce(x.id = v_sid, false) desc,
                              greatest(x.refreshed_at at time zone 'utc', x.updated_at, x.created_at) desc nulls last,
                              x.created_at desc nulls last
                   ) as rn
            from auth.sessions x
            where x.user_id = v_uid
          ) r
          where r.rn > c_max_admin_sessions
        );
      get diagnostics v_removed = row_count;
    exception when others then
      raise warning 'register_login_session: gagal memangkas sesi: %', sqlerrm;
      v_removed := -1;
    end;
  end if;

  -- Bersihkan catatan perangkat yang sesinya sudah tidak ada.
  delete from public.login_devices d
  where d.user_id = v_uid
    and not exists (select 1 from auth.sessions s where s.id = d.session_id);

  return v_removed;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2) Gerbang proxy: role + status profil + apakah sesi JWT ini masih ada.
--    Menggantikan select role, status from profiles (biaya sama).
-- ----------------------------------------------------------------------------
create or replace function public.dashboard_session_gate()
returns table (role text, status text, session_alive boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.role::text,
    p.status::text,
    case
      when coalesce(auth.jwt() ->> 'session_id', '') = '' then true
      else exists (
        select 1
        from auth.sessions s
        where s.id = (auth.jwt() ->> 'session_id')::uuid
          and s.user_id = p.id
      )
    end
  from public.profiles p
  where p.id = auth.uid();
$$;

-- ----------------------------------------------------------------------------
-- 3) Daftar perangkat yang sedang masuk (milik sendiri).
-- ----------------------------------------------------------------------------
create or replace function public.list_my_sessions()
returns table (
  id uuid,
  created_at timestamptz,
  last_active_at timestamptz,
  user_agent text,
  ip text,
  is_current boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id,
    s.created_at,
    greatest(s.refreshed_at at time zone 'utc', s.updated_at, s.created_at) as last_active_at,
    coalesce(d.user_agent, s.user_agent) as user_agent,
    d.ip,
    s.id::text = coalesce(auth.jwt() ->> 'session_id', '') as is_current
  from auth.sessions s
  left join public.login_devices d on d.session_id = s.id
  where s.user_id = auth.uid()
  order by last_active_at desc nulls last
  limit 50;
$$;

-- ----------------------------------------------------------------------------
-- 4) Keluarkan satu perangkat (bukan perangkat yang sedang dipakai).
-- ----------------------------------------------------------------------------
create or replace function public.revoke_my_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_current text := coalesce(auth.jwt() ->> 'session_id', '');
  v_count integer := 0;
begin
  if v_uid is null or p_session_id is null or p_session_id::text = v_current then
    return false;
  end if;
  delete from auth.sessions s where s.id = p_session_id and s.user_id = v_uid;
  get diagnostics v_count = row_count;
  delete from public.login_devices d where d.session_id = p_session_id and d.user_id = v_uid;
  return v_count > 0;
end;
$$;

-- ----------------------------------------------------------------------------
-- 5) Keluarkan semua perangkat lain (perangkat ini tetap masuk).
-- ----------------------------------------------------------------------------
create or replace function public.revoke_my_other_sessions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_current text := coalesce(auth.jwt() ->> 'session_id', '');
  v_count integer := 0;
begin
  if v_uid is null or v_current = '' then
    return 0;
  end if;
  delete from auth.sessions s where s.user_id = v_uid and s.id::text <> v_current;
  get diagnostics v_count = row_count;
  delete from public.login_devices d where d.user_id = v_uid and d.session_id::text <> v_current;
  return v_count;
end;
$$;

-- Hanya pengguna yang sudah login (sesi miliknya sendiri).
revoke all on function public.register_login_session(text, text) from public, anon;
revoke all on function public.dashboard_session_gate() from public, anon;
revoke all on function public.list_my_sessions() from public, anon;
revoke all on function public.revoke_my_session(uuid) from public, anon;
revoke all on function public.revoke_my_other_sessions() from public, anon;

grant execute on function public.register_login_session(text, text) to authenticated;
grant execute on function public.dashboard_session_gate() to authenticated;
grant execute on function public.list_my_sessions() to authenticated;
grant execute on function public.revoke_my_session(uuid) to authenticated;
grant execute on function public.revoke_my_other_sessions() to authenticated;

notify pgrst, 'reload schema';
