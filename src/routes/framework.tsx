import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2, Scale, RotateCcw, Sparkles, SlidersHorizontal, ShieldAlert } from "lucide-react";
import { recommend, sameWeights, REGULATED } from "@/lib/me/weights";
import { toast } from "sonner";
import { Shell, StepNav } from "@/components/me/Shell";
import { useStore } from "@/lib/me/store";
import { normalizeWeights, templateFor, type Criterion, type Direction, type Unit } from "@/lib/me/model";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";

export const Route = createFileRoute("/framework")({
  head: () => ({
    meta: [
      { title: "Evaluation Framework — MarketEntry AI" },
      { name: "description", content: "Review and weight market-attractiveness criteria tailored to your B2B, B2C or hybrid SaaS model." },
      { property: "og:title", content: "Evaluation Framework — MarketEntry AI" },
      { property: "og:description", content: "Adaptive, transparent criteria and weights for European SaaS market selection." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FrameworkPage,
});

const UNIT_LABEL: Record<Unit, string> = { count: "Count", percent: "Percent (%)", currency: "EUR (€)", score: "Qualitative 1–5" };

function FrameworkPage() {
  const { state, update } = useStore();
  const cs = state.criteria;
  const total = cs.reduce((s, c) => s + c.weight, 0);
  const setCs = (f: (c: Criterion[]) => Criterion[]) => update((s) => ({ ...s, criteria: f(s.criteria), weightMode: "custom" }));
  const rec = recommend(state.profile, cs);
  const isRec = sameWeights(cs, rec.criteria);
  const [mode, setMode] = useState<"recommended" | "custom">(state.weightMode);
  const applyRec = () => {
    if (!isRec && state.weightMode === "custom" && !confirm("Replace your current weights with the recommended weights?")) return;
    update((s) => ({ ...s, criteria: rec.criteria, weightMode: "recommended" }));
    toast.success("Recommended weights applied");
  };
  const [nc, setNc] = useState({ name: "", description: "", unit: "score" as Unit, direction: "higher" as Direction });

  return (
    <Shell
      title="Evaluation framework"
      subtitle={`Criteria template for ${state.criteriaModel} SaaS. Edit weights so they total 100%. Each criterion is explained so you know exactly what you're scoring.`}
      actions={
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => confirm("Reset criteria to the default template?") && setCs(() => templateFor(state.criteriaModel))}><RotateCcw className="mr-1.5 h-4 w-4" />Reset template</Button>
          <Button size="sm" onClick={() => setCs(normalizeWeights)} disabled={total === 100}><Scale className="mr-1.5 h-4 w-4" />Normalize to 100%</Button>
        </div>
      }
    >
      <div className="mb-6 grid gap-3 sm:grid-cols-2" role="tablist">
        {([["recommended", Sparkles, "Use recommended weights", "Beginner-friendly. Suggested from your profile with transparent rules."], ["custom", SlidersHorizontal, "Customize weights", "Set each weight yourself."]] as const).map(([m, Icon, t, d]) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
            className={`card-elevated card-hover flex items-start gap-3 p-4 text-left ${mode === m ? "border-teal ring-1 ring-teal" : ""}`}>
            <Icon className={`mt-0.5 h-5 w-5 ${mode === m ? "text-teal" : "text-muted-foreground"}`} />
            <span><span className="block font-medium">{t}</span><span className="text-sm text-muted-foreground">{d}</span></span>
          </button>
        ))}
      </div>

      {REGULATED.includes(state.profile.category) && (
        <div className="mb-6 flex gap-3 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm">
          <ShieldAlert className="h-5 w-5 shrink-0 text-warning" />
          <p><b>{state.profile.category} is a regulated category.</b> Record licensing and compliance requirements as feasibility checks for every market — they are tracked separately from attractiveness scores.</p>
        </div>
      )}

      {mode === "recommended" && (
        <section className="card-elevated mb-6 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl">Recommended weights</h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Starting from the {state.profile.businessModel} template, weights are multiplied by documented factors for your objective, stage and category, then normalized to exactly 100%.</p>
            </div>
            <Button onClick={applyRec} disabled={isRec}>{isRec ? "Applied" : "Accept recommended weights"}</Button>
          </div>
          <ul className="mt-4 space-y-1 text-sm">
            {rec.applied.length ? rec.applied.map((a) => <li key={a} className="text-muted-foreground">• {a}</li>) : <li className="text-muted-foreground">• No objective, stage or category set in your profile — the plain template weights are suggested.</li>}
          </ul>
          <div className="mt-5 divide-y rounded-lg border">
            {rec.criteria.map((c) => {
              const cur = cs.find((x) => x.id === c.id)?.weight;
              return (
                <div key={c.id} className="grid gap-1 p-3 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div>
                    <p className="text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.description}</p>
                    {rec.reasons[c.id] && <p className="mt-1 text-xs text-teal">{rec.reasons[c.id]!.join(" · ")}</p>}
                  </div>
                  <div className="num text-right"><span className="text-lg">{c.weight}%</span>{cur !== undefined && cur !== c.weight && <span className="block text-xs text-muted-foreground">current {cur}%</span>}</div>
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-xs text-muted-foreground">Disclaimer: these weights are strategic heuristics, not empirically validated optimal values. Review them against your own priorities.</p>
        </section>
      )}

      <div className={`card-elevated mb-6 flex flex-wrap items-center gap-4 p-5 ${total === 100 ? "" : "border-warning"}`}>
        <div className="flex-1 min-w-48">
          <div className="mb-2 flex justify-between text-sm"><span>Total weight</span><span className={`num font-medium ${total === 100 ? "text-success" : "text-warning"}`}>{total}%</span></div>
          <Progress value={Math.min(total, 100)} />
        </div>
        <p className="text-sm text-muted-foreground">{total === 100 ? "Weights are valid." : total > 100 ? `Remove ${total - 100}% or normalize.` : `Add ${100 - total}% or normalize.`}</p>
      </div>

      {mode === "custom" && <h2 className="mb-3 text-xl">Your weights</h2>}
      <div className="space-y-3">
        {cs.map((c) => (
          <div key={c.id} className="card-elevated card-hover grid gap-4 p-5 md:grid-cols-[1fr_auto]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-sans text-base font-semibold">{c.name}</h3>
                <span className="rounded bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">{UNIT_LABEL[c.unit]}</span>
                <span className={`rounded px-2 py-0.5 text-[11px] ${c.direction === "higher" ? "bg-success-soft text-success" : "bg-warning-soft text-warning-text"}`}>{c.direction === "higher" ? "Higher is better" : "Lower is better"}</span>
                {c.custom && <span className="rounded bg-accent px-2 py-0.5 text-[11px] text-accent-foreground">Custom</span>}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{c.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <Input type="number" min={0} max={100} className="num w-20 text-right" value={c.weight}
                onChange={(e) => { const v = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))); setCs((all) => all.map((x) => x.id === c.id ? { ...x, weight: v } : x)); }} />
              <span className="text-sm text-muted-foreground">%</span>
              <Button variant="ghost" size="icon" aria-label="Remove criterion" disabled={cs.length <= 2} onClick={() => setCs((all) => all.filter((x) => x.id !== c.id))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-xl border border-dashed p-5">
        <h3 className="mb-3 font-sans text-sm font-semibold">Add a custom criterion</h3>
        <div className="grid gap-3 md:grid-cols-[1fr_2fr_auto_auto_auto]">
          <Input maxLength={60} placeholder="Name" value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} />
          <Input maxLength={240} placeholder="What does it measure?" value={nc.description} onChange={(e) => setNc({ ...nc, description: e.target.value })} />
          <Select value={nc.unit} onValueChange={(v) => setNc({ ...nc, unit: v as Unit })}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(UNIT_LABEL).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={nc.direction} onValueChange={(v) => setNc({ ...nc, direction: v as Direction })} disabled={nc.unit === "score"}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="higher">Higher is better</SelectItem><SelectItem value="lower">Lower is better</SelectItem></SelectContent>
          </Select>
          <Button disabled={!nc.name.trim()} onClick={() => {
            setCs((all) => [...all, { id: `custom_${Date.now()}`, name: nc.name.trim(), description: nc.description.trim() || "Custom criterion.", unit: nc.unit, direction: nc.unit === "score" ? "higher" : nc.direction, weight: 0, custom: true }]);
            setNc({ name: "", description: "", unit: "score", direction: "higher" });
          }}><Plus className="mr-1 h-4 w-4" />Add</Button>
        </div>
      </div>

      <StepNav prev="/markets" next="/data" disabled={total !== 100} hint={total !== 100 ? "Weights must total 100%" : undefined} />
    </Shell>
  );
}
