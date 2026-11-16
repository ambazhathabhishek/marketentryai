// Smart prefill: deterministic rules deciding which official Eurostat proxy may be
// offered for which scoring criterion. Pure code, no AI, no imputation.
import type { BusinessModel, DataPoint, Profile } from "@/lib/me/model";
import type { PreviewIndicator } from "./preview-config";

export const PREFILL_MAP: Record<BusinessModel, Record<string, string>> = {
  B2B: { "isoc_cicce_use:E_CC": "digital_adoption" },
  B2C: { "isoc_ci_ifp_iu:I_IU3": "digital_adoption", "isoc_ec_ibgs:I_BAPP2": "subscription_demand" },
  // Hybrid: digital adoption has competing B2B/B2C proxies, so only subscription demand is offered.
  Hybrid: { "isoc_ec_ibgs:I_BAPP2": "subscription_demand" },
};

const FIN = /\b(fin ?tech|financ|bank|insur|payment|lending|wealth)/i;
const NARROW_B2C = ["Students", "Young professionals"];

export type PrefillDecision = { criterionId: string } | { criterionId: null; reason: string };

export function prefillTarget(indicatorId: string, model: BusinessModel, profile: Profile, criteriaIds: string[]): PrefillDecision {
  const cid = PREFILL_MAP[model][indicatorId];
  if (!cid) return { criterionId: null, reason: "Context only — not used for prefill." };
  if (!criteriaIds.includes(cid)) return { criterionId: null, reason: "This criterion is not in your framework." };
  const segs = profile.targetSegments ?? [];
  if (indicatorId === "isoc_cicce_use:E_CC") {
    if (segs.includes("Microbusinesses")) return { criterionId: null, reason: "Covers enterprises with 10+ employees only; your target includes microbusinesses." };
    if (FIN.test(`${profile.category} ${profile.product}`)) return { criterionId: null, reason: "Excludes the financial sector, which matches your product category." };
  }
  if (indicatorId.startsWith("isoc_ci_ifp_iu") || indicatorId.startsWith("isoc_ec_ibgs")) {
    if (segs.length > 0 && segs.every((s) => NARROW_B2C.includes(s)))
      return { criterionId: null, reason: "Covers all individuals; your target is a narrower age group." };
  }
  return { criterionId: cid };
}

export type OfficialSnapshot = { indicator: string; value: number; year: number; flag: string | null; flagLabel: string | null };

export function prefillPoint(ind: PreviewIndicator, v: OfficialSnapshot): DataPoint {
  const warn = v.flag ? ` Flag ${v.flag}: ${v.flagLabel ?? v.flag}.` : "";
  return {
    value: v.value,
    source: `Eurostat proxy — ${ind.id}`,
    year: String(v.year),
    notes: `Eurostat proxy, not verified product demand. ${ind.coverage}.${warn}`.slice(0, 500),
    origin: "public",
    guided: undefined,
    official: v,
  };
}
