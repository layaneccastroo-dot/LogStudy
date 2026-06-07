-- Alter the public.profiles table status_conta default to 'ativo'
ALTER TABLE public.profiles ALTER COLUMN status_conta SET DEFAULT 'ativo';

-- Ensure all profiles that are currently null or blank are active
UPDATE public.profiles SET status_conta = 'ativo' WHERE status_conta IS NULL OR status_conta = '';
