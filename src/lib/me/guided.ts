import type { GuidedAnswer } from "./model";

export interface GuideQuestion { id: string; text: string }

/** Each question is phrased so "Yes" is favourable for market attractiveness. */
export const GUIDES: Record<string, GuideQuestion[]> = {
  competition: [
    { id: "no_incumbent", text: "Is the market free of a dominant local incumbent?" },
    { id: "differentiation", text: "Is your product clearly differentiated from local alternatives?" },
    { id: "pricing", text: "Are competitor prices similar to or higher than yours?" },
    { id: "gaps", text: "Are there underserved customer segments?" },
  ],
  localization: [
    { id: "language", text: "Is your product already available in the local language?" },
    { id: "support", text: "Can you offer local-language customer support?" },
    { id: "adaptations", text: "Are few product adaptations required?" },
    { id: "payments", text: "Are local payment methods or workflows supported?" },
  ],
  regulatory: [
    { id: "rules_known", text: "Are the sector rules that apply to you well understood?" },
    { id: "no_entity", text: "Can you sell initially without a local legal entity?" },
    { id: "data", text: "Is your data protection / data residency setup already compliant?" },
    { id: "tax", text: "Are tax and invoicing requirements manageable?" },
  ],
  strategic_fit: [
    { id: "customers", text: "Do you have existing customers or partners in this market?" },
    { id: "roadmap", text: "Does this market align with your long-term roadmap?" },
    { id: "network", text: "Does your team have local knowledge or networks?" },
    { id: "gateway", text: "Could it serve as a gateway to neighbouring markets?" },
  ],
};

export const ANSWERS = [{ v: 2, label: "Yes" }, { v: 1, label: "Partly" }, { v: 0, label: "No" }];

/**
 * Rubric: Yes = 2, Partly = 1, No = 0 points. Unanswered questions are excluded.
 * Score = 1 + 4 × (points ÷ max points), rounded to the nearest 0.5 → range 1–5.
 */
export function guidedScore(g: GuidedAnswer | undefined, qs: GuideQuestion[]): number | null {
  if (!g) return null;
  const vals = qs.map((q) => g.answers[q.id]).filter((v): v is number => v !== undefined);
  if (!vals.length) return null;
  const pts = vals.reduce((a, b) => a + b, 0);
  return Math.round((1 + (4 * pts) / (vals.length * 2)) * 2) / 2;
}

/** Plain-language guidance for unfamiliar indicators. */
export const GUIDANCE: Record<string, string> = {
  addressable_business: "Count only companies that match your ideal customer profile — e.g. from a national business register or Eurostat business demography.",
  addressable_consumers: "Population in your target group that is online. Census or Eurostat population data are typical sources.",
  digital_adoption: "E.g. Eurostat 'enterprises buying cloud computing services' or 'individuals using the internet'. Enter as a percentage.",
  revenue_potential: "Your own estimate: addressable customers × price × realistic share. Mark it as a company estimate.",
  purchasing_power: "GDP per capita in PPS or median disposable income, from Eurostat or OECD.",
  subscription_demand: "Share of people paying for digital subscriptions, from industry surveys. Note the source year.",
  cac: "Expected cost to win one customer (ads, sales time, partners). Usually your own estimate.",
  entry_cost: "First-year cost to launch: legal setup, local hires, translation, marketing.",
};
