-- SQL Script to update schema for multiple question types
-- RUN THIS IN YOUR SUPABASE SQL EDITOR

-- 1. Create QuestionType Enum type (optional, but we'll just use VARCHAR to be safe/flexible or we can just stick to strings)
-- Since we defined QuestionType as string in TypeScript, we'll just add the column as VARCHAR.

-- Add to questions table
ALTER TABLE public.questions 
ADD COLUMN IF NOT EXISTS jenis_soal VARCHAR(50) DEFAULT 'pilihan_ganda' NOT NULL;

-- Add to student_answers table
ALTER TABLE public.student_answers
ADD COLUMN IF NOT EXISTS jawaban_teks TEXT,
ADD COLUMN IF NOT EXISTS jawaban_json JSONB,
ADD COLUMN IF NOT EXISTS nilai_diperoleh FLOAT;

-- Optional: If you want to drop the NOT NULL constraint on option_id (if it had one),
-- because option_id is only required for pilihan_ganda.
ALTER TABLE public.student_answers ALTER COLUMN option_id DROP NOT NULL;
