-- Migration: 20260527150000_weekly_hours.sql
-- Description: Create view for registros_tempo and RPC for weekly study minutes.

-- 1. Create view registros_tempo mapping to study_sessions for multi-lingual and legacy naming safety
CREATE OR REPLACE VIEW public.registros_tempo AS
SELECT 
  id,
  profile_id,
  discipline_id,
  subtheme,
  duration_min,
  date,
  type,
  had_questions,
  questions_total,
  questions_correct,
  created_at
FROM public.study_sessions;

-- 2. PostgreSQL Function to calculate sum of study minutes for the current week (Monday to Sunday)
CREATE OR REPLACE FUNCTION public.get_weekly_study_minutes(p_user_id UUID)
RETURNS TABLE (weekly_minutes BIGINT) AS $$
BEGIN
  RETURN QUERY
  SELECT COALESCE(SUM(duration_min), 0)::BIGINT
  FROM public.study_sessions
  WHERE profile_id = p_user_id
    AND date >= date_trunc('week', current_date)::DATE
    AND date <= (date_trunc('week', current_date) + INTERVAL '6 days')::DATE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
