import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Upload, Eraser, Plus, Trash2, LayoutList, Table2, HelpCircle, RotateCcw } from "lucide-react";
import { Shell, StepNav } from "@/components/me/Shell";
import { GuidedDialog } from "@/components/me/GuidedDialog";
import { OfficialPreview } from "@/components/me/OfficialPreview";
import { Generator } from "@/components/me/Generator";
import { GEN_LABEL, genLabelKey, isAdjusted } from "@/lib/me/generate";
import { useStore } from "@/lib/me/store";
import { countryName, emptyPoint, flag, originOf, ORIGIN_LABEL, type CheckStatus, type Criterion, type DataPoint, type Origin } from "@/lib/me/model";
import { GUIDANCE, GUIDES } from "@/lib/me/guided";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  Unverified: "bg-warning-soft text-warning-text border-warning/30",
  Blocked: "bg-danger-soft text-destructive border-destructive/30",
};
const ORIGIN_STYLE: Record<Origin | "missing", string> = {
  public: "bg-success-soft text-success",
  estimate: "bg-teal-soft text-teal",
  assumption: "bg-warning-soft text-warning-text",
  missing: "bg-danger-soft text-destructive",
};
const ORIGIN_HELP: Record<Origin | "missing", string> = {
  public: "From an official or published source (e.g. Eurostat, national statistics). Add the source and year.",
  estimate: "Your company's own calculation or internal data, e.g. revenue potential or expected CAC.",
  assumption: "A judgement or rough guess without a source. Validate before deciding.",
  missing: "No value yet. Excluded from scoring — never estimated for you.",
};

type SetPoint = (k: string, id: string, patch: Partial<DataPoint>) => void;

function DataPage() {
  const { state, update } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState(state.countries[0] ?? "");
  const [view, setView] = useState<"country" | "table">("country");

  const setPoint: SetPoint = (k, id, patch) =>
    update((s) => ({ ...s, data: { ...s.data, [k]: { ...s.data[k], [id]: { ...(s.data[k]?.[id] ?? emptyPoint()), ...patch } } } }));

  // CSV format (unchanged): country,criterion_id,value,source,year,notes
  const onCsv = async (f: File) => {
    const text = await f.text();
    const rows = text.split(/\r?\n/).filter((l) => l.trim());
    let ok = 0, bad = 0;
    const next = structuredClone(state.data);
    for (const [i, line] of rows.entries()) {
      const cols = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
      if (i === 0 && cols[0]?.toLowerCase() === "country") continue;
      const [cc = "", cid = "", val = "", source = "", year = "", notes = ""] = cols;
      const code = cc.toUpperCase();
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
  const totalCells = state.countries.length * state.criteria.length;
  const missingCells = state.countries.reduce((n, k) => n + state.criteria.filter((c) => state.data[k]?.[c.id]?.value == null).length, 0);

  return (
    <Shell
      title="Market data"
      subtitle="Generate a preliminary assessment, review the suggested values and adjust any assumptions. Empty fields stay “Not provided” and are excluded from scoring."
      actions={
        <div className="flex flex-col items-end gap-1">
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onCsv(f); e.target.value = ""; }} />
          <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Upload className="mr-1.5 h-4 w-4" />Import CSV</Button>
          <span className="num text-[11px] text-muted-foreground">country,criterion_id,value,source,year,notes</span>
        </div>
      }
    >
      <Generator />
      <section className="card-elevated mb-6 p-5">
        <p className="mb-3 text-sm font-medium">Four kinds of input</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(["public", "estimate", "assumption", "missing"] as const).map((o) => (
            <div key={o} className="rounded-lg border p-3">
              <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${ORIGIN_STYLE[o]}`}>{ORIGIN_LABEL[o]}</span>
              <p className="mt-2 text-xs text-muted-foreground">{ORIGIN_HELP[o]}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground"><span className="num text-foreground">{missingCells}</span> of <span className="num">{totalCells}</span> values missing</p>
        <div className="flex rounded-lg border bg-card p-0.5" role="tablist">
          {([["country", LayoutList, "Country by country"], ["table", Table2, "Comparison table"]] as const).map(([v, Icon, l]) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
              <Icon className="h-4 w-4" />{l}
            </button>
          ))}
        </div>
      </div>

      {view === "table" ? <CompareTable setPoint={setPoint} /> : (
        <Tabs value={active} onValueChange={setTab}>
          <TabsList className="mb-4 h-auto flex-wrap">
            {state.countries.map((k) => {
              const filled = state.criteria.filter((c) => state.data[k]?.[c.id]?.value != null).length;
              return <TabsTrigger key={k} value={k} className="gap-2">{flag(k)} {countryName(k)} <span className={`num text-xs ${filled === state.criteria.length ? "text-success" : "text-muted-foreground"}`}>{filled}/{state.criteria.length}</span></TabsTrigger>;
            })}
          </TabsList>
          {state.countries.map((k) => (
            <TabsContent key={k} value={k} className="space-y-6">
              <div className="card-elevated divide-y">
                {state.criteria.map((c) => <Row key={c.id} c={c} k={k} p={state.data[k]?.[c.id] ?? emptyPoint()} set={(patch) => setPoint(k, c.id, patch)} />)}
              </div>
              <OfficialPreview country={k} model={state.criteriaModel} profile={state.profile} criteria={state.criteria} points={state.data[k] ?? {}} onAccept={(cid, p) => setPoint(k, cid, p)} />
              <Feasibility k={k} />
            </TabsContent>
          ))}
        </Tabs>
      )}
      <StepNav prev="/framework" next="/dashboard" nextLabel="View dashboard" />
    </Shell>
  );
}

function ValueInput({ c, p, set, compact }: { c: Criterion; p: DataPoint; set: (patch: Partial<DataPoint>) => void; compact?: boolean }) {
  if (c.unit === "score")
    return (
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} onClick={() => set({ value: p.value === n ? null : n, guided: undefined })}
            className={`num rounded-md border text-sm transition-colors ${compact ? "h-7 w-7" : "h-9 w-9"} ${p.value === n ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40"}`}>{n}</button>
        ))}
        {p.value !== null && !Number.isInteger(p.value) && <span className="num self-center pl-1 text-xs text-teal">{p.value}</span>}
      </div>
    );
  return (
    <div className="relative w-full">
      {c.unit === "currency" && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">€</span>}
      <Input type="number" min={0} max={c.unit === "percent" ? 100 : undefined} step="any"
        className={`num ${compact ? "h-8 min-w-28" : ""} ${c.unit === "currency" ? "pl-7" : ""} ${c.unit === "percent" ? "pr-8" : ""} ${p.value === null ? "border-dashed" : ""}`}
        placeholder="Not provided" value={p.value ?? ""}
        onChange={(e) => { const raw = e.target.value; const n = raw === "" ? null : Number(raw); set({ value: n === null || !Number.isFinite(n) ? null : c.unit === "percent" ? Math.min(100, Math.max(0, n)) : Math.max(0, n) }); }} />
      {c.unit === "percent" && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>}
    </div>
  );
}

const GEN_STYLE: Record<string, string> = {
  official: "bg-success-soft text-success", proxy: "bg-teal-soft text-teal", scenario: "bg-secondary text-foreground",
  illustrative: "bg-warning-soft text-warning-text", needs_input: "bg-danger-soft text-destructive", adjusted: "bg-primary/10 text-primary",
};
function OriginTag({ p }: { p: DataPoint }) {
  const g = genLabelKey(p);
  if (g) return <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${GEN_STYLE[g]}`}>{GEN_LABEL[g]}</span>;
  const o = originOf(p);
  return <span className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${ORIGIN_STYLE[o]}`}>{ORIGIN_LABEL[o]}</span>;
}

function Row({ c, k, p, set }: { c: Criterion; k: string; p: DataPoint; set: (patch: Partial<DataPoint>) => void }) {
  const has = p.value !== null;
  const guide = GUIDANCE[c.id];
  return (
    <div className={`grid gap-3 p-4 lg:grid-cols-[1.3fr_1fr_1.4fr] ${has ? "" : "bg-danger-soft/30"}`}>
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{c.name}</span>
          <span className="num text-xs text-muted-foreground">{c.weight}%</span>
          <OriginTag p={p} />
          {guide && <Tooltip><TooltipTrigger aria-label="Guidance"><HelpCircle className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger><TooltipContent className="max-w-xs">{guide}</TooltipContent></Tooltip>}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{c.description}</p>
        {has && (p.source || p.year) && <p className="mt-1 truncate text-xs text-foreground/70">Source: {p.source || "—"}{p.year ? ` (${p.year})` : ""}</p>}
        {p.generated && <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
          <p>{isAdjusted(p) ? `Original suggestion: ${p.generated.value ?? "Needs input"} — ` : ""}{p.generated.basis}</p>
          {p.generated.formula && <p className="num text-foreground/80">{p.generated.formula}</p>}
          {p.generated.assumptions && <ul className="list-disc pl-4">{p.generated.assumptions.map((x) => <li key={x}>{x}</li>)}</ul>}
          {isAdjusted(p) && p.generated.kind !== "needs_input" && <button className="inline-flex items-center gap-1 text-primary underline" onClick={() => set({ ...p, value: p.generated!.value, guided: undefined })}><RotateCcw className="h-3 w-3" />Restore suggestion</button>}
        </div>}
        {p.official && !p.generated && <p className="mt-1 text-xs text-teal">Eurostat proxy: <span className="num">{p.official.value}</span> ({p.official.year}){p.official.value !== p.value ? " — your value differs" : ""}</p>}
      </div>
      <div className="flex items-center gap-2">
        <ValueInput c={c} p={p} set={set} />
        <GuidedDialog c={c} p={p} country={countryName(k)} onSave={set} compact />
        {has && <Button variant="ghost" size="icon" aria-label="Clear value" onClick={() => set({ ...emptyPoint(), generated: p.generated })}><Eraser className="h-4 w-4" /></Button>}
      </div>
      <div className="grid grid-cols-[1fr_5rem] gap-2">
        <Input maxLength={300} placeholder="Source name or URL" value={p.source} onChange={(e) => set({ source: e.target.value })} />
        <Input maxLength={10} placeholder="Year" value={p.year} onChange={(e) => set({ year: e.target.value })} />
        <Input maxLength={500} placeholder="Notes" value={p.notes} onChange={(e) => set({ notes: e.target.value })} />
        <Select value={p.origin ?? "auto"} onValueChange={(v) => set({ origin: v === "auto" ? undefined : (v as Origin) })}>
          <SelectTrigger className="h-9 px-2 text-xs" aria-label="Input type"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">Auto</SelectItem>
            <SelectItem value="public">Public</SelectItem>
            <SelectItem value="estimate">Estimate</SelectItem>
            <SelectItem value="assumption">Assumption</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

function CompareTable({ setPoint }: { setPoint: SetPoint }) {
  const { state } = useStore();
  return (
    <div className="card-elevated overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-secondary/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
            <th className="sticky left-0 bg-secondary/50 p-3 font-medium">Criterion</th>
            {state.countries.map((k) => <th key={k} className="p-3 font-medium">{flag(k)} {countryName(k)}</th>)}
          </tr>
        </thead>
        <tbody>
          {state.criteria.map((c) => (
            <tr key={c.id} className="border-b last:border-0 align-top">
              <td className="sticky left-0 bg-card p-3">
                <div className="flex items-center gap-1.5 font-medium">
                  {c.name}
                  <Tooltip><TooltipTrigger aria-label="About this criterion"><HelpCircle className="h-3.5 w-3.5 text-muted-foreground" /></TooltipTrigger><TooltipContent className="max-w-xs">{c.description}{GUIDANCE[c.id] ? ` ${GUIDANCE[c.id]}` : ""}</TooltipContent></Tooltip>
                </div>
                <span className="num text-xs text-muted-foreground">{c.weight}%</span>
              </td>
              {state.countries.map((k) => {
                const p = state.data[k]?.[c.id] ?? emptyPoint();
                const set = (patch: Partial<DataPoint>) => setPoint(k, c.id, patch);
                return (
                  <td key={k} className={`min-w-44 p-3 ${p.value === null ? "bg-danger-soft/30" : ""}`}>
                    <div className="flex items-center gap-1.5">
                      <ValueInput c={c} p={p} set={set} compact />
                      {GUIDES[c.id] && <GuidedDialog c={c} p={p} country={countryName(k)} onSave={set} compact />}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <OriginTag p={p} />
                      {p.value !== null && <span className="truncate text-[11px] text-muted-foreground" title={p.source}>{p.source ? `${p.source.slice(0, 24)}${p.source.length > 24 ? "…" : ""}` : "No source"}{p.year ? ` · ${p.year}` : ""}</span>}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Feasibility({ k }: { k: string }) {
  const { state, update } = useStore();
  const checks = state.feasibility[k] ?? [];
  const [label, setLabel] = useState("");
  const setChecks = (f: typeof checks) => update((s) => ({ ...s, feasibility: { ...s.feasibility, [k]: f } }));
  return (
    <div className="card-elevated p-5">
      <h2 className="text-xl">Feasibility &amp; risk checks — {countryName(k)}</h2>
      <p className="mb-4 text-sm text-muted-foreground">Mandatory requirements, kept separate from attractiveness scoring. Unverified items are never treated as satisfied; blocked items are flagged next to rankings.</p>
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
