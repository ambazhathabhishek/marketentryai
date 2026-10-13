ALTER TABLE public.indicators
  ADD COLUMN indicator_code text,
  ADD COLUMN indicator_code_kind text,
  ADD COLUMN official_indicator_dimension text,
  ADD COLUMN unit_label text,
  ADD COLUMN denominator text,
  ADD COLUMN reference_period_note text,
  ADD COLUMN definition_source text,
  ADD COLUMN scoring_approved boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.indicators.indicator_code IS 'Code as in source CSV; may be a local metric id (see indicator_code_kind), not necessarily an official Eurostat dimension value';

ALTER TABLE public.market_observations
  ADD COLUMN source_observation_id text,
  ADD COLUMN series_id text,
  ADD COLUMN eurostat_geo text,
  ADD COLUMN activity_reference_year smallint,
  ADD COLUMN observation_status text,
  ADD COLUMN source_value_token text,
  ADD COLUMN missing_reason text,
  ADD COLUMN scoring_approved boolean NOT NULL DEFAULT false,
  ADD COLUMN provenance jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE UNIQUE INDEX market_observations_source_obs_id ON public.market_observations (source_observation_id) WHERE source_observation_id IS NOT NULL;

ALTER TABLE public.eurostat_csv_staging
  ADD COLUMN raw_row jsonb,
  ADD COLUMN row_number integer,
  ADD COLUMN validation_status text,
  ADD COLUMN validation_errors text[];

ALTER TABLE public.sync_runs ADD COLUMN file_sha256 text, ADD COLUMN dry_run boolean NOT NULL DEFAULT false;

-- Public reads additionally require scoring/public approval on the indicator (unchanged semantics: approved) .
DROP POLICY "Public read approved observations" ON public.market_observations;
CREATE POLICY "Public read approved observations" ON public.market_observations FOR SELECT TO anon, authenticated
  USING (published AND quality <> 'rejected' AND EXISTS (SELECT 1 FROM public.indicators i WHERE i.id = indicator_id AND i.approved));