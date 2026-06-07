-- Migration: Add ofensiva columns and streak calculator trigger

-- 1. Ensure columns ofensiva_atual and ofensiva_maxima exist in public.profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ofensiva_atual INTEGER DEFAULT 0;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS ofensiva_maxima INTEGER DEFAULT 0;

-- 2. Populate new columns with existing values if any
UPDATE public.profiles
SET 
  ofensiva_atual = COALESCE(ofensiva_atual, streak, 0),
  ofensiva_maxima = COALESCE(ofensiva_maxima, record_streak, 0);

-- 3. Streak calculation function
CREATE OR REPLACE FUNCTION public.calculate_user_streak()
RETURNS TRIGGER AS $$
DECLARE
  v_last_study_date DATE;
  v_new_study_date DATE;
  v_ofensiva_atual INTEGER;
  v_ofensiva_maxima INTEGER;
BEGIN
  v_new_study_date := NEW.date;

  -- Get current values from profile
  SELECT COALESCE(ofensiva_atual, 0), COALESCE(ofensiva_maxima, 0)
  INTO v_ofensiva_atual, v_ofensiva_maxima
  FROM public.profiles
  WHERE id = NEW.profile_id;

  -- Check if there is already a study_session recorded for the EXACT same date (excluding the newly inserted one)
  IF EXISTS (
    SELECT 1 FROM public.study_sessions
    WHERE profile_id = NEW.profile_id
      AND date = v_new_study_date
      AND id <> NEW.id
  ) THEN
    -- User already studied on this day; streak does not change
    RETURN NEW;
  END IF;

  -- Find the most recent study date BEFORE v_new_study_date
  SELECT MAX(date) INTO v_last_study_date
  FROM public.study_sessions
  WHERE profile_id = NEW.profile_id
    AND date < v_new_study_date;

  IF v_last_study_date IS NULL THEN
    -- First time studying, start streak
    v_ofensiva_atual := 1;
  ELSE
    -- Check if last study was exactly yesterday (v_new_study_date - v_last_study_date = 1)
    IF (v_new_study_date - v_last_study_date) = 1 THEN
      v_ofensiva_atual := v_ofensiva_atual + 1;
    ELSE
      -- Sequence broken (more than 1 day gap), reset to 1
      v_ofensiva_atual := 1;
    END IF;
  END IF;

  -- Record update check
  IF v_ofensiva_atual > v_ofensiva_maxima THEN
    v_ofensiva_maxima := v_ofensiva_atual;
  END IF;

  -- Update profiles with both old and new column names for 100% safety
  UPDATE public.profiles
  SET 
    ofensiva_atual = v_ofensiva_atual,
    ofensiva_maxima = v_ofensiva_maxima,
    streak = v_ofensiva_atual,
    record_streak = v_ofensiva_maxima,
    updated_at = NOW()
  WHERE id = NEW.profile_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Create trigger AFTER INSERT on public.study_sessions
DROP TRIGGER IF EXISTS trg_calculate_user_streak ON public.study_sessions;
CREATE TRIGGER trg_calculate_user_streak
  AFTER INSERT ON public.study_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.calculate_user_streak();
