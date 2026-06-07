-- Migration: 20260528000000_add_materia_to_agenda.sql
-- Description: Adiciona as colunas "materia_id" e "materia_nome" à tabela "agenda_events" para salvamento de compromissos com matéria associada.

-- 1. Adicionar coluna materia_id (TEXT, pois a chave primária de disciplines/materias é TEXT)
ALTER TABLE public.agenda_events 
ADD COLUMN IF NOT EXISTS materia_id TEXT;

-- 2. Adicionar coluna materia_nome (VARCHAR) para armazenar o nome de fácil exibição
ALTER TABLE public.agenda_events 
ADD COLUMN IF NOT EXISTS materia_nome VARCHAR;
