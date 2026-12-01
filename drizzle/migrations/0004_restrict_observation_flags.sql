DROP POLICY IF EXISTS "Public read flags" ON public.observation_flags;
REVOKE SELECT ON public.observation_flags FROM anon, authenticated;
GRANT ALL ON public.observation_flags TO service_role;