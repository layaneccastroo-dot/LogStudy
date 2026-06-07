-- Migration: 20260527170000_weekly_assertiveness_comparison.sql
-- Description: Provide non-destructive aggregation view or function for weekly studies accuracy comparisons.

-- SQL Query for calculating accurate comparison metrics inside PostgreSQL:
-- This demonstrates the DB logic of finding Current Week (A) vs Last Week (B) assertiveness,
-- abiding by the safety directive: only execute calculations when both weeks have recorded questions.

CREATE OR REPLACE FUNCTION public.get_weekly_assertiveness_comparison(p_user_id UUID)
RETURNS TABLE (
  current_week_questions BIGINT,
  current_week_accuracy NUMERIC,
  previous_week_questions BIGINT,
  previous_week_accuracy NUMERIC,
  accuracy_difference NUMERIC,
  show_badge BOOLEAN
) AS $$
DECLARE
  v_current_q BIGINT := 0;
  v_current_c BIGINT := 0;
  v_current_acc NUMERIC := 0;
  
  v_prev_q BIGINT := 0;
  v_prev_c BIGINT := 0;
  v_prev_acc NUMERIC := 0;
  
  v_diff NUMERIC := 0;
  v_show BOOLEAN := FALSE;
BEGIN
  -- 1. Aggregates for current week (Monday to Sunday)
  SELECT 
    COALESCE(SUM(total_questions), 0),
    COALESCE(SUM(correct_answers), 0)
  INTO v_current_q, v_current_c
  FROM public.study_sessions
  WHERE profile_id = p_user_id
    AND date >= DATE_TRUNC('week', CURRENT_DATE)::DATE
    AND date <= (DATE_TRUNC('week', CURRENT_DATE) + INTERVAL '6 days')::DATE;

  -- 2. Aggregates for previous week (Monday to Sunday)
  SELECT 
    COALESCE(SUM(total_questions), 0),
    COALESCE(SUM(correct_answers), 0)
  INTO v_prev_q, v_prev_c
  FROM public.study_sessions
  WHERE profile_id = p_user_id
    AND date >= (DATE_TRUNC('week', CURRENT_DATE) - INTERVAL '7 days')::DATE
    AND date <= (DATE_TRUNC('week', CURRENT_DATE) - INTERVAL '1 day')::DATE;

  -- 3. Compute accuracy rates safely
  IF v_current_q > 0 THEN
    v_current_acc := ROUND((v_current_c::NUMERIC / v_current_q) * 100, 2);
  END IF;

  IF v_prev_q > 0 THEN
    v_prev_acc := ROUND((v_prev_c::NUMERIC / v_prev_q) * 100, 2);
  END IF;

  -- 4. Safety threshold: Show comparison badge only if BOTH weeks had recorded activity
  IF v_current_q > 0 AND v_prev_q > 0 THEN
    v_diff := v_current_acc - v_prev_acc;
    v_show := TRUE;
  END IF;

  RETURN QUERY
  SELECT 
    v_current_q,
    v_current_acc,
    v_prev_q,
    v_prev_acc,
    v_diff,
    v_show;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
