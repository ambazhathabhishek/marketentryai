import { describe, expect, it } from "vitest";
import { prefillPoint, prefillTarget } from "./prefill";
import { PREVIEW_INDICATORS } from "./preview-config";
import { initialState } from "@/lib/me/model";

const prof = (o = {}) => ({ ...initialState().profile, ...o });
const b2b = ["digital_adoption", "addressable_business"], b2c = ["digital_adoption", "subscription_demand", "addressable_consumers"];

describe("smart prefill rules", () => {
  it("B2B maps E_CC to digital adoption", () => expect(prefillTarget("isoc_cicce_use:E_CC", "B2B", prof(), b2b)).toEqual({ criterionId: "digital_adoption" }));
  it("B2C maps I_IU3 and I_BAPP2", () => {
    expect(prefillTarget("isoc_ci_ifp_iu:I_IU3", "B2C", prof(), b2c)).toEqual({ criterionId: "digital_adoption" });
    expect(prefillTarget("isoc_ec_ibgs:I_BAPP2", "B2C", prof(), b2c)).toEqual({ criterionId: "subscription_demand" });
  });
  it("never prefills size/population context", () => {
    expect(prefillTarget("sbs_sc_ovw:ENT_NR", "B2B", prof(), b2b).criterionId).toBeNull();
    expect(prefillTarget("demo_pjan:POP_JAN1", "B2C", prof(), b2c).criterionId).toBeNull();
  });
  it("E_CC unsuitable for microbusinesses or finance", () => {
    expect(prefillTarget("isoc_cicce_use:E_CC", "B2B", prof({ targetSegments: ["Microbusinesses"] }), b2b).criterionId).toBeNull();
    expect(prefillTarget("isoc_cicce_use:E_CC", "B2B", prof({ category: "FinTech" }), b2b).criterionId).toBeNull();
  });
  it("all-individuals proxies unsuitable for only narrow age groups", () =>
    expect(prefillTarget("isoc_ci_ifp_iu:I_IU3", "B2C", prof({ targetSegments: ["Students"] }), b2c).criterionId).toBeNull());
  it("Hybrid offers no digital adoption prefill", () => expect(prefillTarget("isoc_ci_ifp_iu:I_IU3", "Hybrid", prof(), b2c).criterionId).toBeNull());
  it("prefilled point keeps value, year, flag and original statistic", () => {
    const ind = PREVIEW_INDICATORS.find((i) => i.id === "isoc_ci_ifp_iu:I_IU3")!;
    const p = prefillPoint(ind, { indicator: ind.id, value: 94.58, year: 2025, flag: "p", flagLabel: "Provisional" });
    expect(p.value).toBe(94.58); expect(p.year).toBe("2025"); expect(p.origin).toBe("public");
    expect(p.notes).toContain("Flag p"); expect(p.official?.value).toBe(94.58);
  });
});
