# Phase 3: Eurostat Metadata Correction and Import Preparation

- [ ] 1. Compare Indicator Dictionary (79 pairs) with DB registry and observations file (70 pairs); register the 60 missing dataset-qualified indicators (unapproved, unpublished)
- [ ] 2. Add lossless combined Eurostat flags `ep` and `bep` to observation_flags (backward-compatible)
- [ ] 3. Keep 27 prc_ppp_ind + 18 warning observations quarantined; no value changes, no scoring approval
- [ ] 4. Re-verify missing-data validation rules with synthetic tests (no synthetic rows in DB)
- [ ] 5. Build reusable import workflow (staging, history, sync logs, batches, idempotent, dry-run)
- [ ] 6. Repeat full-file dry run on the 11,027-row CSV and report all 10 required metrics
- [ ] 7. Confirm app untouched (no UI/scoring/storage changes); stop before full import
