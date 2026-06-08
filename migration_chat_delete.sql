-- Fitur hapus pesan chat (soft delete). Additive & idempotent.
-- Pesan yang dihapus: body dikosongkan + deleted_at diisi → UI tampilkan
-- placeholder "Pesan ini dihapus". Realtime UPDATE menyebarkan ke peserta lain.
alter table public.messages add column if not exists deleted_at timestamptz;
