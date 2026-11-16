import { createFileRoute } from "@tanstack/react-router";
import { FlaskConical } from "lucide-react";
import { CountryCombobox } from "@/components/me/CountryCombobox";
import { Shell, StepNav } from "@/components/me/Shell";
import { useStore } from "@/lib/me/store";
import { templateFor, type BusinessModel, type Profile } from "@/lib/me/model";
import { illustrativeState } from "@/lib/me/example";
import { DemoSection } from "@/components/me/DemoSection";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Company Profile — MarketEntry AI" },
      { name: "description", content: "Describe your SaaS company to tailor a transparent European market-entry evaluation." },
      { property: "og:title", content: "MarketEntry AI — European SaaS Expansion Intelligence" },
      { property: "og:description", content: "Compare European markets for SaaS expansion with transparent, weighted scoring." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProfilePage,
});

const CATEGORIES = ["HRTech", "Fintech", "SalesTech", "MarTech", "Productivity", "Healthcare SaaS", "Cybersecurity", "Other"];
const B2B_SEG = ["Microbusinesses", "SMEs", "Mid-market", "Enterprises"];
const B2C_SEG = ["Individual consumers", "Students", "Young professionals", "Families"];
const OTHER = "Other / Custom";
const STAGES = ["Early-stage", "Growth-stage", "Established"];
const OBJECTIVES = ["Customer Growth", "Revenue Growth", "Low-Cost Entry", "Strategic Positioning"];

function ProfilePage() {
  const { state, update, demo } = useStore();
  const p = state.profile;
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => update((s) => ({ ...s, profile: { ...s.profile, [k]: v } }));

  const setModel = (m: BusinessModel) => {
    if (m === state.criteriaModel) return set("businessModel", m);
    update((s) => ({ ...s, profile: { ...s.profile, businessModel: m, targetSegments: [] }, criteriaModel: m, criteria: templateFor(m), weightMode: "custom" }));
    toast.success(`Evaluation framework switched to the ${m} template`);
  };

  const segs = p.targetSegments ?? [];
  const multi = p.businessModel === "Hybrid";
  const syncTarget = (list: string[], custom: string) =>
    list.map((x) => (x === OTHER || x === `B2B ${OTHER}` || x === `B2C ${OTHER}` ? custom.trim() || "Other" : x)).join(", ");
  const toggleSeg = (seg: string) => {
    const next = multi ? (segs.includes(seg) ? segs.filter((x) => x !== seg) : [...segs, seg]) : segs[0] === seg ? [] : [seg];
    update((s) => ({ ...s, profile: { ...s.profile, targetSegments: next, targetCustomers: syncTarget(next, s.profile.targetCustom) } }));
  };
  const hasOther = segs.some((x) => x.includes(OTHER));
  const showB2B = p.businessModel !== "B2C", showB2C = p.businessModel !== "B2B";

  const ok = p.companyName.trim() && p.product.trim();

  return (
    <Shell
      title="Tell us about your company"
      subtitle="Your business model determines which criteria are used to evaluate each market. Everything is saved in this browser."
      actions={
        <Button variant="outline" size="sm" onClick={() => { if (confirm("Replace current inputs with hypothetical test data for France, Germany and the Netherlands?")) { update(() => illustrativeState()); toast("Illustrative test inputs loaded"); } }}>
          <FlaskConical className="mr-1.5 h-4 w-4" /> Load illustrative example
        </Button>
      }
    >
      {!demo && <DemoSection />}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card-elevated space-y-6 p-6 sm:p-8 lg:col-span-2">
          <div className="grid gap-5 sm:grid-cols-2">
            <F label="Company name *"><Input maxLength={100} value={p.companyName} onChange={(e) => set("companyName", e.target.value)} placeholder="Acme Software" /></F>
            <F label="Current operating country"><CountryCombobox value={p.homeCountry} onChange={(v) => set("homeCountry", v)} /></F>
          </div>
          <F label="What does your product do? *"><Textarea maxLength={500} rows={3} value={p.product} onChange={(e) => set("product", e.target.value)} placeholder="One or two sentences" /></F>
          <F label="Business model">
            <div className="grid grid-cols-3 gap-2">
              {(["B2B", "B2C", "Hybrid"] as BusinessModel[]).map((m) => (
                <button key={m} type="button" onClick={() => setModel(m)}
                  className={`rounded-lg border px-3 py-3 text-left transition-all ${p.businessModel === m ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card hover:border-primary/40"}`}>
                  <div className="font-medium">{m}</div>
                  <div className={`text-xs ${p.businessModel === m ? "text-primary-foreground/75" : "text-muted-foreground"}`}>
                    {m === "B2B" ? "Sell to businesses" : m === "B2C" ? "Sell to consumers" : "Both audiences"}
                  </div>
                </button>
              ))}
            </div>
          </F>
          <div className="grid gap-5 sm:grid-cols-2">
            <Sel label="SaaS category" value={p.category} onChange={(v) => set("category", v)} options={CATEGORIES} />
            <Sel label="Company stage" value={p.stage} onChange={(v) => set("stage", v)} options={STAGES} />
            <Sel label="Expansion objective" value={p.objective} onChange={(v) => set("objective", v)} options={OBJECTIVES} />
            <F label="Expansion budget (EUR, optional)"><Input type="number" min={0} value={p.budget} onChange={(e) => set("budget", e.target.value)} placeholder="e.g. 500000" /></F>
          </div>
          <F label={`Target customers${multi ? " (select all that apply)" : ""}`}>
            <div className="space-y-2">
              {showB2B && <SegRow title={multi ? "Businesses" : undefined} items={[...B2B_SEG, multi ? `B2B ${OTHER}` : OTHER]} selected={segs} onToggle={toggleSeg} />}
              {showB2C && <SegRow title={multi ? "Consumers" : undefined} items={[...B2C_SEG, multi ? `B2C ${OTHER}` : OTHER]} selected={segs} onToggle={toggleSeg} />}
              {hasOther && <Input maxLength={100} placeholder="Describe your target customers" value={p.targetCustom}
                onChange={(e) => { const v = e.target.value; update((s) => ({ ...s, profile: { ...s.profile, targetCustom: v, targetCustomers: syncTarget(s.profile.targetSegments, v) } })); }} />}
              {!segs.length && p.targetCustomers && <p className="text-xs text-muted-foreground">Previously entered: “{p.targetCustomers}”</p>}
            </div>
          </F>
          <div className="grid gap-5 sm:grid-cols-2">
            {showB2B && <F label="Average annual contract value (EUR, optional)"><Input type="number" min={0} value={p.acv} onChange={(e) => set("acv", e.target.value)} placeholder="e.g. 6000" /></F>}
            {showB2C && (
              <F label="Subscription price (EUR, optional)">
                <div className="flex gap-2">
                  <Input type="number" min={0} step="any" value={p.subPrice} onChange={(e) => set("subPrice", e.target.value)} placeholder="e.g. 9.99" />
                  <div className="flex rounded-md border p-0.5">
                    {(["Monthly", "Annual"] as const).map((b) => (
                      <button key={b} type="button" onClick={() => set("billing", b)} className={`rounded px-2.5 text-xs transition-colors ${p.billing === b ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{b}</button>
                    ))}
                  </div>
                </div>
              </F>
            )}
          </div>
        </section>
        <aside className="card-elevated h-fit space-y-4 bg-secondary/40 p-6">
          <h2 className="text-xl">How it works</h2>
          <ol className="space-y-3 text-sm text-muted-foreground">
            <li><b className="text-foreground">1.</b> Pick 2–5 European markets.</li>
            <li><b className="text-foreground">2.</b> Review a criteria template tailored to {p.businessModel} SaaS and adjust weights.</li>
            <li><b className="text-foreground">3.</b> Enter your own market data with sources. Nothing is auto-filled or invented.</li>
            <li><b className="text-foreground">4.</b> Compare markets with deterministic weighted scoring and feasibility checks.</li>
          </ol>
          <p className="border-t pt-4 text-xs text-muted-foreground">No AI is used for scoring. Every number comes from your inputs.</p>
        </aside>
      </div>
      <StepNav next="/markets" disabled={!ok} hint={ok ? undefined : "Company name and product description are required"} />
    </Shell>
  );
}

function SegRow({ title, items, selected, onToggle }: { title?: string | undefined; items: string[]; selected: string[]; onToggle: (s: string) => void }) {
  return (
    <div>
      {title && <p className="mb-1.5 text-xs uppercase tracking-wider text-muted-foreground">{title}</p>}
      <div className="flex flex-wrap gap-2">
        {items.map((it) => {
          const on = selected.includes(it);
          return (
            <button key={it} type="button" aria-pressed={on} onClick={() => onToggle(it)}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${on ? "border-teal bg-teal-soft text-foreground" : "bg-card text-muted-foreground hover:border-teal/50 hover:text-foreground"}`}>
              {it.replace(/^B2[BC] /, "")}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-sm font-medium">{label}</Label>{children}</div>;
}
function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <F label={label}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
        <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
      </Select>
    </F>
  );
}
