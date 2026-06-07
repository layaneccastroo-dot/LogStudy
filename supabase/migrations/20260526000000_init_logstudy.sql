-- Supabase Migration: 20260526000000_init_logstudy.sql
-- Description: Establishes profiles, disciplines, study_sessions, simulados, agenda_events, and flashcards with Row-Level Security (RLS).

-- 1. Create PROFILES table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  avatar TEXT,
  course TEXT,
  institution TEXT,
  streak INTEGER DEFAULT 0,
  record_streak INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow users to read their own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Allow users to insert/update their own profile" ON public.profiles
  FOR ALL USING (auth.uid() = id);

-- 2. Create DISCIPLINE table
CREATE TABLE IF NOT EXISTS public.disciplines (
  id TEXT PRIMARY KEY,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  weekly_goal_hours NUMERIC DEFAULT 0,
  monthly_goal_hours NUMERIC DEFAULT 0,
  topics JSONB DEFAULT '[]'::jsonb,
  status TEXT DEFAULT 'Cursando',
  aprovada BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Disciplines
ALTER TABLE public.disciplines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow users to manage their own disciplines" ON public.disciplines
  FOR ALL USING (auth.uid() = profile_id);

-- 3. Create STUDY SESSIONS table
CREATE TABLE IF NOT EXISTS public.study_sessions (
  id TEXT PRIMARY KEY,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  discipline_id TEXT NOT NULL,
  subtheme TEXT,
  duration_min INTEGER NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  type TEXT NOT NULL,
  had_questions BOOLEAN DEFAULT FALSE,
  questions_total INTEGER DEFAULT 0,
  questions_correct INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Study Sessions
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow users to manage their own study sessions" ON public.study_sessions
  FOR ALL USING (auth.uid() = profile_id);

-- 4. Create SIMULADOS table
CREATE TABLE IF NOT EXISTS public.simulados (
  id TEXT PRIMARY KEY,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  discipline TEXT NOT NULL,
  score NUMERIC DEFAULT 0,
  total_questions INTEGER DEFAULT 0,
  correct_answers INTEGER DEFAULT 0,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Simulados
ALTER TABLE public.simulados ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow users to manage their own simulados" ON public.simulados
  FOR ALL USING (auth.uid() = profile_id);

-- 5. Create AGENDA EVENTS table
CREATE TABLE IF NOT EXISTS public.agenda_events (
  id TEXT PRIMARY KEY,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  date DATE NOT NULL,
  time TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Agenda Events
ALTER TABLE public.agenda_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow users to manage their own agenda events" ON public.agenda_events
  FOR ALL USING (auth.uid() = profile_id);

-- 6. Create FLASHCARDS table
CREATE TABLE IF NOT EXISTS public.flashcards (
  id TEXT PRIMARY KEY,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  due_date TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for Flashcards
ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow users to manage their own flashcards" ON public.flashcards
  FOR ALL USING (auth.uid() = profile_id);

-- 7. Realtime Synchronization Publication (Optional but great for live updates!)
alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.disciplines;
alter publication supabase_realtime add table public.study_sessions;
alter publication supabase_realtime add table public.simulados;
alter publication supabase_realtime add table public.agenda_events;
alter publication supabase_realtime add table public.flashcards;

-- 8. Trigger to automatically create a public profile when a user signs up on Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name, avatar, course, institution, streak, record_streak)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop'),
    'Estudante Geral',
    'Geral',
    0,
    0
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
