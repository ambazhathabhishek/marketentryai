import { defaultChecks, templateFor, type AppState } from "./model";

const SRC = "ILLUSTRATIVE TEST INPUT — not real data";

/** Clearly-labelled hypothetical inputs for testing the app. These are NOT real market statistics. */
export function illustrativeState(): AppState {
  const v: Record<string, Record<string, number | null>> = {
    FR: { addressable_business: 42000, digital_adoption: 58, revenue_potential: 3200000, competition: 3, cac: 1800, regulatory: 3, entry_cost: 450000, strategic_fit: 4 },
    DE: { addressable_business: 61000, digital_adoption: 52, revenue_potential: 4100000, competition: 2, cac: 2300, regulatory: 2, entry_cost: 520000, strategic_fit: 4 },
    NL: { addressable_business: 18000, digital_adoption: 71, revenue_potential: 1900000, competition: 3, cac: 1400, regulatory: 4, entry_cost: null, strategic_fit: 3 },
  };
  const data: AppState["data"] = {};
  for (const [k, row] of Object.entries(v)) {
    data[k] = {};
    for (const [id, value] of Object.entries(row))
      data[k][id] = { value, source: value === null ? "" : SRC, year: value === null ? "" : "2026", notes: "Hypothetical value for testing", origin: "assumption" as const };
  }
  const fz = (k: string) => defaultChecks().map((c, i) =>
    k === "DE" && i === 4 ? { ...c, status: "Blocked" as const, note: "Illustrative: sector approval pending" }
    : i < 2 ? { ...c, status: "Verified" as const } : c);
  return {
    profile: {
      companyName: "Example Co. (illustrative)", product: "Hypothetical HR onboarding SaaS for SMBs", businessModel: "B2B",
      category: "HRTech", targetCustomers: "SMB", stage: "Early-stage", homeCountry: "Ireland", objective: "Revenue Growth", budget: "600000", acv: "6000", targetSegments: ["SMEs"], targetCustom: "", subPrice: "", billing: "Monthly",
    },
    countries: ["FR", "DE", "NL"],
    criteriaModel: "B2B",
    criteria: templateFor("B2B"),
    data,
    feasibility: { FR: fz("FR"), DE: fz("DE"), NL: fz("NL") },
    illustrative: true,
    weightMode: "custom",
  };
}
