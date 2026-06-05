-- ============================================================
-- Opsi minigame layar tunggu (per ujian). Bila true, siswa yang sudah submit
-- bisa main minigame ringan (client-side) sambil menunggu kode keluar SEB.
-- Default false (mati) — guru aktifkan per ujian. Idempoten.
-- ============================================================

alter table public.exams
  add column if not exists allow_minigame boolean not null default false;
