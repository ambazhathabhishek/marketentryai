import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { EXCLUDED_FLAGS, PREVIEW_INDICATORS } from "./preview-config";

export type PreviewValue = {
  id: string;
  value: number | null;
  year: number | null;
  flag: string | null;
  flagLabel: string | null;
};

const Input = z.object({ country: z.string().regex(/^[A-Z]{2}$/) });

// Read-only, allowlisted preview. Returns only the five approved series and a
// minimal set of fields; never the observations table itself.
export const getOfficialPreview = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<PreviewValue[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: rows, error }, { data: flags }] = await Promise.all([
      supabaseAdmin.from("market_observations")
        .select("indicator_id,year,value,flag,observation_status,provenance")
        .eq("country_iso2", data.country)
        .in("indicator_id", PREVIEW_INDICATORS.map((i) => i.id)),
      supabaseAdmin.from("observation_flags").select("code,label"),
    ]);
    if (error) throw new Error("Official data unavailable");
    const flagLabel = new Map((flags ?? []).map((f) => [f.code, f.label]));
    return PREVIEW_INDICATORS.map((ind) => {
      const eligible = (rows ?? []).filter((r) => {
        if (r.indicator_id !== ind.id || !ind.years.includes(r.year)) return false;
        if (r.flag && EXCLUDED_FLAGS.includes(r.flag)) return false;
        const raw = (r.provenance as Record<string, unknown> | null)?.["api_dimensions_json"];
        const dims = typeof raw === "string" ? (JSON.parse(raw) as Record<string, string>) : {};
        const { geo: _g, ...rest } = dims;
        const keys = Object.keys(ind.dims);
        return Object.keys(rest).length === keys.length && keys.every((k) => rest[k] === ind.dims[k]);
      });
      for (const y of ind.years) {
        const hit = eligible.filter((r) => r.year === y);
        if (hit.length > 1) throw new Error(`Ambiguous series for ${ind.id}`);
        const r = hit[0];
        if (r && r.value !== null) {
          return { id: ind.id, value: Number(r.value), year: r.year, flag: r.flag, flagLabel: r.flag ? flagLabel.get(r.flag) ?? r.flag : null };
        }
      }
      return { id: ind.id, value: null, year: null, flag: null, flagLabel: null };
    });
  });
