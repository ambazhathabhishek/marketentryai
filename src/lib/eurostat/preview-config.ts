// Allowlist for the read-only official data preview. Each entry pins one exact
// series (indicator + every dimension) so no arbitrary matching record is chosen.
export type PreviewRole = "context" | "proxy";
export type PreviewIndicator = {
  id: string;
  model: "B2B" | "B2C";
  label: string;
  description: string;
  unitLabel: string;
  coverage: string;
  role: PreviewRole;
  roleNote: string;
  years: number[]; // preferred order; first eligible year wins
  dims: Record<string, string>; // exact stored api dimensions (excluding geo)
};

export const PREVIEW_INDICATORS: PreviewIndicator[] = [
  { id: "sbs_sc_ovw:ENT_NR", model: "B2B", label: "Number of enterprises",
    description: "Active enterprises in the business economy (NACE B–S excl. O and S94).",
    unitLabel: "enterprises", coverage: "All enterprise sizes (TOTAL)", role: "context",
    roleNote: "Supporting context only — not your addressable customer count.", years: [2024],
    dims: { freq: "A", indic_sbs: "ENT_NR", nace_r2: "B-S_X_O_S94", size_empl: "TOTAL" } },
  { id: "isoc_cicce_use:E_CC", model: "B2B", label: "Enterprises buying paid cloud services",
    description: "Share of enterprises using paid cloud computing services over the internet.",
    unitLabel: "% of enterprises", coverage: "Enterprises with 10+ employees; excl. financial sector", role: "proxy",
    roleNote: "Digital-adoption proxy — not demand for your specific product.", years: [2025],
    dims: { freq: "A", indic_is: "E_CC", nace_r2: "C10-S951_X_K", size_empl: "GE10", unit: "PC_ENT" } },
  { id: "demo_pjan:POP_JAN1", model: "B2C", label: "Population on 1 January",
    description: "Resident population on 1 January.",
    unitLabel: "persons", coverage: "All ages, both sexes", role: "context",
    roleNote: "Supporting context only — not your addressable consumer market.", years: [2025],
    dims: { age: "TOTAL", freq: "A", sex: "T", unit: "NR" } },
  { id: "isoc_ci_ifp_iu:I_IU3", model: "B2C", label: "Internet use in the last 3 months",
    description: "Share of individuals who last used the internet within the last 3 months.",
    unitLabel: "% of individuals", coverage: "All individuals in the survey population (IND_TOTAL)", role: "proxy",
    roleNote: "Digital-adoption proxy — not demand for SaaS.", years: [2025],
    dims: { freq: "A", ind_type: "IND_TOTAL", indic_is: "I_IU3", unit: "PC_IND" } },
  { id: "isoc_ec_ibgs:I_BAPP2", model: "B2C", label: "Paid subscriptions to other apps",
    description: "Share of individuals with a paid subscription to other apps in the last 3 months.",
    unitLabel: "% of individuals", coverage: "All individuals in the survey population (IND_TOTAL)", role: "proxy",
    roleNote: "Category-specific subscription proxy.", years: [2025, 2024],
    dims: { freq: "A", ind_type: "IND_TOTAL", indic_is: "I_BAPP2", unit: "PC_IND" } },
];

export const EXCLUDED_FLAGS = ["u"]; // low reliability
