import { normalizeWeights, templateFor, type Criterion, type Profile } from "./model";

/**
 * Rule-based recommended weights. Deterministic, no AI.
 * 1. Start from the business-model template weights.
 * 2. Multiply criterion weights by documented factors for objective, stage and category.
 * 3. Normalize to exactly 100% (largest-remainder rounding).
 * These are strategic heuristics, not empirically validated optimal values.
 */
type Rule = { when: string; factors: Record<string, number>; why: string };

const ADDR = ["addressable_business", "addressable_consumers"];
const f = (ids: string[], x: number) => Object.fromEntries(ids.map((i) => [i, x]));

const OBJECTIVE: Record<string, Rule> = {
  "Customer Growth": { when: "Objective: Customer Growth", factors: { ...f(ADDR, 1.3), cac: 1.2, digital_adoption: 1.1 }, why: "more emphasis on market size and how easily you can win customers" },
  "Revenue Growth": { when: "Objective: Revenue Growth", factors: { revenue_potential: 1.35, purchasing_power: 1.25, subscription_demand: 1.15 }, why: "more emphasis on revenue and willingness to pay" },
  "Low-Cost Entry": { when: "Objective: Low-Cost Entry", factors: { cac: 1.3, entry_cost: 1.4, localization: 1.15 }, why: "more emphasis on acquisition and entry costs" },
  "Strategic Positioning": { when: "Objective: Strategic Positioning", factors: { strategic_fit: 1.4, competition: 1.2 }, why: "more emphasis on strategic fit and competitive position" },
};
const STAGE: Record<string, Rule> = {
  "Early-stage": { when: "Stage: Early-stage", factors: { entry_cost: 1.2, cac: 1.15, localization: 1.1 }, why: "limited resources make costs and effort weigh more" },
  "Growth-stage": { when: "Stage: Growth-stage", factors: { revenue_potential: 1.1, ...f(ADDR, 1.05) }, why: "scaling favours larger revenue pools" },
  Established: { when: "Stage: Established", factors: { strategic_fit: 1.1, ...f(ADDR, 1.1) }, why: "established firms can pursue larger, strategic markets" },
};
const CATEGORY: Record<string, Rule> = {
  Fintech: { when: "Category: Fintech", factors: { regulatory: 1.3 }, why: "financial services are heavily regulated" },
  "Healthcare SaaS": { when: "Category: Healthcare SaaS", factors: { regulatory: 1.3, localization: 1.1 }, why: "health data and medical rules vary by country" },
  Cybersecurity: { when: "Category: Cybersecurity", factors: { regulatory: 1.2, strategic_fit: 1.1 }, why: "certifications and trust matter" },
  HRTech: { when: "Category: HRTech", factors: { regulatory: 1.15, localization: 1.15 }, why: "labour law and payroll rules are local" },
  SalesTech: { when: "Category: SalesTech", factors: { competition: 1.15, cac: 1.1 }, why: "crowded categories make competition and CAC decisive" },
  MarTech: { when: "Category: MarTech", factors: { competition: 1.15, cac: 1.1 }, why: "crowded categories make competition and CAC decisive" },
  Productivity: { when: "Category: Productivity", factors: { digital_adoption: 1.15, subscription_demand: 1.1 }, why: "adoption depends on digital maturity" },
};

export const REGULATED = ["Fintech", "Healthcare SaaS", "Cybersecurity"];

export interface Recommendation {
  criteria: Criterion[];
  reasons: Record<string, string[]>;
  applied: string[];
}

export function recommend(profile: Profile, current: Criterion[]): Recommendation {
  const template = templateFor(profile.businessModel);
  // keep the user's custom criteria at their current weight, template criteria use template weight
  const base: Criterion[] = [
    ...template,
    ...current.filter((c) => c.custom),
  ];
  const rules = [OBJECTIVE[profile.objective], STAGE[profile.stage], CATEGORY[profile.category]].filter((r): r is Rule => !!r);
  const reasons: Record<string, string[]> = {};
  const scaled = base.map((c) => {
    let w = c.weight;
    for (const r of rules) {
      const x = r.factors[c.id];
      if (x) { w *= x; (reasons[c.id] ??= []).push(`${r.when} → ×${x}`); }
    }
    return { ...c, weight: w };
  });
  return { criteria: normalizeWeights(scaled), reasons, applied: rules.map((r) => `${r.when}: ${r.why}`) };
}

export const sameWeights = (a: Criterion[], b: Criterion[]) =>
  a.length === b.length && a.every((c) => b.find((x) => x.id === c.id)?.weight === c.weight);
