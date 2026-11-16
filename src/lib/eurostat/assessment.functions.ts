import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { EXCLUDED_FLAGS, PREVIEW_INDICATORS } from "./preview-config";
import { pickSeries, type ObsRow } from "./series";
import { ENT_BAND_DIMS, ENT_BANDS, ENT_ID, ENT_YEARS, type AssessmentBundle } from "@/lib/me/generate";

const Input = z.object({ countries: z.array(z.string().regex(/^[A-Z]{2}$/)).min(1).max(5) });

// Read-only, allowlisted lookup for the preliminary-assessment generator: the five
// preview series plus disjoint enterprise size bands. Never returns raw rows.
export const getAssessmentData = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<Record<string, AssessmentBundle>> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ids = [...new Set([...PREVIEW_INDICATORS.map((i) => i.id), ENT_ID])];
    const [{ data: rows, error }, { data: flags }] = await Promise.all([
      supabaseAdmin.from("market_observations")
        .select("indicator_id,country_iso2,year,value,flag,provenance")
        .in("country_iso2", data.countries).in("indicator_id", ids),
      supabaseAdmin.from("observation_flags").select("code,label"),
    ]);
    if (error) throw new Error("Official data unavailable");
    const label = new Map((flags ?? []).map((f) => [f.code, f.label]));
    const out: Record<string, AssessmentBundle> = {};
    for (const k of data.countries) {
      const rs = ((rows ?? []) as ObsRow[]).filter((r) => r.country_iso2 === k);
      const values = PREVIEW_INDICATORS.map((ind) => {
        const h = pickSeries(rs, ind.id, ind.dims, ind.years, EXCLUDED_FLAGS);
        return h ? { id: ind.id, ...h, flagLabel: h.flag ? label.get(h.flag) ?? h.flag : null } : { id: ind.id, value: null, year: null, flag: null, flagLabel: null };
      });
      const bands: AssessmentBundle["bands"] = {};
      for (const b of ENT_BANDS) bands[b] = pickSeries(rs, ENT_ID, ENT_BAND_DIMS(b), ENT_YEARS, EXCLUDED_FLAGS);
      out[k] = { values, bands };
    }
    return out;
  });
