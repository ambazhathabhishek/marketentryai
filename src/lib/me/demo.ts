// Fictional Stockgro sample. Official figures come only from the Eurostat bundle passed in;
// commercial inputs are labelled illustrative demo assumptions.
import { applyGenerated, generateCountry, type AssessmentBundle } from "./generate";
import { defaultChecks, initialState, templateFor, type AppState, type DataPoint } from "./model";

export const DEMO_COUNTRIES = ["DE", "FR", "NL"];
export const DEMO_DISCLOSURE = "Stockgro is a fictional company created to demonstrate MarketEntry AI. Market statistics are sourced from Eurostat where available. Commercial assumptions and scenario scores are illustrative and can be adjusted.";
/** Fictional, identical across countries, so they never differentiate markets on their own. */
export const DEMO_COSTS = { cac: 1500, entry_cost: 150000 } as const;

const demoPoint = (value: number, what: string): DataPoint => ({
  value, source: "DEMO — fictional assumption", year: "", notes: `Fictional demo ${what}, same for every country.`, origin: "assumption",
  generated: { kind: "illustrative", value, basis: `Fictional demo assumption (${what}) — not research. Replace with your own estimate.` },
});

export function demoBase(): AppState {
  const s = initialState();
  return {
    ...s,
    profile: { ...s.profile, companyName: "Stockgro (fictional demo)", product: "B2B inventory management and demand forecasting SaaS.", businessModel: "B2B",
      category: "Productivity", stage: "Early-stage", objective: "Customer Growth", budget: "250000", acv: "6000",
      targetSegments: ["SMEs"], targetCustomers: "Small and medium-sized enterprises (10–249 employees)" },
    countries: DEMO_COUNTRIES, criteriaModel: "B2B", criteria: templateFor("B2B"),
    feasibility: Object.fromEntries(DEMO_COUNTRIES.map((k) => [k, defaultChecks()])),
    genAssumptions: { sectorShare: 20, penetration: 1, consumerShare: null },
  };
}

export function buildDemo(bundles: Record<string, AssessmentBundle>): AppState {
  const base = demoBase();
  const gen = Object.fromEntries(base.countries.map((k) => {
    const pts = generateCountry(k, base.criteria, base.profile, base.criteriaModel, bundles[k], base.genAssumptions);
    pts["cac"] = demoPoint(DEMO_COSTS.cac, "customer acquisition cost €1,500");
    pts["entry_cost"] = demoPoint(DEMO_COSTS.entry_cost, "market-entry cost €150,000");
    return [k, pts];
  }));
  return applyGenerated(base, gen, true);
}
