<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture
- App state lives in a single React context persisted to localStorage (src/lib/me/store.tsx) — MVP has no backend by design.
- Scoring is pure deterministic code in src/lib/me/scoring.ts; never use AI or impute missing data there — transparency is the product's core promise.
- Recommended weights (src/lib/me/weights.ts) and guided assessments (src/lib/me/guided.ts) are rule-based and documented in-app; keep them deterministic and keep feasibility checks out of scoring.
- The CSV import format and criterion IDs are a public contract; never rename criterion IDs.
- Official Eurostat statistics live in Cloud tables (eu_countries, eurostat_datasets, indicators, observation_flags, market_observations + history, sync_runs/errors, eurostat_csv_staging); founder assumptions stay in browser storage — never mix them, because official vs user data provenance is a product promise.
- market_observations: NULL value = missing (never 0); uniqueness covers all dimensions incl. md5(extra_dimensions); updates/deletes are archived by trigger; writes only via service_role.
- Observation value/status coherence is enforced by DB CHECK constraints (missing/confidential ⇒ NULL; reported ⇒ numeric); never rely on the importer alone.
- Eurostat flag quality class is derived (classify_eurostat_flag / market_observation_quality view), never written over the original flag or quality column.
- Live Eurostat API uses `size_emp` (not `size_empl`); translate stored api_dimensions_json keys when querying.
- Scheduled Eurostat checks (src/lib/eurostat, /api/public/jobs/eurostat-check) are read-only: they write only sync_runs, sync_errors and eurostat_change_review, never market_observations; applying staged changes requires a separate admin-approved step.
- Official Eurostat preview (src/lib/eurostat/preview-*.ts, OfficialPreview) is display-only: an allowlist pins each series' full dimensions server-side, excludes low-reliability flags, and never writes into criteria data or scoring.
- Smart prefill (src/lib/eurostat/prefill.ts) is founder-triggered only: an explicit accept copies an allowlisted proxy into a criterion (with the original kept in DataPoint.official); suitability rules are deterministic and nothing auto-fills on load.
- Preliminary assessment generator (src/lib/me/generate.ts, getAssessmentData) is deterministic and read-only: each point keeps its original suggestion in DataPoint.generated; unchanged scenario/illustrative values are excluded from the evidence-backed ranking (evidenceState) and shown only as a provisional comparison.
- Demo analyses (src/lib/me/demo.ts) are a guided flow: the demo loads only the fictional profile into a separate localStorage key (store demo mode), visitors pick countries, and the normal Generator adds the fictional demo costs; official figures always come from getAssessmentData, never hardcoded.
- Editing a generated value never makes it evidence on its own: founder-adjusted values count toward evidence coverage only with a founder-supplied source (isAutoSource in generate.ts).
