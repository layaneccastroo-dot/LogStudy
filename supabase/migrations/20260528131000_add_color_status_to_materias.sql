-- Add cor, status and topics columns to materias table to support custom UI colors, study stage tracking (Cursando vs Aprovada) and syllabus topic checklist
ALTER TABLE public.materias ADD COLUMN IF NOT EXISTS cor TEXT DEFAULT '#39FF14';
ALTER TABLE public.materias ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'Cursando';
ALTER TABLE public.materias ADD COLUMN IF NOT EXISTS topics JSONB DEFAULT '[]'::jsonb;
