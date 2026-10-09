import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Upload, Eraser, Plus, Trash2 } from "lucide-react";
import { Shell, StepNav } from "@/components/me/Shell";
import { useStore } from "@/lib/me/store";
import { countryName, emptyPoint, flag, type CheckStatus, type Criterion, type DataPoint } from "@/lib/me/model";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

export const Route = createFileRoute("/data")({
  head: () => ({
    meta: [
      { title: "Market Data — MarketEntry AI" },
      { name: "description", content: "Enter sourced market indicators, assumptions and feasibility checks for each selected country." },
      { property: "og:title", content: "Market Data — MarketEntry AI" },
      { property: "og:description", content: "Record sourced market data and feasibility checks per European country." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DataPage,
});

const STATUS_STYLE: Record<CheckStatus, string> = {
  Verified: "bg-success-soft text-success border-success/30",
  Unverified: "bg-warning-soft text-accent-foreground border-warning/30",
  Blocked: "bg-danger-soft text-destructive border-destructive/30",
};

function DataPage() {
  const { state, update } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState(state.countries[0] ?? "");

  const setPoint = (k: string, id: string, patch: Partial<DataPoint>) =>
    update((s) => ({ ...s, data: { ...s.data, [k]: { ...s.data[k], [id]: { ...(s.data[k]?.[id] ?? emptyPoint()), ...patch } } } }));

  const onCsv = async (f: File) => {
    const text = await f.text();
    const rows = text.split(/\r?\n/).filter((l) => l.trim());
    let ok = 0, bad = 0;
    const next = structuredClone(state.data);
    for (const [i, line] of rows.entries()) {
      const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      if (i === 0 && cols[0]?.toLowerCase() === "country") continue;
      const [cc = "", cid = "", val = "", source = "", year = "", notes = ""] = cols;
      const code = cc?.toUpperCase();
      const n = val === "" ? null : Number(val);
      if (!state.countries.includes(code) || !state.criteria.some((c) => c.id === cid) || (n !== null && !Number.isFinite(n))) { bad++; continue; }
      next[code] ??= {};
      next[code][cid] = { value: n, source: source.slice(0, 300), year: year.slice(0, 10), notes: notes.slice(0, 500) };
      ok++;
    }
    update((s) => ({ ...s, data: next }));
    toast[bad ? "warning" : "success"](`Imported ${ok} value(s)${bad ? `, skipped ${bad} invalid row(s)` : ""}`);
  };

  if (state.countries.length === 0) return <Shell title="Market data"><p className="text-muted-foreground">Select markets first.</p><StepNav prev="/markets" /></Shell>;
  const active = state.countries.includes(tab) ? tab : state.countries[0]!;

  return (
    <Shell
      title="Market data"
      subtitle="Enter values you have researched. Empty fields stay marked “Not provided” and are excluded from scoring — never estimated."
      actions={
        <div className="flex flex-col items-end gap-1">
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onCsv(f); e.target.value = ""; }} />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Upload className="mr-1.5 h-4 w-4" />Import CSV</Button>
          <span className="num text-[11px] text-muted-foreground">country,criterion_id,value,source,year,notes</span>
        </div>
      }
    >
      <Tabs value={active} onValueChange={setTab}>
        <TabsList className="mb-4 h-auto flex-wrap">
          {state.countries.map((k) => {
            const filled = state.criteria.filter((c) => state.data[k]?.[c.id]?.value != null).length;
            return <TabsTrigger key={k} value={k} className="gap-2">{flag(k)} {countryName(k)} <span className="num text-xs text-muted-foreground">{filled}/{state.criteria.length}</span></TabsTrigger>;
          })}
        </TabsList>
        {state.countries.map((k) => (
          <TabsContent key={k} value={k} className="space-y-6">
            <div className="card-elevated divide-y">
              {state.criteria.map((c) => <Row key={c.id} c={c} p={state.data[k]?.[c.id] ?? emptyPoint()} set={(patch) => setPoint(k, c.id, patch)} />)}
            </div>
            <Feasibility k={k} />
          </TabsContent>
        ))}
      </Tabs>
      <StepNav prev="/framework" next="/dashboard" nextLabel="View dashboard" />
    </Shell>
  );
}

function Row({ c, p, set }: { c: Criterion; p: DataPoint; set: (patch: Partial<DataPoint>) => void }) {
  const has = p.value !== null;
  const sourced = has && p.source.trim();
  return (
    <div className="grid gap-3 p-4 lg:grid-cols-[1.3fr_1fr_1.4fr]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{c.name}</span>
          <span className="num text-xs text-muted-foreground">{c.weight}%</span>
          {!has ? <Tag cls="bg-muted text-muted-foreground">Not provided</Tag> : sourced ? <Tag cls="bg-success-soft text-success">Sourced</Tag> : <Tag cls="bg-warning-soft text-accent-foreground">User assumption</Tag>}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{c.description}</p>
      </div>
      <div className="flex items-center gap-2">
        {c.unit === "score" ? (
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => set({ value: p.value === n ? null : n })}
                className={`num h-9 w-9 rounded-md border text-sm transition-colors ${p.value === n ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40"}`}>{n}</button>
            ))}
          </div>
        ) : (
          <div className="relative w-full">
            {c.unit === "currency" && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">€</span>}
            <Input type="number" min={0} max={c.unit === "percent" ? 100 : undefined} step="any"
              className={`num ${c.unit === "currency" ? "pl-7" : ""} ${c.unit === "percent" ? "pr-8" : ""}`}
              placeholder="Not provided" value={p.value ?? ""}
              onChange={(e) => { const raw = e.target.value; const n = raw === "" ? null : Number(raw); set({ value: n === null || !Number.isFinite(n) ? null : c.unit === "percent" ? Math.min(100, Math.max(0, n)) : Math.max(0, n) }); }} />
            {c.unit === "percent" && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>}
          </div>
        )}
        {has && <Button variant="ghost" size="icon" aria-label="Clear value" onClick={() => set(emptyPoint())}><Eraser className="h-4 w-4" /></Button>}
      </div>
      <div className="grid grid-cols-[1fr_5rem] gap-2">
        <Input maxLength={300} placeholder="Source name or URL" value={p.source} onChange={(e) => set({ source: e.target.value })} />
        <Input maxLength={10} placeholder="Year" value={p.year} onChange={(e) => set({ year: e.target.value })} />
        <Input className="col-span-2" maxLength={500} placeholder="Notes" value={p.notes} onChange={(e) => set({ notes: e.target.value })} />
      </div>
    </div>
  );
}

const Tag = ({ cls, children }: { cls: string; children: React.ReactNode }) => <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${cls}`}>{children}</span>;

function Feasibility({ k }: { k: string }) {
  const { state, update } = useStore();
  const checks = state.feasibility[k] ?? [];
  const [label, setLabel] = useState("");
  const setChecks = (f: typeof checks) => update((s) => ({ ...s, feasibility: { ...s.feasibility, [k]: f } }));
  return (
    <div className="card-elevated p-5">
      <h2 className="text-xl">Feasibility &amp; risk checks — {countryName(k)}</h2>
      <p className="mb-4 text-sm text-muted-foreground">Unverified requirements are never treated as satisfied. Blocked items are flagged next to rankings.</p>
      <div className="space-y-2">
        {checks.map((ch) => (
          <div key={ch.id} className="grid items-center gap-2 rounded-lg border p-3 md:grid-cols-[1.2fr_auto_1fr_auto]">
            <span className="text-sm">{ch.label}</span>
            <div className="flex gap-1">
              {(["Verified", "Unverified", "Blocked"] as CheckStatus[]).map((st) => (
                <button key={st} onClick={() => setChecks(checks.map((x) => x.id === ch.id ? { ...x, status: st } : x))}
                  className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${ch.status === st ? STATUS_STYLE[st] : "bg-card text-muted-foreground hover:bg-secondary"}`}>{st}</button>
              ))}
            </div>
            <Input maxLength={300} placeholder="Note" value={ch.note} onChange={(e) => setChecks(checks.map((x) => x.id === ch.id ? { ...x, note: e.target.value } : x))} />
            <Button variant="ghost" size="icon" aria-label="Remove check" onClick={() => setChecks(checks.filter((x) => x.id !== ch.id))}><Trash2 className="h-4 w-4" /></Button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Input maxLength={120} placeholder="Add a requirement…" value={label} onChange={(e) => setLabel(e.target.value)} />
        <Button variant="outline" disabled={!label.trim()} onClick={() => { setChecks([...checks, { id: `c${Date.now()}`, label: label.trim(), status: "Unverified", note: "" }]); setLabel(""); }}><Plus className="mr-1 h-4 w-4" />Add</Button>
      </div>
    </div>
  );
}
