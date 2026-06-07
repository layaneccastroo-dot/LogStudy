-- Migration: 20260527180000_agenda_events_table.sql
-- Description: Structure the "agenda_events" and "eventos" tables in Supabase with automatic sync.

-- 1. Create agenda_events if it does not exist
CREATE TABLE IF NOT EXISTS public.agenda_events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title VARCHAR NOT NULL,
  date DATE NOT NULL,
  time TIME DEFAULT '08:00:00',
  type VARCHAR DEFAULT 'outro',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create public.eventos for specific requirement
CREATE TABLE IF NOT EXISTS public.eventos (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  perfil_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  titulo VARCHAR NOT NULL,
  data_evento TIMESTAMP NOT NULL,
  tipo_evento VARCHAR NOT NULL,
  descricao TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Bidirectional/unidirectional sync function
CREATE OR REPLACE FUNCTION public.sync_agenda_events_to_eventos()
RETURNS TRIGGER AS $$
DECLARE
  v_id UUID;
BEGIN
  -- Defensive UUID parsing for standard id formats
  BEGIN
    v_id := NEW.id::UUID;
  EXCEPTION WHEN OTHERS THEN
    v_id := gen_random_uuid();
  END;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.eventos (id, perfil_id, titulo, data_evento, tipo_evento, descricao)
    VALUES (
      v_id,
      NEW.profile_id,
      NEW.title,
      (NEW.date || ' ' || COALESCE(NEW.time, '08:00:00'))::TIMESTAMP,
      CASE 
        WHEN NEW.type = 'simulado' THEN 'Simulado'
        WHEN NEW.type = 'prova' THEN 'Prova'
        ELSE 'Revisão'
      END,
      'Compromisso sincronizado automaticamente via agenda_events'
    ) ON CONFLICT (id) DO UPDATE SET
      titulo = EXCLUDED.titulo,
      perfil_id = EXCLUDED.perfil_id,
      data_evento = EXCLUDED.data_evento,
      tipo_evento = EXCLUDED.tipo_evento;
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE public.eventos SET
      titulo = NEW.title,
      data_evento = (NEW.date || ' ' || COALESCE(NEW.time, '08:00:00'))::TIMESTAMP,
      tipo_evento = CASE 
        WHEN NEW.type = 'simulado' THEN 'Simulado'
        WHEN NEW.type = 'prova' THEN 'Prova'
        ELSE 'Revisão'
      END
    WHERE id = v_id;
  ELSIF TG_OP = 'DELETE' THEN
    -- For delete we use OLD
    BEGIN
      v_id := OLD.id::UUID;
      DELETE FROM public.eventos WHERE id = v_id;
    EXCEPTION WHEN OTHERS THEN
      -- do nothing
    END;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger AFTER INSERT OR UPDATE OR DELETE on public.agenda_events
DROP TRIGGER IF EXISTS trg_sync_agenda_events ON public.agenda_events;
CREATE TRIGGER trg_sync_agenda_events
  AFTER INSERT OR UPDATE OR DELETE ON public.agenda_events
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_agenda_events_to_eventos();
