DO $$ BEGIN CREATE TYPE public.app_role AS ENUM ('admin','user'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role) $$;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.eurostat_change_review (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sync_run_id uuid NOT NULL REFERENCES public.sync_runs(id),
  dataset_code text NOT NULL REFERENCES public.eurostat_datasets(code),
  observation_id bigint REFERENCES public.market_observations(id),
  indicator_id text,
  country_iso2 character(2),
  year smallint NOT NULL,
  api_dimensions jsonb NOT NULL,
  change_type text NOT NULL CHECK (change_type IN ('new','revised_value','revised_flag','revised_value_and_flag','missing_from_api')),
  stored_value numeric,
  stored_flag text,
  live_value numeric,
  live_flag text,
  eurostat_updated_at timestamptz,
  change_key text NOT NULL,
  review_status text NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending','approved','rejected','superseded')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  first_detected_at timestamptz NOT NULL DEFAULT now(),
  last_detected_at timestamptz NOT NULL DEFAULT now(),
  times_detected integer NOT NULL DEFAULT 1
);
COMMENT ON TABLE public.eurostat_change_review IS 'Private staging of Eurostat differences detected by the scheduled read-only check. Never applied automatically.';
CREATE UNIQUE INDEX eurostat_change_review_pending_key ON public.eurostat_change_review(change_key) WHERE review_status='pending';
GRANT SELECT ON public.eurostat_change_review TO authenticated;
GRANT ALL ON public.eurostat_change_review TO service_role;
ALTER TABLE public.eurostat_change_review ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read change review" ON public.eurostat_change_review FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));