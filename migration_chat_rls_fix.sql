-- migration_chat_rls_fix.sql — Perketat RLS conversation_participants.
-- Idempoten. Jalankan di Supabase SQL Editor.
--
-- Sebelumnya: peserta percakapan bisa SELECT seluruh baris peserta di
-- percakapan itu → pada broadcast (peserta lintas-sekolah) UUID admin lain
-- bisa terlihat. Sekarang: peserta hanya bisa melihat baris-keanggotaannya
-- SENDIRI; super admin tetap melihat semua. Aplikasi tetap berfungsi karena
-- semua pembacaan daftar peserta dilakukan via server action service-role.

drop policy if exists conv_participants_select on public.conversation_participants;
create policy conv_participants_select on public.conversation_participants for select using (
  public.is_super_admin() or profile_id = auth.uid()
);
