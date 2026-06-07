-- Migration: 20260527190000_recent_weekly_sessions.sql
-- Description: Create query view or RPC to retrieve current week's study sessions sorted by recent.

-- 1. SQL query to get the logged user's study sessions within the current week
-- Ordered by date descending so the most recent ones appear first.
-- Selecting columns: id, subtheme, duration_min, date, type, had_questions, questions_total.

/*
SELECT 
  id,
  discipline_id,
  subtheme,
  duration_min,
  date AS data_registro,
  type AS tipo_metodologia,
  had_questions AS fez_simulado,
  questions_total AS total_questoes,
  questions_correct AS questoes_corretas
FROM public.registros_tempo
WHERE profile_id = 'USER_UUID_HERE'
  AND date >= DATE_TRUNC('week', CURRENT_DATE)::DATE
  AND date <= (DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days')::DATE
ORDER BY date DESC, created_at DESC;
*/

-- 2. PostgreSQL RPC function to fetch recent weekly sessions for API usage
CREATE OR REPLACE FUNCTION public.get_recent_weekly_sessions(p_user_id UUID)
RETURNS TABLE (
  id UUID,
  discipline_id UUID,
  subtheme VARCHAR,
  duration_min INTEGER,
  data_registro DATE,
  tipo_metodologia VARCHAR,
  fez_simulado BOOLEAN,
  total_questoes INTEGER,
  questoes_corretas INTEGER
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    s.id,
    s.discipline_id,
    s.subtheme::VARCHAR,
    s.duration_min,
    s.date AS data_registro,
    s.type::VARCHAR AS tipo_metodologia,
    s.had_questions AS fez_simulado,
    s.questions_total AS total_questoes,
    s.questions_correct AS questoes_corretas
  FROM public.study_sessions s
  WHERE s.profile_id = p_user_id
    AND s.date >= DATE_TRUNC('week', CURRENT_DATE)::DATE
    AND s.date <= (DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days')::DATE
  ORDER BY s.date DESC, s.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
