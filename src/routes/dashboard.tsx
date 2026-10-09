import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { AlertTriangle, Ban, Info, Scale, Trophy } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis, Legend } from "recharts";
import { Shell, StepNav } from "@/components/me/Shell";
import { useStore } from "@/lib/me/store";
import { compute, MIN_COMPLETENESS } from "@/lib/me/scoring";
import { countryName, flag, formatValue, normalizeWeights, setWeightBalanced } from "@/lib/me/model";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Comparison Dashboard — MarketEntry AI" },
      { name: "description", content: "Weighted market-attractiveness rankings, score breakdowns, data completeness and feasibility risks." },
      { property: "og:title", content: "Comparison Dashboard — MarketEntry AI" },
      { property: "og:description", content: "Interactive weighted comparison of European markets for SaaS expansion." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "oklch(0.5 0.05 255)", "oklch(0.75 0.08 65)", "oklch(0.7 0.07 175)", "oklch(0.7 0.08 20)", "oklch(0.75 0.04 290)", "oklch(0.6 0.02 85)", "oklch(0.45 0.06 140)"];
const fmt = (n: number | null, d = 1) => (n === null ? "—" : n.toFixed(d));

function Dashboard() {
  const { state, update } = useStore();
  const r = useMemo(() => compute(state), [state]);
  const order = r.ranked ?? r.countries;

  if (state.countries.length < 2) return <Shell title="Comparison dashboard"><p className="text-muted-foreground">Select at least 2 markets to compare.</p><StepNav prev="/markets" /></Shell>;

  const scoreData = order.map((c) => ({ name: `${flag(c.country)} ${countryName(c.country)}`, score: c.score === null ? 0 : +c.score.toFixed(1), completeness: Math.round(c.completeness * 100) }));
  const breakdownData = order.map((c) => {
    const row: Record<string, number | string> = { name: countryName(c.country) };
    c.breakdown.forEach((b) => { row[b.criterion.name] = b.normalized === null || c.coveredWeight === 0 ? 0 : +((b.normalized * b.criterion.weight) / c.coveredWeight).toFixed(2); });
    return row;
  });

  return (
    <Shell title="Comparison dashboard" subtitle="All scores are calculated in your browser from the data you entered. Adjust weights to see rankings update instantly.">
      {r.rankReason ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div>
            <p className="font-medium">{r.totalWeight === 100 ? "Insufficient data to rank confidently" : "Ranking paused"}</p>
            <p className="text-muted-foreground">{r.rankReason} Partial scores below are shown for reference only. <Link to="/data" className="underline">Add market data</Link>.</p>
            {r.totalWeight !== 100 && <Button size="sm" className="mt-2" onClick={() => update((s) => ({ ...s, criteria: normalizeWeights(s.criteria) }))}><Scale className="mr-1.5 h-4 w-4" />Normalize weights</Button>}
          </div>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-6">
          {/* Ranking cards */}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {order.map((c, i) => (
              <div key={c.country} className="card-elevated p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="num text-xs uppercase tracking-widest text-muted-foreground">{r.ranked ? `Rank #${i + 1}` : "Unranked"}</p>
                    <h3 className="mt-1 text-xl">{flag(c.country)} {countryName(c.country)}</h3>
                  </div>
                  {r.ranked && i === 0 && <Trophy className="h-5 w-5 text-warning" />}
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="num text-4xl font-medium text-primary">{fmt(c.score)}</span>
                  <span className="text-sm text-muted-foreground">/ 100</span>
                </div>
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-xs"><Tip text={`Share of total criterion weight covered by usable data. Ranking requires ≥${MIN_COMPLETENESS * 100}%.`}>Data completeness</Tip><span className="num">{Math.round(c.completeness * 100)}%</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full transition-all ${c.completeness >= MIN_COMPLETENESS ? "bg-success" : "bg-warning"}`} style={{ width: `${c.completeness * 100}%` }} /></div>
                </div>
                {(c.blocked.length > 0 || c.unverified.length > 0) && (
                  <div className="mt-3 space-y-1 text-xs">
                    {c.blocked.length > 0 && <p className="flex items-center gap-1.5 text-destructive"><Ban className="h-3.5 w-3.5" />{c.blocked.length} blocked requirement(s)</p>}
                    {c.unverified.length > 0 && <p className="flex items-center gap-1.5 text-accent-foreground"><AlertTriangle className="h-3.5 w-3.5" />{c.unverified.length} unverified requirement(s)</p>}
                  </div>
                )}
              </div>
            ))}
          </div>

          <Panel title="Weighted score comparison" tip="Score = Σ(normalized criterion score × weight) ÷ Σ(weights with usable data). Range 0–100.">
            <ResponsiveContainer width="100%" height={Math.max(160, scoreData.length * 56)}>
              <BarChart data={scoreData} layout="vertical" margin={{ left: 10, right: 30 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <RTooltip cursor={{ fill: "var(--muted)" }} contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} formatter={(v, _n, p) => [`${v} (completeness ${p.payload.completeness}%)`, "Score"]} />
                <Bar dataKey="score" radius={[0, 6, 6, 0]} animationDuration={400}>
                  {scoreData.map((d, i) => <Cell key={d.name} fill={r.ranked && i === 0 ? "var(--chart-1)" : "oklch(0.6 0.06 255)"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Panel>

          <Panel title="Score breakdown by criterion" tip="Each segment is that criterion's contribution to the overall score (normalized score × weight ÷ covered weight).">
            <ResponsiveContainer width="100%" height={Math.max(200, breakdownData.length * 56 + 60)}>
              <BarChart data={breakdownData} layout="vertical" margin={{ left: 10, right: 30 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <RTooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {state.criteria.map((c, i) => <Bar key={c.id} dataKey={c.name} stackId="a" fill={COLORS[i % COLORS.length]} animationDuration={400} />)}
              </BarChart>
            </ResponsiveContainer>
          </Panel>

          <Panel title="Criterion-by-criterion comparison" tip="Raw value entered, with the normalized 0–100 score below. Normalization is relative to the selected markets.">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="py-2 pr-4 font-medium">Criterion</th><th className="py-2 pr-4 font-medium">Weight</th>
                    {order.map((c) => <th key={c.country} className="py-2 pr-4 font-medium">{flag(c.country)} {c.country}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {state.criteria.map((cr, ci) => {
                    const cells = order.map((c) => c.breakdown[ci]!);
                    const best = Math.max(...cells.map((b) => b.normalized ?? -1));
                    return (
                      <tr key={cr.id} className="border-b last:border-0">
                        <td className="py-2.5 pr-4"><Tip text={cr.description}>{cr.name}</Tip></td>
                        <td className="num py-2.5 pr-4">{cr.weight}%</td>
                        {cells.map((b, i) => (
                          <td key={i} className="py-2.5 pr-4">
                            {b.raw === null ? <span className="text-xs italic text-muted-foreground">Data unavailable</span> : (
                              <>
                                <div className="num">{formatValue(b.raw, cr.unit)}</div>
                                <div className={`num text-xs ${b.normalized !== null && b.normalized === best && best > 0 ? "font-medium text-success" : "text-muted-foreground"}`}>{b.normalized === null ? b.reason : `${fmt(b.normalized, 0)} pts`}</div>
                              </>
                            )}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <div className="grid gap-4 md:grid-cols-2">
            {order.map((c) => (
              <div key={c.country} className="card-elevated p-5">
                <h3 className="mb-3 text-lg">{flag(c.country)} {countryName(c.country)}</h3>
                <List title="Strengths" empty="No criterion scored ≥ 60" items={c.strengths.map((b) => `${b.criterion.name} (${fmt(b.normalized, 0)})`)} cls="text-success" />
                <List title="Weaknesses" empty="No criterion scored ≤ 40" items={c.weaknesses.map((b) => `${b.criterion.name} (${fmt(b.normalized, 0)})`)} cls="text-destructive" />
                <List title="Market-entry risks" empty="All feasibility checks verified" items={[...c.blocked.map((l) => `Blocked: ${l}`), ...c.unverified.map((l) => `Unverified: ${l}`)]} cls="text-accent-foreground" />
                {c.breakdown.some((b) => b.normalized === null) && <List title="Missing data" items={c.breakdown.filter((b) => b.normalized === null).map((b) => `${b.criterion.name} — ${b.reason}`)} cls="text-muted-foreground" />}
              </div>
            ))}
          </div>

          <Panel title="Method & assumptions">
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              <li>Numeric indicators are min–max normalized across the selected markets: the best market scores 100, the weakest 0. Scores are therefore relative to this comparison set, not absolute.</li>
              <li>Directionality is applied per criterion (e.g. lower acquisition cost and lower entry cost score higher).</li>
              <li>Qualitative 1–5 assessments map linearly: 1 → 0, 3 → 50, 5 → 100.</li>
              <li>Numeric criteria need values from at least 2 markets to be compared; otherwise they are excluded.</li>
              <li>Missing data is never imputed. Overall scores use only covered criteria, re-weighted by covered weight; markets below {MIN_COMPLETENESS * 100}% completeness are not ranked.</li>
              <li>Feasibility checks do not change scores — blocked and unverified requirements are flagged separately and must be resolved before entry.</li>
              <li>Values marked “User assumption” have no source recorded and should be validated.</li>
            </ul>
          </Panel>
        </div>

        <aside className="lg:sticky lg:top-32 lg:h-fit">
          <div className="card-elevated p-5">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-lg">Adjust weights</h2>
              <span className={`num text-sm ${r.totalWeight === 100 ? "text-success" : "text-warning"}`}>{r.totalWeight}%</span>
            </div>
            <p className="mb-4 text-xs text-muted-foreground">Moving a slider rebalances the others proportionally to keep a 100% total.</p>
            <div className="space-y-4">
              {state.criteria.map((c) => (
                <div key={c.id}>
                  <div className="mb-1.5 flex justify-between text-xs"><Tip text={c.description}>{c.name}</Tip><span className="num">{c.weight}%</span></div>
                  <Slider value={[c.weight]} min={0} max={100} step={1} onValueChange={([v = 0]) => update((s) => ({ ...s, criteria: setWeightBalanced(s.criteria, c.id, v) }))} />
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
      <StepNav prev="/data" />
    </Shell>
  );
}

function Panel({ title, tip, children }: { title: string; tip?: string; children: React.ReactNode }) {
  return (
    <section className="card-elevated p-5">
      <h2 className="mb-4 flex items-center gap-2 text-lg">{title}{tip && <Tooltip><TooltipTrigger aria-label="More info"><Info className="h-4 w-4 text-muted-foreground" /></TooltipTrigger><TooltipContent className="max-w-xs">{tip}</TooltipContent></Tooltip>}</h2>
      {children}
    </section>
  );
}
function Tip({ text, children }: { text: string; children: React.ReactNode }) {
  return <Tooltip><TooltipTrigger className="cursor-help text-left underline decoration-dotted decoration-muted-foreground/50 underline-offset-2">{children}</TooltipTrigger><TooltipContent className="max-w-xs">{text}</TooltipContent></Tooltip>;
}
function List({ title, items, empty, cls }: { title: string; items: string[]; empty?: string; cls: string }) {
  if (!items.length && !empty) return null;
  return (
    <div className="mb-3 last:mb-0">
      <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{title}</p>
      {items.length ? <ul className={`space-y-0.5 text-sm ${cls}`}>{items.map((t) => <li key={t}>• {t}</li>)}</ul> : <p className="text-sm text-muted-foreground">{empty}</p>}
    </div>
  );
}
