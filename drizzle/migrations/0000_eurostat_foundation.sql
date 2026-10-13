-- Official Eurostat statistics foundation. Founder assumptions/custom values are NOT stored here.
CREATE TYPE public.obs_quality AS ENUM ('ok','provisional','estimated','break_in_series','low_reliability','confidential','missing','rejected');
CREATE TYPE public.sync_status AS ENUM ('running','succeeded','partial','failed');

CREATE TABLE public.eu_countries (
  iso2 char(2) PRIMARY KEY,
  iso3 char(3) NOT NULL UNIQUE,
  eurostat_geo text NOT NULL UNIQUE,
  name text NOT NULL,
  is_eu_member boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.eurostat_datasets (
  code text PRIMARY KEY,
  title text NOT NULL,
  description text,
  source_url text,
  api_endpoint text,
  frequency text,
  license text DEFAULT 'Eurostat reuse policy (CC BY 4.0)',
  eurostat_last_update timestamptz,
  last_synced_at timestamptz,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.indicators (
  id text PRIMARY KEY,
  dataset_code text NOT NULL REFERENCES public.eurostat_datasets(code) ON UPDATE CASCADE,
  name text NOT NULL,
  description text,
  unit text NOT NULL,
  unit_multiplier numeric NOT NULL DEFAULT 1,
  higher_is_better boolean,
  criterion_id text, -- optional link to app criterion IDs (public contract, never renamed)
  default_filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.observation_flags (
  code text PRIMARY KEY,
  label text NOT NULL,
  description text,
  quality public.obs_quality NOT NULL
);

CREATE TABLE public.sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_code text REFERENCES public.eurostat_datasets(code) ON UPDATE CASCADE,
  source text NOT NULL CHECK (source IN ('csv','api')),
  source_reference text,
  status public.sync_status NOT NULL DEFAULT 'running',
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  rows_read integer NOT NULL DEFAULT 0,
  rows_inserted integer NOT NULL DEFAULT 0,
  rows_updated integer NOT NULL DEFAULT 0,
  rows_unchanged integer NOT NULL DEFAULT 0,
  rows_rejected integer NOT NULL DEFAULT 0,
  notes text
);

CREATE TABLE public.sync_errors (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sync_run_id uuid NOT NULL REFERENCES public.sync_runs(id) ON DELETE CASCADE,
  severity text NOT NULL DEFAULT 'error' CHECK (severity IN ('warning','error','fatal')),
  message text NOT NULL,
  row_ref text,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.market_observations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  indicator_id text NOT NULL REFERENCES public.indicators(id) ON UPDATE CASCADE,
  country_iso2 char(2) NOT NULL REFERENCES public.eu_countries(iso2),
  year smallint NOT NULL CHECK (year BETWEEN 1950 AND 2100),
  time_period text NOT NULL DEFAULT '',          -- e.g. '2023', '2023-Q2'; '' = annual
  enterprise_size text NOT NULL DEFAULT '_T',    -- Eurostat 'size_emp'; _T = total
  industry text NOT NULL DEFAULT '_T',           -- NACE code; _T = total
  age_group text NOT NULL DEFAULT '_T',
  unit text NOT NULL,
  extra_dimensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  value numeric,                                 -- NULL = missing; never coerced to 0
  flag text REFERENCES public.observation_flags(code),
  quality public.obs_quality NOT NULL DEFAULT 'ok',
  published boolean NOT NULL DEFAULT true,
  last_sync_run_id uuid REFERENCES public.sync_runs(id) ON DELETE SET NULL,
  source_updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT missing_value_marked CHECK (value IS NOT NULL OR quality IN ('missing','confidential'))
);

CREATE UNIQUE INDEX market_observations_natural_key ON public.market_observations
  (indicator_id, country_iso2, year, time_period, enterprise_size, industry, age_group, unit, md5(extra_dimensions::text));
CREATE INDEX market_observations_country_year ON public.market_observations (country_iso2, year DESC);
CREATE INDEX market_observations_indicator_year ON public.market_observations (indicator_id, year DESC);
CREATE INDEX market_observations_sync ON public.market_observations (last_sync_run_id);
CREATE INDEX indicators_dataset ON public.indicators (dataset_code);
CREATE INDEX sync_runs_dataset_started ON public.sync_runs (dataset_code, started_at DESC);
CREATE INDEX sync_errors_run ON public.sync_errors (sync_run_id);

-- History: every change to an observation keeps the previous version.
CREATE TABLE public.market_observation_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  observation_id bigint NOT NULL,
  value numeric,
  flag text,
  quality public.obs_quality NOT NULL,
  unit text NOT NULL,
  sync_run_id uuid,
  valid_from timestamptz NOT NULL,
  valid_to timestamptz NOT NULL DEFAULT now(),
  change_type text NOT NULL CHECK (change_type IN ('update','delete'))
);
CREATE INDEX market_observation_history_obs ON public.market_observation_history (observation_id, valid_to DESC);

CREATE OR REPLACE FUNCTION public.archive_market_observation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (OLD.value IS NOT DISTINCT FROM NEW.value) AND (OLD.flag IS NOT DISTINCT FROM NEW.flag)
       AND OLD.quality = NEW.quality AND OLD.unit = NEW.unit THEN
      NEW.updated_at := now();
      RETURN NEW;
    END IF;
    INSERT INTO public.market_observation_history(observation_id,value,flag,quality,unit,sync_run_id,valid_from,change_type)
    VALUES (OLD.id,OLD.value,OLD.flag,OLD.quality,OLD.unit,OLD.last_sync_run_id,OLD.updated_at,'update');
    NEW.updated_at := now();
    RETURN NEW;
  ELSE
    INSERT INTO public.market_observation_history(observation_id,value,flag,quality,unit,sync_run_id,valid_from,change_type)
    VALUES (OLD.id,OLD.value,OLD.flag,OLD.quality,OLD.unit,OLD.last_sync_run_id,OLD.updated_at,'delete');
    RETURN OLD;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.archive_market_observation() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER market_observations_archive
BEFORE UPDATE OR DELETE ON public.market_observations
FOR EACH ROW EXECUTE FUNCTION public.archive_market_observation();

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
CREATE TRIGGER eurostat_datasets_touch BEFORE UPDATE ON public.eurostat_datasets FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER indicators_touch BEFORE UPDATE ON public.indicators FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- CSV staging (backend only). Everything as text so nothing is silently coerced.
CREATE TABLE public.eurostat_csv_staging (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sync_run_id uuid REFERENCES public.sync_runs(id) ON DELETE CASCADE,
  dataset_code text, indicator_id text, country text, year text, time_period text,
  enterprise_size text, industry text, age_group text, unit text,
  extra_dimensions text, value text, flag text, source_updated_at text,
  loaded_at timestamptz NOT NULL DEFAULT now()
);

-- Grants: public read on approved statistics; writes only via service_role.
GRANT SELECT ON public.eu_countries, public.eurostat_datasets, public.indicators, public.observation_flags, public.market_observations TO anon, authenticated;
GRANT ALL ON public.eu_countries, public.eurostat_datasets, public.indicators, public.observation_flags,
  public.market_observations, public.market_observation_history, public.sync_runs, public.sync_errors, public.eurostat_csv_staging TO service_role;

ALTER TABLE public.eu_countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eurostat_datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.indicators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.observation_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_observations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.market_observation_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_errors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eurostat_csv_staging ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read active countries" ON public.eu_countries FOR SELECT TO anon, authenticated USING (active);
CREATE POLICY "Public read active datasets" ON public.eurostat_datasets FOR SELECT TO anon, authenticated USING (active);
CREATE POLICY "Public read approved indicators" ON public.indicators FOR SELECT TO anon, authenticated USING (approved);
CREATE POLICY "Public read flags" ON public.observation_flags FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read approved observations" ON public.market_observations FOR SELECT TO anon, authenticated
  USING (published AND quality <> 'rejected' AND EXISTS (SELECT 1 FROM public.indicators i WHERE i.id = indicator_id AND i.approved));
-- history, sync_runs, sync_errors, staging: no policies => backend (service_role) only.