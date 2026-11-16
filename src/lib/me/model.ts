export type BusinessModel = "B2B" | "B2C" | "Hybrid";
export type Unit = "percent" | "currency" | "count" | "score";
export type Direction = "higher" | "lower";

export interface Criterion {
  id: string;
  name: string;
  description: string;
  unit: Unit;
  direction: Direction;
  weight: number;
  custom?: boolean;
}

export interface DataPoint {
  value: number | null;
  source: string;
  year: string;
  notes: string;
  /** Optional evidence type; inferred from source when absent (older data). */
  origin?: Origin | undefined;
  guided?: GuidedAnswer | undefined;
  /** Original official Eurostat statistic, kept separately when a prefill was accepted. */
  official?: { indicator: string; value: number; year: number; flag: string | null; flagLabel: string | null } | undefined;
  /** Original suggestion from the preliminary-assessment generator; kept so it can be restored. */
  generated?: Generated | undefined;
}

export type GenKind = "official" | "proxy" | "scenario" | "illustrative" | "needs_input";
export interface Generated {
  kind: GenKind;
  value: number | null;
  basis: string; // where the value comes from, or why input is needed
  formula?: string | undefined;
  assumptions?: string[] | undefined;
}
export interface GenAssumptions {
  /** % of target-size enterprises in your sector; null = illustrative default. */
  sectorShare: number | null;
  /** % of eligible enterprises you could win; null = illustrative default. */
  penetration: number | null;
  /** % of resident population that is your target consumer; null = Needs input. */
  consumerShare: number | null;
}

export type Origin = "public" | "estimate" | "assumption";
export interface GuidedAnswer {
  answers: Record<string, number>; // question id -> 0 (no), 1 (partly), 2 (yes)
  override: number | null;
  justification: string;
}
export const originOf = (p: DataPoint): Origin | "missing" =>
  p.value === null ? "missing" : p.origin ?? (p.source.trim() ? "public" : "assumption");
export const ORIGIN_LABEL: Record<Origin | "missing", string> = {
  public: "Public statistic", estimate: "Company estimate", assumption: "User assumption", missing: "Not provided",
};

export type CheckStatus = "Verified" | "Unverified" | "Blocked";
export interface FeasibilityCheck {
  id: string;
  label: string;
  status: CheckStatus;
  note: string;
}

export interface Profile {
  companyName: string;
  product: string;
  businessModel: BusinessModel;
  category: string;
  targetCustomers: string;
  stage: string;
  homeCountry: string;
  objective: string;
  budget: string;
  acv: string;
  targetSegments: string[];
  targetCustom: string;
  subPrice: string;
  billing: "Monthly" | "Annual";
}

export interface AppState {
  profile: Profile;
  countries: string[];
  criteriaModel: BusinessModel;
  criteria: Criterion[];
  data: Record<string, Record<string, DataPoint>>;
  feasibility: Record<string, FeasibilityCheck[]>;
  illustrative: boolean;
  weightMode: "recommended" | "custom";
  genAssumptions?: GenAssumptions | undefined;
}

export const COUNTRIES: { code: string; name: string; eu: boolean }[] = [
  ["AT", "Austria"], ["BE", "Belgium"], ["BG", "Bulgaria"], ["HR", "Croatia"], ["CY", "Cyprus"],
  ["CZ", "Czechia"], ["DK", "Denmark"], ["EE", "Estonia"], ["FI", "Finland"], ["FR", "France"],
  ["DE", "Germany"], ["GR", "Greece"], ["HU", "Hungary"], ["IE", "Ireland"], ["IT", "Italy"],
  ["LV", "Latvia"], ["LT", "Lithuania"], ["LU", "Luxembourg"], ["MT", "Malta"], ["NL", "Netherlands"],
  ["PL", "Poland"], ["PT", "Portugal"], ["RO", "Romania"], ["SK", "Slovakia"], ["SI", "Slovenia"],
  ["ES", "Spain"], ["SE", "Sweden"],
].map(([code, name]) => ({ code: code!, name: name!, eu: true }))
  .concat(
    [["GB", "United Kingdom"], ["CH", "Switzerland"], ["NO", "Norway"], ["IS", "Iceland"], ["LI", "Liechtenstein"]]
      .map(([code, name]) => ({ code: code!, name: name!, eu: false })),
  );

export const countryName = (c: string) => COUNTRIES.find((x) => x.code === c)?.name ?? c;
export const flag = (c: string) =>
  String.fromCodePoint(...[...c.toUpperCase()].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));

const C = (id: string, name: string, description: string, unit: Unit, direction: Direction): Omit<Criterion, "weight"> => ({ id, name, description, unit, direction });

const LIB = {
  addressable_business: C("addressable_business", "Addressable business customers", "Number of companies in the country that match your target segment (size, industry). Higher is better.", "count", "higher"),
  addressable_consumers: C("addressable_consumers", "Addressable consumer population", "Number of consumers matching your target audience (e.g. online adults in the target age group). Higher is better.", "count", "higher"),
  digital_adoption: C("digital_adoption", "Digital adoption", "Share of the target segment already using cloud / SaaS or digital services (%). Higher is better.", "percent", "higher"),
  revenue_potential: C("revenue_potential", "Revenue potential", "Estimated annual revenue opportunity in EUR (e.g. addressable customers × expected ACV × realistic penetration). Higher is better.", "currency", "higher"),
  purchasing_power: C("purchasing_power", "Consumer purchasing power", "Average disposable income or GDP per capita (PPP) in EUR. Higher is better.", "currency", "higher"),
  subscription_demand: C("subscription_demand", "Subscription demand", "Share of consumers paying for at least one digital subscription (%). Higher is better.", "percent", "higher"),
  competition: C("competition", "Competitive favourability", "Your assessment of the competitive landscape, 1 = saturated / strong incumbents, 5 = open market with weak competition.", "score", "higher"),
  cac: C("cac", "Customer acquisition cost", "Estimated cost to acquire one customer in EUR. Lower is better.", "currency", "lower"),
  regulatory: C("regulatory", "Regulatory & operational ease", "Your assessment of regulatory and operational burden, 1 = very burdensome, 5 = straightforward.", "score", "higher"),
  localization: C("localization", "Localization ease", "Your assessment of language and localization effort, 1 = heavy effort, 5 = minimal effort.", "score", "higher"),
  entry_cost: C("entry_cost", "Market-entry cost", "Estimated first-year cost to enter (legal entity, hires, localization, marketing) in EUR. Lower is better.", "currency", "lower"),
  strategic_fit: C("strategic_fit", "Strategic fit", "Your assessment of fit with company strategy, partners and existing customers, 1 = poor, 5 = excellent.", "score", "higher"),
};
type K = keyof typeof LIB;

const TEMPLATES: Record<BusinessModel, [K, number][]> = {
  B2B: [["addressable_business", 15], ["digital_adoption", 12], ["revenue_potential", 18], ["competition", 12], ["cac", 12], ["regulatory", 10], ["entry_cost", 11], ["strategic_fit", 10]],
  B2C: [["addressable_consumers", 15], ["digital_adoption", 12], ["purchasing_power", 15], ["subscription_demand", 14], ["competition", 12], ["cac", 12], ["localization", 10], ["regulatory", 10]],
  Hybrid: [["addressable_business", 10], ["addressable_consumers", 10], ["digital_adoption", 10], ["revenue_potential", 12], ["purchasing_power", 8], ["subscription_demand", 8], ["competition", 10], ["cac", 10], ["localization", 6], ["regulatory", 8], ["entry_cost", 8]],
};

export const templateFor = (m: BusinessModel): Criterion[] => TEMPLATES[m].map(([k, w]) => ({ ...LIB[k], weight: w }));

export const DEFAULT_CHECKS = ["Regulatory compliance (e.g. GDPR, sector rules)", "Language / localization", "Product compatibility", "Operational requirements (entity, tax, payroll)", "Required licenses or approvals"];
export const defaultChecks = (): FeasibilityCheck[] =>
  DEFAULT_CHECKS.map((label, i) => ({ id: `chk${i}`, label, status: "Unverified", note: "" }));

export const emptyPoint = (): DataPoint => ({ value: null, source: "", year: "", notes: "" });

export const initialState = (): AppState => ({
  profile: { companyName: "", product: "", businessModel: "B2B", category: "", targetCustomers: "", stage: "", homeCountry: "", objective: "", budget: "", acv: "", targetSegments: [], targetCustom: "", subPrice: "", billing: "Monthly" },
  countries: [],
  criteriaModel: "B2B",
  criteria: templateFor("B2B"),
  data: {},
  feasibility: {},
  illustrative: false,
  weightMode: "custom",
});

/** Proportionally scale weights to total 100 using largest-remainder rounding. */
export function normalizeWeights(cs: Criterion[]): Criterion[] {
  const total = cs.reduce((s, c) => s + c.weight, 0);
  if (total <= 0) {
    const base = Math.floor(100 / cs.length);
    return cs.map((c, i) => ({ ...c, weight: base + (i < 100 - base * cs.length ? 1 : 0) }));
  }
  const raw = cs.map((c) => (c.weight / total) * 100);
  const floors = raw.map((x) => Math.floor(x));
  let rem = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - floors[i]!, i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (rem <= 0) break; floors[i]!++; rem--; }
  return cs.map((c, i) => ({ ...c, weight: floors[i]! }));
}

/** Set one weight and rebalance the others proportionally so the total stays 100. */
export function setWeightBalanced(cs: Criterion[], id: string, v: number): Criterion[] {
  const others = cs.filter((c) => c.id !== id);
  const target = 100 - v;
  const oTotal = others.reduce((s, c) => s + c.weight, 0);
  const scaled = others.map((c) => ({ ...c, weight: oTotal > 0 ? (c.weight / oTotal) * target : target / others.length }));
  const fixed = scaled.length ? largestRemainder(scaled.map((c) => c.weight), target) : [];
  return cs.map((c) => (c.id === id ? { ...c, weight: v } : { ...c, weight: fixed[others.findIndex((o) => o.id === c.id)]! }));
}

function largestRemainder(vals: number[], target: number) {
  const floors = vals.map((x) => Math.floor(x));
  let rem = target - floors.reduce((a, b) => a + b, 0);
  const order = vals.map((r, i) => [r - floors[i]!, i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) { if (rem <= 0) break; floors[i]!++; rem--; }
  return floors;
}

export const formatValue = (v: number | null, unit: Unit) => {
  if (v === null) return "Not provided";
  if (unit === "percent") return `${v}%`;
  if (unit === "currency") return `€${v.toLocaleString("en-GB")}`;
  if (unit === "score") return `${v} / 5`;
  return v.toLocaleString("en-GB");
};
