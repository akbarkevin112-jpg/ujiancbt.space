-- ====================== migration_drop_rapor.sql ======================
-- HAPUS fitur Panel Rapor + Penilaian 7 kategori SAMPAI KE AKAR (DB).
--
-- ⚠️  DESTRUKTIF & TIDAK BISA DIBATALKAN. Menghapus PERMANEN seluruh data rapor
--     (identitas sekolah/siswa rapor, nilai akademik, keasramaan, absensi, keputusan,
--     non-akademik/kokurikuler/ekstrakurikuler/prestasi) beserta tabel referensi master.
--     Backup dulu bila masih butuh datanya. Jalankan HANYA bila yakin.
--
--     CASCADE ikut menghapus RLS policy, index, dan constraint milik tabel-tabel ini.
--     TIDAK menyentuh tabel lain (student_roster, institutions, exams, dst).
--
-- Catatan: kolom roster (student_roster) TIDAK dihapus — itu dipakai login siswa
-- mode roster & fitur lain, bukan khusus rapor.

-- Data rapor & penilaian (institution-scoped)
DROP TABLE IF EXISTS public.rapor_keputusan       CASCADE;
DROP TABLE IF EXISTS public.rapor_absensi         CASCADE;
DROP TABLE IF EXISTS public.rapor_penilaian       CASCADE;
DROP TABLE IF EXISTS public.rapor_entry           CASCADE;
DROP TABLE IF EXISTS public.rapor_student_profile CASCADE;
DROP TABLE IF EXISTS public.rapor_school_profile  CASCADE;

-- Referensi master GLOBAL (hanya dipakai fitur penilaian rapor)
DROP TABLE IF EXISTS public.ref_prestasi_tingkat  CASCADE;
DROP TABLE IF EXISTS public.ref_prestasi_jenis    CASCADE;
DROP TABLE IF EXISTS public.ref_predikat          CASCADE;
DROP TABLE IF EXISTS public.ref_ekskul            CASCADE;
DROP TABLE IF EXISTS public.ref_kokuri            CASCADE;
DROP TABLE IF EXISTS public.ref_nonakademik       CASCADE;
DROP TABLE IF EXISTS public.ref_mapel             CASCADE;
