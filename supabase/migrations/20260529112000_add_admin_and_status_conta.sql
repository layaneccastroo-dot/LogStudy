-- Migration to add admin capability and account status management to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS status_conta TEXT DEFAULT 'pendente';

-- For compatibility, existing accounts will be set to 'ativo'
UPDATE public.profiles SET status_conta = 'ativo' WHERE status_conta IS NULL OR status_conta = '';

-- Ensure the designated admin email accounts are marked as admin and active
UPDATE public.profiles SET is_admin = TRUE, status_conta = 'ativo' WHERE email IN ('layanecastrouba@gmail.com', 'layaneccastroo@gmail.com');

-- Re-configure profile policies to support administrator global view and dashboard features
DROP POLICY IF EXISTS "Allow users to read their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to read all profiles" ON public.profiles;
CREATE POLICY "Allow users to read all profiles" ON public.profiles FOR SELECT USING (true);

-- Allow admins to update or delete profiles
DROP POLICY IF EXISTS "Allow admins to update profiles" ON public.profiles;
CREATE POLICY "Allow admins to update profiles" ON public.profiles FOR UPDATE USING (
  (SELECT is_admin FROM public.profiles WHERE id = auth.uid()) = TRUE
);

DROP POLICY IF EXISTS "Allow admins to delete profiles" ON public.profiles;
CREATE POLICY "Allow admins to delete profiles" ON public.profiles FOR DELETE USING (
  (SELECT is_admin FROM public.profiles WHERE id = auth.uid()) = TRUE
);
