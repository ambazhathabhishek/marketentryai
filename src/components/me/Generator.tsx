import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { getAssessmentData } from "@/lib/eurostat/assessment.functions";
import { useStore } from "@/lib/me/store";
import { COUNTRIES } from "@/lib/me/model";
import { applyGenerated, countFounderValues, DEFAULT_ASSUMPTIONS, generateCountry } from "@/lib/me/generate";
import { withDemoCosts } from "@/lib/me/demo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function Generator() {
  const { state, update, demo } = useStore();
  const fetchData = useServerFn(getAssessmentData);
  const [busy, setBusy] = useState(false);
  const a = state.genAssumptions ?? { sectorShare: null, penetration: null, consumerShare: null };
  const setA = (k: keyof typeof a, v: string) => {
    const n = v === "" ? null : Math.min(100, Math.max(0, Number(v)));
    update((s) => ({ ...s, genAssumptions: { ...a, [k]: n !== null && Number.isFinite(n) ? n : null } }));
  };
  const hasB2B = state.criteria.some((c) => c.id === "revenue_potential");
  const hasB2C = state.criteria.some((c) => c.id === "addressable_consumers");

  const run = async () => {
    setBusy(true);
    try {
      const eu = state.countries.filter((k) => COUNTRIES.find((c) => c.code === k)?.eu);
      const bundles = eu.length ? await fetchData({ data: { countries: eu } }) : {};
      const gen = Object.fromEntries(state.countries.map((k) => [k, ((p) => (demo ? withDemoCosts(p) : p))(generateCountry(k, state.criteria, state.profile, state.criteriaModel, bundles[k], state.genAssumptions))]));
      const founder = countFounderValues(state);
      const overwrite = founder > 0 && window.confirm(`${founder} value(s) were entered or changed by you. Replace them with fresh suggestions?\n\nOK = replace · Cancel = keep your values and fill the rest`);
      update((s) => applyGenerated(s, gen, overwrite));
      toast.success("Preliminary assessment generated — review each value below");
    } catch {
      toast.error("Official data could not be loaded. Nothing was changed.");
    } finally { setBusy(false); }
  };

  return (
    <section className="card-elevated mb-6 border-primary/30 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="font-medium">Preliminary assessment</p>
          <p className="mt-1 text-xs text-muted-foreground">Fills every criterion for each country using official Eurostat statistics, transparent calculated scenarios and clearly labelled illustrative assumptions — or marks it “Needs input”. It supports, not replaces, market research. Every value stays editable.</p>
          {demo && <p className="mt-1 text-xs text-muted-foreground">Demo: customer acquisition cost (€1,500) and market-entry cost (€150,000) are filled as fictional scenario assumptions, identical for every country.</p>}
        </div>
        <Button size="lg" onClick={run} disabled={busy || state.countries.length < 2}><Sparkles className="mr-2 h-4 w-4" />{busy ? "Generating…" : "Generate Preliminary Assessment"}</Button>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {hasB2B && <Field label="Target-sector share (%)" hint={`Blank = illustrative ${DEFAULT_ASSUMPTIONS.sectorShare}% (no industry filter)`} v={a.sectorShare} on={(v) => setA("sectorShare", v)} />}
        {hasB2B && <Field label="Market penetration (%)" hint={`Blank = illustrative ${DEFAULT_ASSUMPTIONS.penetration}%`} v={a.penetration} on={(v) => setA("penetration", v)} />}
        {hasB2C && <Field label="Target-population share (%)" hint="Blank = addressable consumers needs input" v={a.consumerShare} on={(v) => setA("consumerShare", v)} />}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Scenario assumptions apply to all countries equally. Re-generate after changing them.</p>
    </section>
  );
}

function Field({ label, hint, v, on }: { label: string; hint: string; v: number | null; on: (v: string) => void }) {
  return (
    <label className="text-xs">
      <span className="font-medium">{label}</span>
      <Input type="number" min={0} max={100} step="any" className="num mt-1 h-8" placeholder="Illustrative default" value={v ?? ""} onChange={(e) => on(e.target.value)} />
      <span className="mt-0.5 block text-muted-foreground">{hint}</span>
    </label>
  );
}
