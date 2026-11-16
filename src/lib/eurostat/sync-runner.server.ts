// Scheduled read-only Eurostat check. Writes ONLY to sync_runs, sync_errors and
// eurostat_change_review. Never inserts, updates or deletes market_observations.
import { buildQuery, compareDataset, type JsonStat, type StoredObservation } from "./sync-core";

const API = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/";
type Admin = typeof import("@/integrations/supabase/client.server").supabaseAdmin;

export async function fetchWithRetry(url: string, fetcher: typeof fetch = fetch, attempts = 3): Promise<JsonStat> {
  let last = "";
  for (let i = 0; i < attempts; i++) {
    try {
      const r = await fetcher(url, { signal: AbortSignal.timeout(60_000) });
      const body = await r.text();
      if (r.ok) {
        const j = JSON.parse(body);
        if (j && Array.isArray(j.id) && j.dimension) return j as JsonStat;
        last = `Invalid JSON-stat payload: ${body.slice(0, 200)}`;
      } else {
        last = `HTTP ${r.status}: ${body.slice(0, 200)}`;
        if (r.status >= 400 && r.status < 500 && r.status !== 429) break; // not retryable
      }
    } catch (e) {
      last = e instanceof Error ? e.message : String(e);
    }
    if (i < attempts - 1) await new Promise((res) => setTimeout(res, 2000 * (i + 1)));
  }
  throw new Error(last || "Eurostat request failed");
}

async function loadStored(db: Admin, datasets?: string[]): Promise<Map<string, StoredObservation[]>> {
  const { data: inds, error: ie } = await db.from("indicators").select("id,dataset_code");
  if (ie) throw ie;
  const wanted = inds!.filter((i) => !datasets || datasets.includes(i.dataset_code));
  const dsOf = new Map(wanted.map((i) => [i.id, i.dataset_code]));
  const out = new Map<string, StoredObservation[]>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db
      .from("market_observations")
      .select("id,indicator_id,country_iso2,year,unit,value,flag,provenance")
      .in("indicator_id", [...dsOf.keys()])
      .order("id").range(from, from + 999);
    if (error) throw error;
    for (const r of data ?? []) {
      const prov = (r.provenance ?? {}) as Record<string, unknown>;
      const raw = typeof prov["api_dimensions_json"] === "string" ? JSON.parse(prov["api_dimensions_json"] as string) : {};
      const ds = dsOf.get(r.indicator_id)!;
      if (!out.has(ds)) out.set(ds, []);
      out.get(ds)!.push({ id: r.id, indicator_id: r.indicator_id, country_iso2: r.country_iso2, year: r.year,
        unit: r.unit, value: r.value as unknown as string | null, flag: r.flag, api_dimensions: raw });
    }
    if (!data || data.length < 1000) break;
  }
  return out;
}

export type RunSummary = { dataset: string; run_id: string; status: string; examined: number; matched: number; changes: number; errors: number };

export async function runEurostatCheck(db: Admin, opts: { datasets?: string[] | undefined; fetcher?: typeof fetch | undefined } = {}): Promise<RunSummary[]> {
  const { data: dsRows, error } = await db.from("eurostat_datasets").select("code,active").eq("active", true);
  if (error) throw error;
  // Close runs left 'running' by an interrupted invocation (data is never touched).
  await db.from("sync_runs").update({ status: "failed", finished_at: new Date().toISOString(), notes: "Interrupted read-only check; no data changed." })
    .eq("status", "running").eq("dry_run", true).lt("started_at", new Date(Date.now() - 3600_000).toISOString());
  const stored = await loadStored(db, opts.datasets);
  const { data: countries } = await db.from("eu_countries").select("iso2");
  const eu = new Set((countries ?? []).map((c) => c.iso2));
  const out: RunSummary[] = [];

  for (const { code } of dsRows!) {
    if (opts.datasets && !opts.datasets.includes(code)) continue;
    const obs = stored.get(code) ?? [];
    if (obs.length === 0) continue; // nothing stored to verify (e.g. quarantined legacy series)
    const url = API + code + "?" + new URLSearchParams(buildQuery(obs)).toString();
    const { data: run, error: re } = await db.from("sync_runs").insert({
      dataset_code: code, source: "api", source_reference: url.slice(0, 2000), status: "running", dry_run: true,
      notes: "Scheduled read-only check (Phase 5D); changes staged for review, never applied",
    }).select("id").single();
    if (re) throw re;
    const runId = run.id;
    const errs: { severity: string; message: string; row_ref?: string }[] = [];
    let summary: RunSummary = { dataset: code, run_id: runId, status: "failed", examined: obs.length, matched: 0, changes: 0, errors: 0 };
    try {
      const live = await fetchWithRetry(url, opts.fetcher);
      const res = compareDataset(obs.filter((o) => eu.has(o.country_iso2) || (errs.push({ severity: "error", message: "Country not registered", row_ref: String(o.id) }), false)), live);
      res.errors.forEach((e) => errs.push({ severity: "error", ...e }));

      // Stage changes: refresh existing pending rows, insert new ones, supersede pending rows no longer detected.
      const { data: pending } = await db.from("eurostat_change_review").select("id,change_key,times_detected")
        .eq("dataset_code", code).eq("review_status", "pending");
      const byKey = new Map((pending ?? []).map((p) => [p.change_key, p]));
      const now = new Date().toISOString();
      const fresh = res.changes.filter((c) => !byKey.has(c.change_key));
      for (const c of res.changes) {
        const p = byKey.get(c.change_key);
        if (p) await db.from("eurostat_change_review").update({ last_detected_at: now, times_detected: p.times_detected + 1, sync_run_id: runId }).eq("id", p.id);
      }
      for (let i = 0; i < fresh.length; i += 500) {
        const { error: ce } = await db.from("eurostat_change_review").insert(fresh.slice(i, i + 500).map((c) => ({
          ...c, sync_run_id: runId, dataset_code: code, eurostat_updated_at: live.updated ?? null,
          stored_value: c.stored_value === null ? null : Number(c.stored_value),
          live_value: c.live_value === null ? null : Number(c.live_value),
        })));
        if (ce) throw ce;
      }
      const detected = new Set(res.changes.map((c) => c.change_key));
      const gone = (pending ?? []).filter((p) => !detected.has(p.change_key)).map((p) => p.id);
      if (gone.length) await db.from("eurostat_change_review").update({ review_status: "superseded" }).in("id", gone);

      const counts = (t: string) => res.changes.filter((c) => c.change_type === t).length;
      summary = { ...summary, status: errs.length ? "partial" : "succeeded", matched: res.matched, changes: res.changes.length, errors: errs.length };
      await db.from("sync_runs").update({
        status: summary.status as "succeeded" | "partial", finished_at: new Date().toISOString(),
        rows_read: res.examined, rows_unchanged: res.matched, rows_inserted: 0, rows_updated: 0, rows_rejected: errs.length,
        notes: `Scheduled read-only check. Eurostat updated ${live.updated ?? "?"}. Staged: new=${counts("new")}, revised_value=${counts("revised_value")}, revised_flag=${counts("revised_flag")}, revised_value_and_flag=${counts("revised_value_and_flag")}, missing_from_api=${counts("missing_from_api")}. Awaiting approval: ${res.changes.length}. Nothing applied.`,
      }).eq("id", runId);
    } catch (e) {
      // API unavailable or staging failed: keep stored data untouched, record failure.
      errs.push({ severity: "fatal", message: e instanceof Error ? e.message : String(e) });
      summary = { ...summary, status: "failed", errors: errs.length };
      await db.from("sync_runs").update({ status: "failed", finished_at: new Date().toISOString(),
        notes: "Eurostat unavailable or check failed; stored observations retained unchanged." }).eq("id", runId);
    }
    if (errs.length) await db.from("sync_errors").insert(errs.slice(0, 500).map((e) => ({ ...e, sync_run_id: runId })));
    out.push(summary);
  }
  return out;
}
