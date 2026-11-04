# Phase 3: Eurostat Metadata Correction and Import Preparation

- [x] 1. Registered all 60 missing dataset-qualified indicators from the dictionary (unapproved, unpublished); 9 dictionary-only entries with no observations intentionally skipped
- [x] 2. Added lossless combined flags `ep` and `bep` to observation_flags (additive, original strings preserved)
- [x] 3. 27 prc_ppp_ind + 18 warning observations remain quarantined; no value changes, no scoring approval
- [x] 4. Missing-data rules re-verified with 11/11 synthetic tests (in-memory only, no synthetic rows in DB)
- [x] 5. Reusable importer built at scripts/eurostat_import.py (dry-run default, 500-row batches, idempotent, provenance preserved)
- [x] 6. Full-file dry run repeated: 11,027 examined, 10,982 accepted (20 pilot), 45 quarantined, 0 rejected, 10,962 new eligible
- [x] 7. App untouched; stopped before full import — awaiting explicit user approval
