ALTER TABLE public.market_observations
  ADD CONSTRAINT observation_status_known CHECK (
    observation_status IS NULL OR observation_status IN ('reported','reported_with_flag','missing','confidential')
  );

ALTER TABLE public.market_observations
  ADD CONSTRAINT missing_confidential_value_null CHECK (
    NOT (quality IN ('missing','confidential') OR observation_status IN ('missing','confidential'))
    OR value IS NULL
  );

ALTER TABLE public.market_observations
  ADD CONSTRAINT reported_value_present CHECK (
    observation_status IS NULL OR observation_status NOT IN ('reported','reported_with_flag')
    OR value IS NOT NULL
  );

COMMENT ON CONSTRAINT missing_confidential_value_null ON public.market_observations IS
  'Missing or confidential observations must store NULL, never a number (including 0).';
COMMENT ON CONSTRAINT reported_value_present ON public.market_observations IS
  'Reported observations must carry a numeric value; genuine 0 is allowed.';

CREATE OR REPLACE FUNCTION public.classify_eurostat_flag(_flag text)
RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN _flag IS NULL OR _flag = '' THEN 'reported'
    WHEN _flag ~ '[c]' THEN 'confidential'
    WHEN _flag ~ '[:z]' THEN 'missing'
    WHEN _flag ~ '[und]' THEN 'low_reliability'
    WHEN _flag ~ '[b]' THEN 'break_in_series'
    WHEN _flag ~ '[p]' THEN 'provisional'
    WHEN _flag ~ '[esf]' THEN 'estimated'
    WHEN _flag = 'r' THEN 'reported'
    ELSE 'unclassified'
  END
$$;

COMMENT ON FUNCTION public.classify_eurostat_flag(text) IS
  'Quality policy v1: primary class by precedence confidential > missing > low_reliability > break_in_series > provisional > estimated > reported. Original flag is never altered; derived only.';

CREATE VIEW public.market_observation_quality
WITH (security_invoker = true) AS
SELECT o.id,
       o.source_observation_id,
       o.flag AS original_flag,
       public.classify_eurostat_flag(o.flag) AS quality_class,
       coalesce(o.flag ~ '[esf]', false) AS is_estimated,
       coalesce(o.flag ~ '[p]', false)   AS is_provisional,
       coalesce(o.flag ~ '[b]', false)   AS is_break_in_series,
       coalesce(o.flag ~ '[und]', false) AS is_low_reliability,
       CASE public.classify_eurostat_flag(o.flag)
         WHEN 'reported' THEN 'usable'
         WHEN 'estimated' THEN 'usable_disclose_flag'
         WHEN 'provisional' THEN 'usable_disclose_flag'
         WHEN 'break_in_series' THEN 'usable_no_cross_year_comparison'
         WHEN 'low_reliability' THEN 'manual_review'
         ELSE 'not_scoreable'
       END AS scoring_guidance
FROM public.market_observations o;

REVOKE ALL ON public.market_observation_quality FROM anon, authenticated;
GRANT SELECT ON public.market_observation_quality TO service_role;