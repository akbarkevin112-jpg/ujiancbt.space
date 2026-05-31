-- ==============================================================================
-- MIGRATION SCRIPT: Peringatan Pelanggaran Monitor Admin
-- ==============================================================================

-- Tambahkan kolom infraction_count ke tabel student_sessions
ALTER TABLE student_sessions
ADD COLUMN IF NOT EXISTS infraction_count INTEGER NOT NULL DEFAULT 0;
