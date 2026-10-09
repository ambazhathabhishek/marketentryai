import type { AppState, Criterion } from "./model";

export const MIN_COMPLETENESS = 0.7;

export interface CriterionResult {
  criterion: Criterion;
  raw: number | null;
  normalized: number | null; // 0-100
  contribution: number | null; // normalized × weight / 100
  reason?: string;
}

export interface CountryResult {
  country: string;
  score: number | null; // Σ(norm×w) / Σ covered w, 0-100
  coveredWeight: number; // 0-100
  completeness: number; // 0-1 share of weight with usable data
  breakdown: CriterionResult[];
  strengths: CriterionResult[];
  weaknesses: CriterionResult[];
  blocked: string[];
  unverified: string[];
}

export interface Results {
  countries: CountryResult[];
  ranked: CountryResult[] | null;
  rankReason: string | null;
  totalWeight: number;
}

/**
 * Normalization rules:
 * - Numeric indicators (count, %, EUR): min–max across the selected countries that provided a value.
 *   higher-is-better: (v − min)/(max − min)×100; lower-is-better: (max − v)/(max − min)×100.
 *   Requires ≥2 countries with data; if all provided values are equal, each scores 100.
 * - Qualitative scores (1–5): (v − 1)/4 × 100.
 * - Missing values are excluded — never imputed.
 */
export function compute(state: AppState): Results {
  const { criteria, countries, data, feasibility } = state;
  const totalWeight = criteria.reduce((s, c) => s + c.weight, 0);

  const norms: Record<string, Record<string, { n: number | null; reason?: string }>> = {};
  for (const c of criteria) {
    const vals = countries.map((k) => data[k]?.[c.id]?.value ?? null);
    const present = vals.filter((v): v is number => v !== null);
    const min = Math.min(...present), max = Math.max(...present);
    countries.forEach((k, i) => {
      const v = vals[i];
      norms[k] ??= {};
      if (v === null) return (norms[k][c.id] = { n: null, reason: "Not provided" });
      if (c.unit === "score") return (norms[k][c.id] = { n: ((Math.min(5, Math.max(1, v)) - 1) / 4) * 100 });
      if (present.length < 2) return (norms[k][c.id] = { n: null, reason: "Needs data from ≥2 countries to compare" });
      if (max === min) return (norms[k][c.id] = { n: 100 });
      const n = c.direction === "higher" ? ((v - min) / (max - min)) * 100 : ((max - v) / (max - min)) * 100;
      norms[k][c.id] = { n };
    });
  }

  const results: CountryResult[] = countries.map((k) => {
    const breakdown: CriterionResult[] = criteria.map((c) => {
      const { n, reason } = norms[k][c.id];
      return { criterion: c, raw: data[k]?.[c.id]?.value ?? null, normalized: n, contribution: n === null ? null : (n * c.weight) / 100, reason };
    });
    const covered = breakdown.filter((b) => b.normalized !== null && b.criterion.weight > 0);
    const coveredWeight = covered.reduce((s, b) => s + b.criterion.weight, 0);
    const sum = covered.reduce((s, b) => s + (b.normalized! * b.criterion.weight), 0);
    const score = coveredWeight > 0 ? sum / coveredWeight : null;
    const sorted = [...covered].sort((a, b) => b.normalized! - a.normalized!);
    const checks = feasibility[k] ?? [];
    return {
      country: k, score, coveredWeight,
      completeness: totalWeight > 0 ? coveredWeight / totalWeight : 0,
      breakdown,
      strengths: sorted.filter((b) => b.normalized! >= 60).slice(0, 3),
      weaknesses: sorted.reverse().filter((b) => b.normalized! <= 40).slice(0, 3),
      blocked: checks.filter((c) => c.status === "Blocked").map((c) => c.label),
      unverified: checks.filter((c) => c.status === "Unverified").map((c) => c.label),
    };
  });

  let rankReason: string | null = null;
  if (totalWeight !== 100) rankReason = `Criterion weights total ${totalWeight}%. They must total 100% before ranking.`;
  else if (countries.length < 2) rankReason = "Select at least 2 countries to compare.";
  else {
    const low = results.filter((r) => r.score === null || r.completeness < MIN_COMPLETENESS);
    if (low.length) rankReason = `Insufficient data to rank confidently — ${low.length} market(s) have less than ${MIN_COMPLETENESS * 100}% of criterion weight covered by usable data.`;
  }
  const ranked = rankReason ? null : [...results].sort((a, b) => b.score! - a.score!);
  return { countries: results, ranked, rankReason, totalWeight };
}
