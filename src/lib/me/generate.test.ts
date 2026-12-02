import { describe, expect, it } from "vitest";
import { applyGenerated, evidenceState, generateCountry, isFounderValue, isUnverifiedSuggestion, targetBands, type AssessmentBundle } from "./generate";
import { buildDemo, DEMO_DISCLOSURE, demoBase } from "./demo";
import { initialState, templateFor } from "./model";
import { compute } from "./scoring";

const prof = (o = {}) => ({ ...initialState().profile, acv: "6000", targetSegments: ["SMEs"], ...o });
const bundle = (o: Partial<Record<string, number>> = {}): AssessmentBundle => ({
  values: [
    { id: "isoc_cicce_use:E_CC", value: o['ecc'] ?? 53.91, year: 2025, flag: null, flagLabel: null },
    { id: "isoc_ci_ifp_iu:I_IU3", value: 94.58, year: 2025, flag: null, flagLabel: null },
    { id: "isoc_ec_ibgs:I_BAPP2", value: 9.69, year: 2025, flag: null, flagLabel: null },
    { id: "demo_pjan:POP_JAN1", value: 1_000_000, year: 2025, flag: null, flagLabel: null },
  ],
  bands: { "0-9": { value: 900, year: 2024, flag: null }, "10-19": { value: 50, year: 2024, flag: null }, "20-49": { value: 30, year: 2024, flag: null }, "50-249": { value: 20, year: 2024, flag: null }, GE250: { value: 5, year: 2024, flag: null } },
});

describe("preliminary assessment generator", () => {
  it("fills all eight B2B criteria", () => {
    const g = generateCountry("DE", templateFor("B2B"), prof(), "B2B", bundle(), undefined);
    expect(Object.keys(g)).toHaveLength(8);
  });
  it("SMEs = 10-19 + 20-49 + 50-249, no overlap with Mid-market", () => {
    expect(targetBands(prof({ targetSegments: ["SMEs", "Mid-market"] }))).toEqual({ bands: ["10-19", "20-49", "50-249"] });
    expect(generateCountry("DE", templateFor("B2B"), prof(), "B2B", bundle(), undefined)['addressable_business']!.value).toBe(100);
  });
  it("never uses total enterprises when no size is selected", () =>
    expect(generateCountry("DE", templateFor("B2B"), prof({ targetSegments: [] }), "B2B", bundle(), undefined)['addressable_business']!.value).toBeNull());
  it("revenue = enterprises × sector share × ACV × penetration (defaults 100% / 1%)", () => {
    expect(generateCountry("DE", templateFor("B2B"), prof(), "B2B", bundle(), undefined)['revenue_potential']!.value).toBe(6000);
    expect(generateCountry("DE", templateFor("B2B"), prof(), "B2B", bundle(), { sectorShare: 50, penetration: 2, consumerShare: null })['revenue_potential']!.value).toBe(6000);
  });
  it("revenue needs input without ACV", () =>
    expect(generateCountry("DE", templateFor("B2B"), prof({ acv: "" }), "B2B", bundle(), undefined)['revenue_potential']!.generated!.kind).toBe("needs_input"));
  it("qualitative criteria get the same neutral illustrative 3", () => {
    const g = generateCountry("DE", templateFor("B2B"), prof(), "B2B", bundle(), undefined);
    for (const id of ["competition", "regulatory", "strategic_fit"]) { expect(g[id]!.value).toBe(3); expect(g[id]!.generated!.kind).toBe("illustrative"); }
    expect(g['cac']!.value).toBeNull(); expect(g['entry_cost']!.value).toBeNull();
  });
  it("non-EU country gets no official values", () => {
    const g = generateCountry("CH", templateFor("B2B"), prof(), "B2B", undefined, undefined);
    expect(g['digital_adoption']!.value).toBeNull(); expect(g['addressable_business']!.value).toBeNull();
  });
  it("B2C population is context only unless a target share is set", () => {
    expect(generateCountry("FR", templateFor("B2C"), prof({ targetSegments: [] }), "B2C", bundle(), undefined)['addressable_consumers']!.value).toBeNull();
    expect(generateCountry("FR", templateFor("B2C"), prof({ targetSegments: [] }), "B2C", bundle(), { sectorShare: null, penetration: null, consumerShare: 10 })['addressable_consumers']!.value).toBe(100000);
  });
  it("keeps founder values on regeneration unless overwrite confirmed", () => {
    const s = { ...initialState(), countries: ["DE"], data: { DE: { cac: { value: 400, source: "", year: "", notes: "" } } } };
    const g = { DE: generateCountry("DE", s.criteria, prof(), "B2B", bundle(), undefined) };
    expect(applyGenerated(s, g, false).data['DE']!['cac']!.value).toBe(400);
    expect(applyGenerated(s, g, true).data['DE']!['cac']!.value).toBeNull();
  });
  it("an edited suggestion is founder-adjusted and keeps the original", () => {
    const p = generateCountry("DE", templateFor("B2B"), prof(), "B2B", bundle(), undefined)['competition']!;
    const edited = { ...p, value: 4 };
    expect(isFounderValue(edited)).toBe(true); expect(edited.generated!.value).toBe(3);
  });
  it("evidence ranking excludes illustrative and scenario values → blocked below 70%", () => {
    const s0 = { ...initialState(), profile: prof(), countries: ["DE", "FR"] };
    const g = { DE: generateCountry("DE", s0.criteria, prof(), "B2B", bundle(), undefined), FR: generateCountry("FR", s0.criteria, prof(), "B2B", bundle({ ecc: 40.41 }), undefined) };
    const s = applyGenerated(s0, g, false);
    expect(compute(evidenceState(s)).ranked).toBeNull();
    expect(compute(evidenceState(s)).countries[0]!.completeness).toBeCloseTo(0.27);
  });
});

describe("evidence classification after edits", () => {
  const gen = (kind: "official" | "scenario" | "illustrative", value: number, source = "") =>
    ({ value, source, year: "", notes: "", generated: { kind, value, basis: "" } });
  it("an edited scenario without own source stays unverified", () => {
    expect(isUnverifiedSuggestion({ ...gen("scenario", 100, "Calculated scenario"), value: 200 })).toBe(true);
  });
  it("an edited official value keeping the Eurostat source no longer counts as evidence", () => {
    expect(isUnverifiedSuggestion(gen("official", 10, "Eurostat — x"))).toBe(false);
    expect(isUnverifiedSuggestion({ ...gen("official", 10, "Eurostat — x"), value: 12 })).toBe(true);
  });
  it("an edited illustrative score with the founder's own source counts", () => {
    expect(isUnverifiedSuggestion({ ...gen("illustrative", 3), value: 4, source: "Gartner 2025 report" })).toBe(false);
  });
});

describe("StockPulse demo", () => {
  it("guided demo starts with the prefilled profile and no countries", () => {
    const s = demoBase();
    expect(s.countries).toEqual([]);
    expect(s.profile.companyName).toBe("StockPulse (fictional demo)");
    expect(DEMO_DISCLOSURE.startsWith("StockPulse is a fictional company")).toBe(true);
    expect(s.profile.acv).toBe("6000");
    expect(s.profile.budget).toBe("250000");
    expect(s.profile.targetSegments).toEqual(["SMEs"]);
  });
  it("fills all eight B2B criteria for any chosen countries, with fictional costs", () => {
    const b: AssessmentBundle = { values: [{ id: "isoc_cicce_use:E_CC", value: 50, year: 2025, flag: null, flagLabel: null }], bands: { "10-19": { value: 1000, year: 2024, flag: null }, "20-49": { value: 500, year: 2024, flag: null }, "50-249": { value: 100, year: 2024, flag: null } } };
    const s = buildDemo({ DE: b, FR: b, ES: b, IT: b, NL: b }, ["DE", "FR", "ES", "IT", "NL"]);
    for (const k of s.countries) {
      expect(s.data[k]!["cac"]!.value).toBe(1500);
      expect(s.data[k]!["entry_cost"]!.value).toBe(150000);
      expect(s.data[k]!["competition"]!.value).toBe(3);
    }
    expect(compute(evidenceState(s)).ranked).toBeNull();
  });
  it("uses the brief's assumptions and does not raise evidence coverage when edited", () => {
    const b: AssessmentBundle = { values: [], bands: { "10-19": { value: 1000, year: 2024, flag: null }, "20-49": { value: 500, year: 2024, flag: null }, "50-249": { value: 100, year: 2024, flag: null } } };
    const s = buildDemo({ DE: b, FR: b, NL: b });
    expect(s.countries).toEqual(["DE", "FR", "NL"]);
    expect(s.criteria).toHaveLength(8);
    expect(s.data["DE"]!["revenue_potential"]!.value).toBe(Math.round(1600 * 0.2 * 6000 * 0.01));
    const before = compute(evidenceState(s)).countries[0]!.completeness;
    const edited = { ...s, data: { ...s.data, DE: { ...s.data["DE"]!, competition: { ...s.data["DE"]!["competition"]!, value: 5 }, revenue_potential: { ...s.data["DE"]!["revenue_potential"]!, value: 99999 } } } };
    expect(compute(evidenceState(edited)).countries[0]!.completeness).toBe(before);
  });
});
