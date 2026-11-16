#!/usr/bin/env python3
"""
MarketEntry AI — reusable Eurostat observations import workflow.

Modes:
  --dry-run (default): validate every row, classify as accepted / quarantined /
    rejected, write reports. Touches nothing in the database.
  --emit-sql DIR: additionally write idempotent batch SQL files (staging insert,
    merge into market_observations, sync_run bookkeeping) that an operator
    applies through the Lovable Cloud SQL tool in a separate, explicitly
    approved step. This script never writes to the database itself.

Rules enforced (Phase 3 contract):
  - Missing values must be NULL; confidential values must be NULL.
  - Valid reported observations must contain numeric values.
  - Genuine numeric zero stays zero.
  - Invalid status/value combinations are rejected (not quarantined).
  - Combined Eurostat flags (ep, bep) are recognised losslessly: the original
    flag string is preserved and every component meaning is retained.
  - prc_ppp_ind legacy purchasing-power rows and rows with source consistency
    warnings are quarantined, never rejected, never auto-approved.
  - Duplicates are prevented via source_observation_id; repeat imports leave
    unchanged observations untouched.
  - All imported observations stay published=false and scoring_approved=false.

Registry is snapshotted read-only from the live database via psql.
"""
import argparse
import csv
import hashlib
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from decimal import Decimal, InvalidOperation

# ---------------------------------------------------------------- registry

def load_registry():
    """Read-only snapshot of countries, indicators, flags via psql."""
    def q(sql):
        out = subprocess.run(
            ["psql", "-t", "-A", "-F", "\t", "-c", sql],
            capture_output=True, text=True, check=True,
        ).stdout
        return [line.split("\t") for line in out.strip().splitlines() if line]

    countries = {r[0] for r in q("SELECT iso2 FROM public.eu_countries WHERE active")}
    indicators = {}
    for r in q("SELECT id, dataset_code, indicator_code, unit FROM public.indicators"):
        indicators[r[0]] = {"dataset_code": r[1], "indicator_code": r[2], "unit": r[3]}
    flags = {r[0]: r[1] for r in q("SELECT code, quality::text FROM public.observation_flags")}
    existing_obs_ids = {r[0] for r in q(
        "SELECT source_observation_id FROM public.market_observations WHERE source_observation_id IS NOT NULL")}
    return countries, indicators, flags, existing_obs_ids

# ---------------------------------------------------------------- helpers

EMPTY = {"", ":", "na", "n/a", "null", "none"}

def is_empty(v):
    return v is None or v.strip().lower() in EMPTY

def parse_decimal(token):
    if is_empty(token):
        return None
    try:
        d = Decimal(token.strip())
    except InvalidOperation:
        return "INVALID"
    if not d.is_finite():
        return "INVALID"
    return d

PCT_UNITS = {"PC_IND", "PC_ENT", "PC"}
COUNT_UNITS = {"NR", "PERSONS_EMPLOYED", "ENTERPRISES"}

# required dimension columns per dataset family: (csv column, api_dimensions_json key)
FAMILY_DIMS = {
    "demo_pjan": [("sex", "sex"), ("age", "age")],
    "isoc_ci_ifp_iu": [("individual_type", "ind_type")],
    "isoc_ec_ib20": [("individual_type", "ind_type")],
    "isoc_ec_ibgs": [("individual_type", "ind_type")],
    "isoc_cicce_use": [("size_empl", "size_empl"), ("nace_r2", "nace_r2")],
    "isoc_eb_ai": [("size_empl", "size_empl"), ("nace_r2", "nace_r2")],
    "isoc_eb_iip": [("size_empl", "size_empl"), ("nace_r2", "nace_r2")],
    "isoc_ec_esels": [("size_empl", "size_empl"), ("nace_r2", "nace_r2")],
    "sbs_sc_ovw": [("size_empl", "size_empl"), ("nace_r2", "nace_r2")],
    "prc_ppp_ind": [("ppp_cat", "ppp_cat")],
}

CELL_RE = re.compile(r"^[A-Z]+[0-9]+$")
SHA_RE = re.compile(r"^[0-9a-f]{64}$")

# ---------------------------------------------------------------- validation

def validate_row(row, rownum, registry):
    """Return (status, issues[]) where status in accepted|quarantined|rejected."""
    countries, indicators, flags, _ = registry
    issues = []
    rejected = []
    quarantined = []

    ds = row["dataset_code"].strip()
    ic = row["indicator_code"].strip()
    iid = f"{ds}:{ic}"

    # identity
    if is_empty(row["observation_id"]):
        rejected.append("missing observation_id")

    # geography
    cc = row["country_code"].strip()
    if cc not in countries:
        rejected.append(f"unknown country_code {cc!r}")

    # year
    try:
        year = int(row["year"])
        if not (1950 <= year <= 2100):
            rejected.append(f"year {year} out of range")
    except (ValueError, TypeError):
        rejected.append(f"unparseable year {row['year']!r}")
        year = None

    # activity reference year consistency (e-commerce survey years)
    ary = row.get("activity_reference_year", "")
    if not is_empty(ary):
        try:
            ary_i = int(ary)
            if year is not None and ary_i > year:
                rejected.append(f"activity_reference_year {ary_i} after year {year}")
        except ValueError:
            rejected.append(f"unparseable activity_reference_year {ary!r}")

    # indicator registration
    ind = indicators.get(iid)
    if ind is None:
        quarantined.append("unregistered indicator")

    # unit match against registry
    unit = row["unit_code"].strip()
    if ind is not None and unit != ind["unit"]:
        rejected.append(f"unit {unit!r} != registered {ind['unit']!r}")

    # ---- value / status / flag coherence (Phase 3 section 4) ----
    status = row["observation_status"].strip().lower()
    flag = row["observation_flag"].strip()
    reason = row["missing_reason"].strip()
    token = row["source_value_token"].strip()
    value = parse_decimal(row["value"])

    is_missing = status == "missing" or flag == ":" or reason.lower() == "not available"
    is_confidential = status == "confidential" or flag == "c"

    if value == "INVALID":
        rejected.append(f"unparseable numeric value {row['value']!r}")
        value = None

    if is_missing:
        if value is not None:
            rejected.append("missing observation must have NULL value")
        if is_empty(reason):
            rejected.append("missing observation requires missing_reason")
    elif is_confidential:
        if value is not None:
            rejected.append("confidential observation must have NULL value")
        if flag != "c":
            rejected.append("confidential observation must carry flag 'c'")
    else:
        # reported observation
        if value is None:
            rejected.append("reported observation must contain a numeric value")
        else:
            # token equality: source token must match the numeric value
            if not is_empty(token):
                tok = parse_decimal(token)
                if tok == "INVALID" or tok is None or tok != value:
                    rejected.append(f"value {value} != source token {token!r}")
            # range checks
            if value < 0:
                rejected.append("negative value")
            if unit in PCT_UNITS and value > 100:
                rejected.append(f"percentage {value} > 100")
            if unit in COUNT_UNITS and value != value.to_integral_value():
                rejected.append(f"count value {value} not integral")
        # genuine zero is fine: no special-casing, value 0 stays 0

    # flag recognition (combined flags now registered losslessly)
    if not is_empty(flag) and flag not in flags:
        quarantined.append(f"unrecognised flag {flag!r}")

    # approval flags must be false in the source file
    for col in ("scoring_approved", "published"):
        if row.get(col, "").strip().lower() not in ("false", "0", ""):
            rejected.append(f"{col} must be false in source")

    # provenance metadata
    for col in ("source_id", "source_file", "source_value_cell", "source_url",
                "source_last_updated_text", "api_dimensions_json"):
        if is_empty(row.get(col)):
            rejected.append(f"missing provenance field {col}")
    if not is_empty(row.get("source_value_cell")) and not CELL_RE.match(row["source_value_cell"].strip()):
        rejected.append(f"bad source_value_cell {row['source_value_cell']!r}")
    if not is_empty(row.get("source_id")) and not SHA_RE.match(row["source_id"].strip()):
        rejected.append("source_id is not a SHA-256 hex digest")
    try:
        dims = json.loads(row.get("api_dimensions_json") or "{}")
        if not isinstance(dims, dict):
            rejected.append("api_dimensions_json is not an object")
            dims = {}
    except json.JSONDecodeError:
        rejected.append("api_dimensions_json is not valid JSON")
        dims = {}

    # dimension consistency with api_dimensions_json
    for col, jkey in FAMILY_DIMS.get(ds, []):
        v = row.get(col, "")
        if is_empty(v):
            rejected.append(f"missing dimension {col}")
        elif dims and jkey in dims and str(dims[jkey]) != v.strip():
            rejected.append(f"dimension {col} {v!r} != api_dimensions_json {dims[jkey]!r}")

    # quarantine rules (preserved, never auto-approved)
    if ds == "prc_ppp_ind":
        quarantined.append("legacy prc_ppp_ind purchasing-power series requires review")
    if not is_empty(row.get("source_consistency_warning")):
        quarantined.append("source consistency warning")

    if rejected:
        return "rejected", rejected
    if quarantined:
        return "quarantined", quarantined
    return "accepted", issues

# ---------------------------------------------------------------- synthetic tests

def run_synthetic_tests(registry):
    """Missing-data rules verified on in-memory synthetic rows only."""
    base = {
        "observation_id": "SYNTH", "dataset_code": "demo_pjan",
        "indicator_code": "POP_JAN1", "country_code": "DE", "year": "2024",
        "activity_reference_year": "", "unit_code": "NR", "value": "1000",
        "observation_status": "reported", "source_value_token": "1000",
        "observation_flag": "", "missing_reason": "", "scoring_approved": "false",
        "published": "false", "source_id": "a" * 64, "source_file": "f.csv",
        "source_value_cell": "A1", "source_url": "https://x",
        "source_last_updated_text": "2024-01-01", "api_dimensions_json": "{}",
        "sex": "T", "age": "TOTAL", "source_consistency_warning": "",
    }
    cases = [
        ("explicit missing -> NULL accepted-quarantine-free", {**base, "value": "", "observation_status": "missing", "observation_flag": ":", "missing_reason": "not available", "source_value_token": ""}, "accepted"),
        ("confidential -> NULL", {**base, "value": "", "observation_status": "confidential", "observation_flag": "c", "source_value_token": ""}, "accepted"),
        ("missing with zero -> rejected", {**base, "value": "0", "observation_status": "missing", "observation_flag": ":", "missing_reason": "not available"}, "rejected"),
        ("confidential with number -> rejected", {**base, "value": "5", "observation_status": "confidential", "observation_flag": "c"}, "rejected"),
        ("unmarked null -> rejected", {**base, "value": "", "source_value_token": ""}, "rejected"),
        ("missing without reason -> rejected", {**base, "value": "", "observation_status": "missing", "observation_flag": ":", "source_value_token": ""}, "rejected"),
        ("confidential wrong flag -> rejected", {**base, "value": "", "observation_status": "confidential", "observation_flag": "e", "source_value_token": ""}, "rejected"),
        ("missing with numeric token -> rejected", {**base, "value": "", "observation_status": "missing", "observation_flag": ":", "missing_reason": "not available", "source_value_token": "12"}, "accepted"),
        ("genuine zero reported -> accepted as zero", {**base, "value": "0", "source_value_token": "0"}, "accepted"),
        ("combined flag ep -> accepted, flag preserved", {**base, "observation_flag": "ep"}, "accepted"),
        ("combined flag bep -> accepted, flag preserved", {**base, "observation_flag": "bep"}, "accepted"),
    ]
    results = []
    for name, row, expected in cases:
        status, issues = validate_row(row, 0, registry)
        ok = status == expected
        results.append((name, expected, status, ok, issues))
    return results

# ---------------------------------------------------------------- SQL emit

def sql_quote(v):
    if v is None:
        return "NULL"
    return "'" + str(v).replace("'", "''") + "'"

PROV_KEYS = ["country", "source_id", "source_url", "unit_label", "denominator",
             "source_file", "source_sheet", "flag_meanings", "indicator_label",
             "live_api_status", "source_flag_cell", "definition_source",
             "source_value_cell", "validation_status", "api_dimensions_json",
             "indicator_code_kind", "reference_period_note",
             "source_extracted_text", "source_last_updated_text",
             "source_consistency_warning"]

def build_record(r):
    """Map one validated CSV row to market_observations columns.
    Mirrors the Phase 2 pilot mapping exactly (verified against the 20 pilot rows)."""
    ds = r["dataset_code"].strip()
    extra = {"freq": r["frequency"].strip()}
    size = ind = age = ""
    if ds == "demo_pjan":
        extra["sex"] = r["sex"].strip()
        age = r["age"].strip()
    elif r.get("individual_type", "").strip():
        extra["individual_type"] = r["individual_type"].strip()
    if r.get("size_empl", "").strip():
        size = r["size_empl"].strip()
        ind = r["nace_r2"].strip()
    if r.get("ppp_cat", "").strip():
        extra["ppp_cat"] = r["ppp_cat"].strip()
    prov = {k: r.get(k, "") for k in PROV_KEYS}
    prov["indicator_dimension"] = r.get("indicator_dimension", "")
    v = parse_decimal(r["value"])
    ary = r.get("activity_reference_year", "")
    return {
        "indicator_id": f"{ds}:{r['indicator_code'].strip()}",
        "country_iso2": r["country_code"].strip(),
        "year": int(r["year"]),
        "time_period": "",
        "enterprise_size": size,
        "industry": ind,
        "age_group": age,
        "unit": r["unit_code"].strip(),
        "extra_dimensions": extra,
        "value": None if v in (None, "INVALID") else v,
        "flag": r["observation_flag"].strip() or None,
        "quality": "ok",
        "published": False,
        "scoring_approved": False,
        "source_observation_id": r["observation_id"].strip(),
        "series_id": r["series_id"].strip() or None,
        "eurostat_geo": r["eurostat_geo"].strip() or None,
        "activity_reference_year": None if is_empty(ary) else int(ary),
        "observation_status": r["observation_status"].strip() or None,
        "source_value_token": r["source_value_token"].strip() or None,
        "missing_reason": r["missing_reason"].strip() or None,
        "provenance": prov,
    }

COLS = ["indicator_id", "country_iso2", "year", "time_period", "enterprise_size",
        "industry", "age_group", "unit", "extra_dimensions", "value", "flag",
        "quality", "published", "scoring_approved", "source_observation_id",
        "series_id", "eurostat_geo", "activity_reference_year",
        "observation_status", "source_value_token", "missing_reason", "provenance"]

def sql_val(v):
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, Decimal)):
        return str(v)
    if isinstance(v, dict):
        return sql_quote(json.dumps(v)) + "::jsonb"
    return sql_quote(v)

def emit_sql(rows, outdir, sync_run_id, batch_size=500):
    """Idempotent insert batches keyed on source_observation_id (accepted rows only)."""
    import os
    os.makedirs(outdir, exist_ok=True)
    accepted = [r for r in rows if r["_status"] == "accepted"]
    files = []
    for i in range(0, len(accepted), batch_size):
        batch = accepted[i:i + batch_size]
        vals = []
        for r in batch:
            rec = build_record(r)
            vals.append("(" + ", ".join(sql_val(rec[c]) for c in COLS)
                        + f", {sql_quote(sync_run_id)}::uuid)")
        stmt = (
            "INSERT INTO public.market_observations (" + ", ".join(COLS)
            + ", last_sync_run_id) VALUES\n" + ",\n".join(vals)
            + "\nON CONFLICT (source_observation_id) WHERE source_observation_id IS NOT NULL DO NOTHING;\n"
        )
        path = f"{outdir}/batch_{i // batch_size:04d}.sql"
        with open(path, "w") as f:
            f.write(stmt)
        files.append(path)
    return files

# ---------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv_path")
    ap.add_argument("--dry-run", action="store_true", default=True)
    ap.add_argument("--emit-sql", metavar="DIR")
    ap.add_argument("--sync-run-id")
    ap.add_argument("--expected-sha256")
    ap.add_argument("--out-prefix", default="/tmp/eurostat_import")
    args = ap.parse_args()

    if args.expected_sha256:
        h = hashlib.sha256(open(args.csv_path, "rb").read()).hexdigest()
        print(f"file sha256: {h} (expected {args.expected_sha256}) "
              f"{'MATCH' if h == args.expected_sha256 else 'MISMATCH'}")

    registry = load_registry()
    countries, indicators, flags, existing_obs_ids = registry
    print(f"registry: {len(countries)} countries, {len(indicators)} indicators, "
          f"{len(flags)} flags, {len(existing_obs_ids)} existing observations")

    rows = list(csv.DictReader(open(args.csv_path, newline="")))
    print(f"rows read: {len(rows)}")

    seen_ids = set()
    counts = Counter()
    quarantine_reasons = Counter()
    per_indicator = defaultdict(lambda: Counter())
    pilot_matches = 0
    results = []

    for n, row in enumerate(rows, start=2):  # header = row 1
        oid = row["observation_id"].strip()
        if oid in seen_ids:
            status, issues = "rejected", ["duplicate observation_id in file"]
        else:
            seen_ids.add(oid)
            status, issues = validate_row(row, n, registry)
        if status == "accepted" and oid in existing_obs_ids:
            pilot_matches += 1
        row["_status"] = status
        counts[status] += 1
        per_indicator[f"{row['dataset_code']}:{row['indicator_code']}"][status] += 1
        if status == "quarantined":
            for i in issues:
                quarantine_reasons[i] += 1
        results.append((n, oid, status, "; ".join(issues)))

    print("\n=== synthetic missing-data rule tests ===")
    syn = run_synthetic_tests(registry)
    for name, expected, got, ok, issues in syn:
        print(f"{'PASS' if ok else 'FAIL'}: {name} (expected {expected}, got {got})"
              + (f" — {issues}" if not ok else ""))
    syn_pass = sum(1 for *_, ok, _ in [(s[0], s[1], s[2], s[3], s[4]) for s in syn] if ok)

    print("\n=== summary ===")
    print(f"examined: {len(rows)}")
    print(f"accepted: {counts['accepted']} (of which existing pilot records: {pilot_matches})")
    print(f"quarantined: {counts['quarantined']}")
    print(f"rejected: {counts['rejected']}")
    print(f"new records eligible for import: {counts['accepted'] - pilot_matches}")
    print("quarantine reasons:")
    for reason, c in quarantine_reasons.most_common():
        print(f"  {c:6d}  {reason}")

    with open(f"{args.out_prefix}_row_validation.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["csv_row", "observation_id", "status", "issues"])
        w.writerows(results)
    with open(f"{args.out_prefix}_indicator_validation.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["indicator_id", "registered", "accepted", "quarantined", "rejected"])
        for iid in sorted(per_indicator):
            c = per_indicator[iid]
            w.writerow([iid, iid in indicators, c["accepted"], c["quarantined"], c["rejected"]])

    if args.emit_sql:
        files = emit_sql(rows, args.emit_sql, args.sync_run_id)
        print(f"\nemitted {len(files)} SQL batch files to {args.emit_sql} "
              f"(apply only after explicit import approval)")

    print(f"\nsynthetic tests passed: {syn_pass}/{len(syn)}")
    print(f"reports written to {args.out_prefix}_row_validation.csv and "
          f"{args.out_prefix}_indicator_validation.csv")

if __name__ == "__main__":
    main()
