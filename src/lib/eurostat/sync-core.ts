// Pure, deterministic comparison of stored Eurostat observations against a live
// JSON-stat 2.0 response. Read-only: produces staged change candidates, never writes.

/** Verified Phase 5B mapping: stored historical key -> current API key. */
export const API_DIMENSION_RENAMES: Record<string, string> = { size_empl: "size_emp" };

export type StoredObservation = {
  id: number;
  indicator_id: string;
  country_iso2: string;
  year: number;
  unit: string;
  value: string | number | null;
  flag: string | null;
  api_dimensions: Record<string, string>; // stored historical keys, excluding time
};

export type JsonStat = {
  id: string[];
  size: number[];
  dimension: Record<string, { category: { index: Record<string, number> } }>;
  value: Record<string, number | null> | (number | null)[];
  status?: Record<string, string> | string[];
  updated?: string;
};

export type ChangeType =
  | "new"
  | "revised_value"
  | "revised_flag"
  | "revised_value_and_flag"
  | "missing_from_api";

export type ChangeCandidate = {
  change_type: ChangeType;
  observation_id: number | null;
  indicator_id: string;
  country_iso2: string;
  year: number;
  api_dimensions: Record<string, string>;
  stored_value: string | null;
  stored_flag: string | null;
  live_value: string | null;
  live_flag: string | null;
  change_key: string;
};

export type CompareResult = {
  examined: number;
  matched: number;
  changes: ChangeCandidate[];
  errors: { message: string; row_ref?: string }[];
};

export function toApiDims(stored: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(stored)) out[API_DIMENSION_RENAMES[k] ?? k] = v;
  return out;
}

/** Normalise a numeric token for exact source-precision comparison (no float maths). */
export function normNum(v: string | number | null | undefined): string | null {
  if (v === null || v === undefined || v === "") return null;
  let s = String(v).trim();
  if (!/^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(s)) return s;
  if (/[eE]/.test(s)) s = Number(s).toString();
  if (s.includes(".")) s = s.replace(/0+$/, "").replace(/\.$/, "");
  if (s === "-0") s = "0";
  return s;
}

const normFlag = (f: string | null | undefined) => (f && f.trim() !== "" ? f.trim() : null);

function seriesKey(indicator: string, dims: Record<string, string>) {
  return indicator + "|" + Object.keys(dims).sort().map((k) => `${k}=${dims[k]}`).join(",");
}

/** Build the query parameters for one dataset (filters on every stored dimension value). */
export function buildQuery(stored: StoredObservation[]): [string, string][] {
  const params: [string, string][] = [["format", "JSON"], ["lang", "EN"]];
  const vals = new Map<string, Set<string>>();
  for (const o of stored)
    for (const [k, v] of Object.entries(toApiDims(o.api_dimensions))) {
      if (!vals.has(k)) vals.set(k, new Set());
      vals.get(k)!.add(v);
    }
  for (const k of [...vals.keys()].sort()) for (const v of [...vals.get(k)!].sort()) params.push([k, v]);
  const minYear = Math.min(...stored.map((o) => o.year));
  params.push(["sinceTimePeriod", String(minYear)]);
  return params;
}

export function compareDataset(stored: StoredObservation[], live: JsonStat): CompareResult {
  const res: CompareResult = { examined: 0, matched: 0, changes: [], errors: [] };
  const ids = live.id;
  if (!Array.isArray(ids) || !ids.includes("time")) {
    res.errors.push({ message: "Live response has no dimension list" });
    return res;
  }
  const idx = (k: string) => live.dimension[k]?.category?.index ?? {};
  const get = (arr: JsonStat["value"] | JsonStat["status"], p: number) =>
    arr === undefined ? undefined : Array.isArray(arr) ? arr[p] : (arr as Record<string, unknown>)[String(p)];
  const pos = (dims: Record<string, string>): number | null => {
    let p = 0;
    for (let i = 0; i < ids.length; i++) {
      const k = ids[i] as string;
      const v = dims[k];
      const j = v === undefined ? undefined : idx(k)[v];
      if (j === undefined) return null;
      p = p * (live.size[i] ?? 0) + j;
    }
    return p;
  };

  const seen = new Set<string>();
  const series = new Map<string, { o: StoredObservation; years: Set<number> }>();

  for (const o of stored) {
    res.examined++;
    const dims: Record<string, string> = { ...toApiDims(o.api_dimensions), time: String(o.year) };
    const dupKey = seriesKey(o.indicator_id, dims);
    if (seen.has(dupKey)) {
      res.errors.push({ message: "Duplicate stored observation for one dimension combination", row_ref: String(o.id) });
      continue;
    }
    seen.add(dupKey);
    const keys = Object.keys(dims).sort().join(",");
    if (keys !== [...ids].sort().join(",")) {
      res.errors.push({ message: `Dimension mismatch: stored [${keys}] vs live [${[...ids].sort().join(",")}]`, row_ref: String(o.id) });
      continue;
    }
    if (dims["unit"] !== undefined && dims["unit"] !== o.unit) {
      res.errors.push({ message: `Unit mismatch: column ${o.unit} vs dimension ${dims["unit"]}`, row_ref: String(o.id) });
      continue;
    }
    if (dims["geo"] !== o.country_iso2 && !(o.country_iso2 === "GR" && dims["geo"] === "EL")) {
      res.errors.push({ message: `Country mismatch: ${o.country_iso2} vs geo ${dims["geo"]}`, row_ref: String(o.id) });
      continue;
    }
    const sk = seriesKey(o.indicator_id, toApiDims(o.api_dimensions));
    if (!series.has(sk)) series.set(sk, { o, years: new Set() });
    series.get(sk)!.years.add(o.year);

    const p = pos(dims);
    const lv = p === null ? undefined : get(live.value, p);
    const lf = normFlag(p === null ? null : (get(live.status, p) as string | undefined));
    const sv = normNum(o.value);
    const sf = normFlag(o.flag);
    const base = {
      observation_id: o.id, indicator_id: o.indicator_id, country_iso2: o.country_iso2, year: o.year,
      api_dimensions: dims, stored_value: sv, stored_flag: sf,
    };
    if (lv === undefined || lv === null) {
      // Absent cell in a successful response. Report only; never delete.
      if (sv === null && lf !== null) { res.matched++; continue; } // still missing/confidential at source
      res.changes.push({ ...base, change_type: "missing_from_api", live_value: null, live_flag: lf,
        change_key: `${o.id}|missing_from_api||${lf ?? ""}` });
      continue;
    }
    const nv = normNum(lv as number);
    const valueSame = nv === sv;
    const flagSame = lf === sf;
    if (valueSame && flagSame) { res.matched++; continue; }
    const t: ChangeType = !valueSame && !flagSame ? "revised_value_and_flag" : !valueSame ? "revised_value" : "revised_flag";
    res.changes.push({ ...base, change_type: t, live_value: nv, live_flag: lf, change_key: `${o.id}|${t}|${nv}|${lf ?? ""}` });
  }

  // New observations: later/earlier years for series already stored (same indicator & dimensions).
  const times = Object.keys(idx("time"));
  for (const [sk, { o, years }] of series) {
    const dimsBase = toApiDims(o.api_dimensions);
    for (const t of times) {
      const y = Number(t);
      if (!Number.isInteger(y) || years.has(y)) continue;
      const dims = { ...dimsBase, time: t };
      const p = pos(dims);
      if (p === null) continue;
      const lv = get(live.value, p);
      const lf = normFlag(get(live.status, p) as string | undefined);
      if ((lv === undefined || lv === null) && lf === null) continue;
      const nv = lv === undefined || lv === null ? null : normNum(lv as number);
      res.changes.push({
        change_type: "new", observation_id: null, indicator_id: o.indicator_id, country_iso2: o.country_iso2,
        year: y, api_dimensions: dims, stored_value: null, stored_flag: null, live_value: nv, live_flag: lf,
        change_key: `${sk}|${y}|new|${nv ?? ""}|${lf ?? ""}`,
      });
    }
  }
  return res;
}
