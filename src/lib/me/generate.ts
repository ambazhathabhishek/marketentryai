// Preliminary-assessment generator. Pure, deterministic rules — no AI, no invented
// statistics. Each criterion gets an Eurostat value, a transparent scenario, a
// labelled illustrative assumption, or an explicit "Needs input".
import { PREFILL_MAP, prefillPoint, prefillTarget } from "@/lib/eurostat/prefill";
import { PREVIEW_INDICATORS } from "@/lib/eurostat/preview-config";
import type { AppState, Criterion, DataPoint, GenAssumptions, GenKind, Generated, Profile, BusinessModel } from "./model";

export const ENT_ID = "sbs_sc_ovw:ENT_NR";
export const ENT_YEARS = [2024];
export const ENT_BANDS = ["0-9", "10-19", "20-49", "50-249", "GE250"] as const;
export const ENT_BAND_DIMS = (b: string) => ({ freq: "A", indic_sbs: "ENT_NR", nace_r2: "B-S_X_O_S94", size_empl: b });
/** Profile segment → disjoint Eurostat size bands (persons employed). Union is taken, so bands never overlap. */
export const SEGMENT_BANDS: Record<string, string[]> = {
  Microbusinesses: ["0-9"], SMEs: ["10-19", "20-49", "50-249"], "Mid-market": ["50-249"], Enterprises: ["GE250"],
};

export type BundleValue = { id: string; value: number | null; year: number | null; flag: string | null; flagLabel: string | null };
export type AssessmentBundle = { values: BundleValue[]; bands: Record<string, { value: number; year: number; flag: string | null } | null> };

export const DEFAULT_ASSUMPTIONS = { sectorShare: 100, penetration: 1 } as const;
export const NEUTRAL_SCORE = 3;
const QUALITATIVE = ["competition", "regulatory", "localization", "strategic_fit"];

export const GEN_LABEL: Record<GenKind | "adjusted", string> = {
  official: "Official statistic", proxy: "Eurostat proxy", scenario: "Calculated scenario",
  illustrative: "Illustrative assumption", needs_input: "Needs input", adjusted: "Founder-adjusted",
};

export const isAdjusted = (p: DataPoint | undefined) => !!p?.generated && p.value !== p.generated.value;
export const genLabelKey = (p: DataPoint | undefined): GenKind | "adjusted" | null =>
  !p?.generated ? null : isAdjusted(p) ? "adjusted" : p.generated.kind;
/** A value the founder entered or changed (incl. previously accepted prefills) — never overwritten silently. */
export const isFounderValue = (p: DataPoint | undefined) => !!p && p.value !== null && (!p.generated || isAdjusted(p));
/** Sources written by the generator or demo — not an independent founder-supplied source. */
export const isAutoSource = (src: string) => { const t = src.trim(); return !t || t === "Calculated scenario" || t.startsWith("Eurostat") || t.startsWith("DEMO"); };
/**
 * Not verified evidence: unchanged scenario/illustrative suggestions, and any edited
 * (founder-adjusted) suggestion unless the founder attached their own source.
 * Editing a value never by itself makes it evidence-backed.
 */
export const isUnverifiedSuggestion = (p: DataPoint | undefined) =>
  !!p?.generated && p.value !== null &&
  (isAdjusted(p) ? isAutoSource(p.source) : p.generated.kind === "scenario" || p.generated.kind === "illustrative");

export function targetBands(profile: Profile): { bands: string[] } | { reason: string } {
  const segs = (profile.targetSegments ?? []).filter((s) => !s.startsWith("Individual") && !["Students", "Young professionals", "Families"].includes(s));
  if (!segs.length) return { reason: "No target company size selected in your profile; total enterprises are not your addressable customers." };
  const unknown = segs.filter((s) => !SEGMENT_BANDS[s]);
  if (unknown.length) return { reason: `Custom segment (${unknown.join(", ")}) can't be matched to Eurostat size bands.` };
  return { bands: ENT_BANDS.filter((b) => segs.some((s) => SEGMENT_BANDS[s]!.includes(b))) };
}

const gp = (kind: GenKind, value: number | null, basis: string, extra: Partial<DataPoint> = {}, g: Partial<Generated> = {}): DataPoint => ({
  value, source: extra.source ?? "", year: extra.year ?? "", notes: extra.notes ?? "",
  origin: kind === "official" || kind === "proxy" ? "public" : kind === "scenario" ? "estimate" : kind === "illustrative" ? "assumption" : undefined,
  guided: undefined, official: extra.official, generated: { kind, value, basis, ...g },
});
const need = (basis: string) => gp("needs_input", null, basis);
const fmtN = (n: number) => n.toLocaleString("en-GB");

function enterprises(bundle: AssessmentBundle | undefined, profile: Profile) {
  const t = targetBands(profile);
  if ("reason" in t) return { reason: t.reason };
  if (!bundle) return { reason: "No Eurostat coverage for this country." };
  const parts = t.bands.map((b) => [b, bundle.bands[b]] as const);
  const miss = parts.filter(([, v]) => !v).map(([b]) => b);
  if (miss.length) return { reason: `Eurostat enterprise count unavailable for size band(s) ${miss.join(", ")}.` };
  const flags = [...new Set(parts.map(([, v]) => v!.flag).filter(Boolean))];
  return { value: parts.reduce((s, [, v]) => s + v!.value, 0), year: parts[0]![1]!.year, bands: t.bands, flags };
}

export function generateCountry(k: string, criteria: Criterion[], profile: Profile, model: BusinessModel, bundle: AssessmentBundle | undefined, a: GenAssumptions | undefined): Record<string, DataPoint> {
  const out: Record<string, DataPoint> = {};
  const ids = criteria.map((c) => c.id);
  const val = (id: string) => bundle?.values.find((v) => v.id === id);
  const ent = enterprises(bundle, profile);
  for (const c of criteria) {
    const id = c.id;
    if (id === "digital_adoption" || id === "subscription_demand") {
      const indId = Object.entries(PREFILL_MAP[model]).find(([, cid]) => cid === id)?.[0];
      if (!indId) { out[id] = need(model === "Hybrid" && id === "digital_adoption" ? "B2B and B2C proxies measure different things; enter your own value." : "No compatible Eurostat proxy."); continue; }
      const d = prefillTarget(indId, model, profile, ids);
      if (d.criterionId === null) { out[id] = need(`Eurostat proxy not compatible: ${d.reason}`); continue; }
      const v = val(indId), ind = PREVIEW_INDICATORS.find((i) => i.id === indId)!;
      if (!bundle) { out[id] = need("No Eurostat coverage for this country."); continue; }
      if (!v || v.value === null || v.year === null) { out[id] = need(`Official data unavailable (${indId}).`); continue; }
      const p = prefillPoint(ind, { indicator: indId, value: v.value, year: v.year, flag: v.flag, flagLabel: v.flagLabel });
      out[id] = { ...p, generated: { kind: "proxy", value: v.value, basis: `${ind.label} — ${ind.coverage}. ${ind.roleNote}` } };
    } else if (id === "addressable_business") {
      if ("reason" in ent) { out[id] = need(ent.reason!); continue; }
      out[id] = gp("official", ent.value!, `Eurostat enterprises, size bands ${ent.bands!.join(" + ")} employees, all business-economy sectors (NACE B–S excl. O, S94). Not filtered by your industry.`,
        { source: `Eurostat — ${ENT_ID}`, year: String(ent.year), notes: `Sum of disjoint size bands ${ent.bands!.join(", ")}.${ent.flags!.length ? ` Flags: ${ent.flags!.join(", ")}.` : ""}` });
    } else if (id === "revenue_potential") {
      const acv = Number(profile.acv);
      if (!(acv > 0)) { out[id] = need("Add your annual contract value (ACV) in the company profile."); continue; }
      if ("reason" in ent) { out[id] = need(`Needs eligible enterprises: ${ent.reason}`); continue; }
      const sec = a?.sectorShare ?? DEFAULT_ASSUMPTIONS.sectorShare, pen = a?.penetration ?? DEFAULT_ASSUMPTIONS.penetration;
      const eligible = ent.value! * (sec / 100);
      const v = Math.round(eligible * acv * (pen / 100));
      out[id] = gp("scenario", v, "Scenario estimate, not a verified forecast.", { source: "Calculated scenario", year: String(ent.year), notes: "Eligible enterprises × ACV × penetration." }, {
        formula: `${fmtN(ent.value!)} enterprises × ${sec}% sector share × €${fmtN(acv)} ACV × ${pen}% penetration = €${fmtN(v)}`,
        assumptions: [
          `Target enterprises: Eurostat ${ENT_ID} ${ent.year}, bands ${ent.bands!.join(" + ")}`,
          `ACV €${fmtN(acv)} from your company profile`,
          a?.sectorShare != null ? `Sector share ${sec}% (your assumption)` : `Sector share ${sec}% — illustrative default (no industry filter)`,
          a?.penetration != null ? `Penetration ${pen}% (your assumption)` : `Penetration ${pen}% — illustrative default`,
        ],
      });
    } else if (id === "addressable_consumers") {
      const v = val("demo_pjan:POP_JAN1");
      if (!bundle || !v || v.value === null) { out[id] = need(bundle ? "Population data unavailable." : "No Eurostat coverage for this country."); continue; }
      if (a?.consumerShare == null) { out[id] = need(`Population ${fmtN(v.value)} (${v.year}) is context only. Set your target-population share to calculate a scenario.`); continue; }
      const n = Math.round(v.value * a.consumerShare / 100);
      out[id] = gp("scenario", n, "Scenario estimate from total population and your target share.", { source: "Calculated scenario", year: String(v.year), notes: "Population × target share." }, {
        formula: `${fmtN(v.value)} residents × ${a.consumerShare}% target share = ${fmtN(n)}`,
        assumptions: [`Population: Eurostat demo_pjan ${v.year}, all ages, both sexes${v.flag ? ` (flag ${v.flag})` : ""}`, `Target share ${a.consumerShare}% (your assumption)`],
      });
    } else if (QUALITATIVE.includes(id)) {
      out[id] = gp("illustrative", NEUTRAL_SCORE, "Neutral starting assumption, identical for every country — unverified, not research. Use the guided assessment to replace it.", { source: "", notes: "Illustrative neutral baseline (3/5)." });
    } else if (id === "purchasing_power") {
      out[id] = need("No compatible Eurostat indicator in EUR is available yet; enter a sourced value.");
    } else if (id === "cac" || id === "entry_cost") {
      out[id] = need("No country-specific benchmark available; enter your own estimate.");
    } else out[id] = need("No automatic source for this criterion.");
  }
  return out;
}

/** Merge generated points; founder values are kept unless overwrite is confirmed. */
export function applyGenerated(state: AppState, gen: Record<string, Record<string, DataPoint>>, overwrite: boolean): AppState {
  const data = { ...state.data };
  for (const [k, pts] of Object.entries(gen)) {
    const row = { ...(data[k] ?? {}) };
    for (const [cid, p] of Object.entries(pts)) if (overwrite || !isFounderValue(row[cid])) row[cid] = p;
    data[k] = row;
  }
  return { ...state, data };
}

export const countFounderValues = (state: AppState) =>
  state.countries.reduce((n, k) => n + state.criteria.filter((c) => isFounderValue(state.data[k]?.[c.id])).length, 0);

/** Same state with unverified (unchanged scenario/illustrative) values removed — used for the evidence-backed ranking. */
export function evidenceState(state: AppState): AppState {
  const data: AppState["data"] = {};
  for (const [k, row] of Object.entries(state.data))
    data[k] = Object.fromEntries(Object.entries(row).map(([cid, p]) => [cid, isUnverifiedSuggestion(p) ? { ...p, value: null } : p]));
  return { ...state, data };
}
export const hasProvisional = (state: AppState) =>
  state.countries.some((k) => state.criteria.some((c) => isUnverifiedSuggestion(state.data[k]?.[c.id])));
