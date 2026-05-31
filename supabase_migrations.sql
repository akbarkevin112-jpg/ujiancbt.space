ALTER TABLE exams ADD COLUMN allowed_extensions TEXT[] DEFAULT '{}';
ALTER TABLE questions ADD COLUMN allowed_extensions TEXT[] DEFAULT NULL;
