-- Migration: 20260527160000_methodologies_weekly_aggregation.sql
-- Description: Query to aggregate study methodologies for the current week (Monday to Sunday) with dynamic percentage calculation.

-- SQL Query for Supabase SQL Editor / Dashboard backend aggregation:
-- It groups by the study methodology ('Videoaula', 'Leitura PDF', 'Revisão', 'Resumo'), computes the sum of minutes for each, and calculates their relative percentage.

-- To test with a specific user profile UUID, replace 'USER_UUID_HERE' with the real profile ID.
/*
SELECT 
  type AS tipo_estudo, 
  SUM(duration_min) AS total_minutos,
  ROUND(
    (SUM(duration_min)::NUMERIC / COALESCE(NULLIF(SUM(SUM(duration_min)) OVER (), 0), 1)) * 100, 
    2
  ) AS porcentagem
FROM public.registros_tempo
WHERE profile_id = 'USER_UUID_HERE'
  AND date >= DATE_TRUNC('week', CURRENT_DATE)::DATE
  AND date <= (DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days')::DATE
GROUP BY type;
*/

-- Let's also create an RPC function that can be called via postgrest / supabase client if required by client developers:
CREATE OR REPLACE FUNCTION public.get_weekly_methodology_aggregation(p_user_id UUID)
RETURNS TABLE (
  tipo_estudo VARCHAR,
  total_minutos BIGINT,
  porcentagem NUMERIC
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    type::VARCHAR AS tipo_estudo, 
    SUM(duration_min)::BIGINT AS total_minutos,
    ROUND(
      (SUM(duration_min)::NUMERIC / COALESCE(NULLIF(SUM(SUM(duration_min)) OVER (), 0), 1)) * 100, 
      2
    ) AS porcentagem
  FROM public.study_sessions
  WHERE profile_id = p_user_id
    AND date >= DATE_TRUNC('week', CURRENT_DATE)::DATE
    AND date <= (DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days')::DATE
  GROUP BY type;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
