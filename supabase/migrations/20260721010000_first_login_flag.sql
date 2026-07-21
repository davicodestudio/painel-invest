-- Add first_login flag to profiles
ALTER TABLE public.profiles ADD COLUMN first_login boolean NOT NULL DEFAULT true;

-- Ensure users can update their own profile (e.g. to set first_login = false)
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
