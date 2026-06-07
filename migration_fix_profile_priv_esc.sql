-- ============================================================================
-- AUDIT FIX (P1) — Tutup eskalasi privilege lintas-tenant via PostgREST.
-- ============================================================================
-- MASALAH:
--   Policy `profiles_admin_update` mengizinkan admin meng-UPDATE profil di
--   institusinya TANPA batasan kolom. Lewat REST API (PostgREST) seorang admin
--   bisa mengeset `role = 'super_admin'` pada akun yang ia kuasai. Fungsi DB
--   `is_super_admin()` hanya mengecek role+status (BUKAN allowlist email yang
--   dipakai lapisan aplikasi), sehingga akun tsb memperoleh akses god-mode
--   LINTAS-TENANT langsung via REST (memintas gerbang UI /super-admin).
--
-- PERBAIKAN:
--   Trigger BEFORE UPDATE yang menolak perubahan `role` / `institution_id` dari
--   sesi authenticated biasa. Perubahan sah tetap jalan karena dilakukan server
--   via service-role (auth.uid() IS NULL) atau oleh super admin yang sah.
--
-- Additive & idempotent. Tidak menghapus/menyetel ulang data.
-- ============================================================================

create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Service-role (server action) tak punya auth.uid() → diizinkan penuh.
  if auth.uid() is null then
    return new;
  end if;

  -- Super admin yang sah boleh mengubah.
  if public.is_super_admin() then
    return new;
  end if;

  -- Sesi authenticated biasa (admin/guru): role & institution_id TIDAK boleh berubah.
  if new.role is distinct from old.role then
    raise exception 'Perubahan role tidak diizinkan dari klien';
  end if;
  if new.institution_id is distinct from old.institution_id then
    raise exception 'Perubahan institution_id tidak diizinkan dari klien';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_priv_esc on public.profiles;
create trigger trg_prevent_profile_priv_esc
  before update on public.profiles
  for each row
  execute function public.prevent_profile_privilege_escalation();

-- VERIFIKASI (sebagai admin biasa lewat REST, harus GAGAL):
--   update public.profiles set role = 'super_admin' where id = '<uid>';  -- error
-- Sebagai service-role / SQL editor (harus SUKSES):
--   update public.profiles set role = 'teacher' where id = '<uid>';
