import { createFileRoute } from "@tanstack/react-router";
import { FlaskConical } from "lucide-react";
import { Shell, StepNav } from "@/components/me/Shell";
import { useStore } from "@/lib/me/store";
import { templateFor, type BusinessModel, type Profile } from "@/lib/me/model";
import { illustrativeState } from "@/lib/me/example";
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
const TARGETS = ["SMB", "Mid-market", "Enterprise", "Consumers"];
const STAGES = ["Early-stage", "Growth-stage", "Established"];
const OBJECTIVES = ["Customer Growth", "Revenue Growth", "Low-Cost Entry", "Strategic Positioning"];

function ProfilePage() {
  const { state, update } = useStore();
  const p = state.profile;
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => update((s) => ({ ...s, profile: { ...s.profile, [k]: v } }));

  const setModel = (m: BusinessModel) => {
    if (m === state.criteriaModel) return set("businessModel", m);
    update((s) => ({ ...s, profile: { ...s.profile, businessModel: m }, criteriaModel: m, criteria: templateFor(m) }));
    toast.success(`Evaluation framework switched to the ${m} template`);
  };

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
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card-elevated space-y-5 p-6 lg:col-span-2">
          <div className="grid gap-5 sm:grid-cols-2">
            <F label="Company name *"><Input maxLength={100} value={p.companyName} onChange={(e) => set("companyName", e.target.value)} placeholder="Acme Software" /></F>
            <F label="Current operating country"><Input maxLength={60} value={p.homeCountry} onChange={(e) => set("homeCountry", e.target.value)} placeholder="e.g. Ireland" /></F>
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
            <F label="Target customers">
              <Input list="targets" maxLength={100} value={p.targetCustomers} onChange={(e) => set("targetCustomers", e.target.value)} placeholder="SMB, Enterprise, or describe" />
              <datalist id="targets">{TARGETS.map((t) => <option key={t} value={t} />)}</datalist>
            </F>
            <Sel label="Company stage" value={p.stage} onChange={(v) => set("stage", v)} options={STAGES} />
            <Sel label="Expansion objective" value={p.objective} onChange={(v) => set("objective", v)} options={OBJECTIVES} />
            <F label="Expansion budget (EUR, optional)"><Input type="number" min={0} value={p.budget} onChange={(e) => set("budget", e.target.value)} placeholder="e.g. 500000" /></F>
            <F label="Pricing / annual contract value (EUR, optional)"><Input type="number" min={0} value={p.acv} onChange={(e) => set("acv", e.target.value)} placeholder="e.g. 6000" /></F>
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

function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label className="text-sm font-medium">{label}</Label>{children}</div>;
}
function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <F label={label}>
      <Select value={value || undefined} onValueChange={onChange}>
        <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
        <SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
      </Select>
    </F>
  );
}
