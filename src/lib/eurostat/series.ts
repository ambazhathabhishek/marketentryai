// Pure exact-series selection shared by the preview and the assessment generator.
export type ObsRow = { indicator_id: string; country_iso2?: string; year: number; value: number | string | null; flag: string | null; provenance: unknown };
export type SeriesHit = { value: number; year: number; flag: string | null };

const dimsOf = (r: ObsRow): Record<string, string> => {
  const raw = (r.provenance as Record<string, unknown> | null)?.["api_dimensions_json"];
  const d = typeof raw === "string" ? (JSON.parse(raw) as Record<string, string>) : {};
  const { geo: _g, ...rest } = d;
  return rest;
};

/** Returns the first preferred year with a usable value for exactly these dimensions. Throws on ambiguity. */
export function pickSeries(rows: ObsRow[], indicatorId: string, dims: Record<string, string>, years: number[], excludedFlags: string[]): SeriesHit | null {
  const keys = Object.keys(dims);
  const eligible = rows.filter((r) => {
    if (r.indicator_id !== indicatorId || !years.includes(r.year)) return false;
    if (r.flag && excludedFlags.includes(r.flag)) return false;
    const rest = dimsOf(r);
    return Object.keys(rest).length === keys.length && keys.every((k) => rest[k] === dims[k]);
  });
  for (const y of years) {
    const hit = eligible.filter((r) => r.year === y);
    if (hit.length > 1) throw new Error(`Ambiguous series for ${indicatorId}`);
    const r = hit[0];
    if (r && r.value !== null) return { value: Number(r.value), year: r.year, flag: r.flag };
  }
  return null;
}
