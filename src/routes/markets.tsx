import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { Shell, StepNav } from "@/components/me/Shell";
import { useStore } from "@/lib/me/store";
import { COUNTRIES, countryName, defaultChecks, flag } from "@/lib/me/model";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/markets")({
  head: () => ({
    meta: [
      { title: "Select Markets — MarketEntry AI" },
      { name: "description", content: "Choose 2 to 5 European markets — EU-27, UK, Switzerland, Norway, Iceland — to compare." },
      { property: "og:title", content: "Select European Markets — MarketEntry AI" },
      { property: "og:description", content: "Choose 2 to 5 European markets to compare for SaaS expansion." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MarketsPage,
});

function MarketsPage() {
  const { state, update } = useStore();
  const [q, setQ] = useState("");
  const sel = state.countries;
  const toggle = (c: string) => {
    if (sel.includes(c)) return update((s) => ({ ...s, countries: s.countries.filter((x) => x !== c) }));
    if (sel.length >= 5) return toast.error("You can compare up to 5 markets");
    update((s) => ({ ...s, countries: [...s.countries, c], feasibility: { ...s.feasibility, [c]: s.feasibility[c] ?? defaultChecks() } }));
  };
  const list = COUNTRIES.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) || c.code.toLowerCase() === q.toLowerCase());

  return (
    <Shell title="Select markets to compare" subtitle="Choose 2–5 European markets to compare. Official data availability varies by country — non-EU markets and some size bands have no Eurostat figures, and those inputs will need your own values.">
      <div className="card-elevated mb-6 p-5">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-medium">Selected <span className="num text-muted-foreground">({sel.length}/5)</span></span>
          {sel.length < 2 && <span className="text-xs text-warning">Select at least 2</span>}
        </div>
        <div className="flex min-h-10 flex-wrap gap-2">
          {sel.length === 0 && <span className="text-sm text-muted-foreground">No markets selected yet.</span>}
          {sel.map((c) => (
            <span key={c} className="fade-in-up inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 py-1 pl-3 pr-1 text-sm">
              {flag(c)} {countryName(c)}
              <button aria-label={`Remove ${countryName(c)}`} onClick={() => toggle(c)} className="rounded-full p-1 hover:bg-primary/10"><X className="h-3.5 w-3.5" /></button>
            </span>
          ))}
        </div>
      </div>
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder="Search countries…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {list.map((c) => {
          const on = sel.includes(c.code);
          return (
            <button key={c.code} onClick={() => toggle(c.code)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-all ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40"}`}>
              <span className="text-lg">{flag(c.code)}</span>
              <span className="flex-1 truncate">{c.name}</span>
              {!c.eu && <span className={`text-[10px] uppercase ${on ? "text-primary-foreground/70" : "text-muted-foreground"}`}>non-EU</span>}
            </button>
          );
        })}
        {list.length === 0 && <p className="col-span-full text-sm text-muted-foreground">No matching country.</p>}
      </div>
      <StepNav prev="/" next="/framework" disabled={sel.length < 2} hint={sel.length < 2 ? "Select at least 2 markets" : undefined} />
    </Shell>
  );
}
