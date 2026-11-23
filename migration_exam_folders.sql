-- Folder ujian per sekolah (mis. "ASAS 2026") untuk mengelompokkan ujian semua mapel.
-- Jalankan di SQL Editor Supabase (PRODUKSI). Idempoten: aman dijalankan ulang.
--
-- Folder dibuat/diubah/dihapus oleh ADMIN sekolah (lewat server action, service role)
-- dan terlihat oleh semua guru di sekolah yang sama. Guru memasukkan ujiannya sendiri
-- ke folder; admin bisa memindahkan ujian mana pun di sekolahnya.
-- Kode aplikasi defensif: sebelum migrasi ini dijalankan, fitur folder disembunyikan.

CREATE TABLE IF NOT EXISTS public.exam_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id uuid NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  nama text NOT NULL CHECK (char_length(btrim(nama)) BETWEEN 1 AND 80),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Nama folder unik per sekolah (tanpa peduli huruf besar/kecil & spasi tepi).
CREATE UNIQUE INDEX IF NOT EXISTS exam_folders_institution_nama_uq
  ON public.exam_folders (institution_id, lower(btrim(nama)));

-- Ujian -> folder (opsional). Hapus folder = ujiannya kembali "tanpa folder".
ALTER TABLE public.exams
  ADD COLUMN IF NOT EXISTS folder_id uuid REFERENCES public.exam_folders(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS exams_folder_id_idx ON public.exams (folder_id);

-- RLS: anggota sekolah boleh MEMBACA folder sekolahnya. Tidak ada policy tulis untuk
-- authenticated; semua perubahan lewat server action (service role) setelah cek admin.
ALTER TABLE public.exam_folders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS exam_folders_select_institution ON public.exam_folders;
CREATE POLICY exam_folders_select_institution ON public.exam_folders
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR institution_id = public.current_institution_id());

GRANT SELECT ON public.exam_folders TO authenticated;
GRANT ALL ON public.exam_folders TO service_role;

COMMENT ON TABLE public.exam_folders IS 'Folder ujian per sekolah (mis. ASAS 2026), dikelola admin, terlihat semua guru sekolah itu.';
COMMENT ON COLUMN public.exams.folder_id IS 'Folder ujian (exam_folders.id). NULL = tanpa folder.';
