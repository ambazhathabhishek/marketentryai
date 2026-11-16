import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertTriangle, Ban, Info, Scale, Trophy, Lightbulb, ChevronDown } from "lucide-react";
import type { CountryResult, Results } from "@/lib/me/scoring";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis, Legend } from "recharts";
import { Shell, StepNav } from "@/components/me/Shell";
import { useStore } from "@/lib/me/store";
import { compute, MIN_COMPLETENESS } from "@/lib/me/scoring";
import { evidenceState, hasProvisional } from "@/lib/me/generate";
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
  // Evidence-backed results exclude unchanged scenario/illustrative suggestions; the
  // provisional comparison uses every value. Same scoring engine for both.
  const { ev, r, provisional } = useMemo(() => {
    const ev = compute(evidenceState(state));
    const provisional = !ev.ranked && hasProvisional(state);
    return { ev, r: provisional ? compute(state) : ev, provisional };
  }, [state]);
  const insightsR = provisional ? { ...r, ranked: null, rankReason: ev.rankReason } : r;
  const order = r.ranked ?? r.countries;
  const [hover, setHover] = useState<string | null>(null);

  if (state.countries.length < 2) return <Shell title="Comparison dashboard"><p className="text-muted-foreground">Select at least 2 markets to compare.</p><StepNav prev="/markets" /></Shell>;

  const scoreData = order.map((c) => ({ name: `${flag(c.country)} ${countryName(c.country)}`, score: c.score === null ? 0 : +c.score.toFixed(1), completeness: Math.round(c.completeness * 100) }));
  const breakdownData = order.map((c) => {
    const row: Record<string, number | string> = { name: countryName(c.country) };
    c.breakdown.forEach((b) => { row[b.criterion.name] = b.normalized === null || c.coveredWeight === 0 ? 0 : +((b.normalized * b.criterion.weight) / c.coveredWeight).toFixed(2); });
    return row;
  });

  return (
    <Shell title="Comparison dashboard" subtitle="Explore how your market comparison changes when you adjust priorities and assumptions.">
      {provisional && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="font-medium">Illustrative Scenario Comparison</p>
            <p className="text-muted-foreground">Provisional results that depend on calculated scenarios and illustrative assumptions. Adjust weights here or assumptions on <Link to="/data" className="underline">Market data</Link> to see how the order changes. An evidence-backed ranking needs ≥{MIN_COMPLETENESS * 100}% verified evidence per country.</p>
            <div className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
              <p><span className="font-medium">Assessment completeness:</span> <span className="num">{r.countries.map((c) => `${countryName(c.country)} ${Math.round(c.completeness * 100)}%`).join(" · ")}</span></p>
              <p><span className="font-medium">Verified evidence coverage:</span> <span className="num">{ev.countries.map((c) => `${countryName(c.country)} ${Math.round(c.completeness * 100)}%`).join(" · ")}</span></p>
            </div>
          </div>
        </div>
      )}
      {ev.rankReason && !(provisional && ev.totalWeight === 100) ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
          <div>
            <p className="font-medium">{ev.totalWeight === 100 ? "Insufficient evidence to rank confidently" : "Ranking paused"}</p>
            <p className="text-muted-foreground">{ev.rankReason} Partial scores below are shown for reference only. <Link to="/data" className="underline">Add market data</Link>.</p>
            {ev.totalWeight !== 100 && <Button size="sm" className="mt-2" onClick={() => update((s) => ({ ...s, criteria: normalizeWeights(s.criteria) }))}><Scale className="mr-1.5 h-4 w-4" />Normalize weights</Button>}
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
                    <p className="num text-xs uppercase tracking-widest text-muted-foreground">{r.ranked ? `${provisional ? "Provisional #" : "Rank #"}${i + 1}` : "Unranked"}</p>
                    <h3 className="mt-1 text-xl">{flag(c.country)} {countryName(c.country)}</h3>
                  </div>
                  {r.ranked && !provisional && i === 0 && <Trophy className="h-5 w-5 text-warning" />}
                </div>
                {c.completeness >= MIN_COMPLETENESS ? (
                  <div className="mt-3 flex items-baseline gap-1">
                    <span className="num text-4xl font-medium text-primary">{fmt(c.score)}</span>
                    <span className="text-sm text-muted-foreground">/ 100{provisional ? " · scenario" : ""}</span>
                  </div>
                ) : (
                  <div className="mt-3">
                    <p className="text-lg font-medium text-muted-foreground">Insufficient coverage</p>
                    <p className="num text-xs text-muted-foreground">Partial score {fmt(c.score)} — reference only</p>
                  </div>
                )}
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-xs"><Tip text={`Shows how much of the weighted assessment has a usable input${provisional ? " (including scenario assumptions)" : ""}. Completeness does not guarantee data accuracy. Ranking requires ≥${MIN_COMPLETENESS * 100}%.`}>{provisional ? "Assessment completeness" : "Data completeness"}</Tip><span className="num">{Math.round(c.completeness * 100)}%</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full transition-all ${c.completeness >= MIN_COMPLETENESS ? "bg-success" : "bg-warning"}`} style={{ width: `${c.completeness * 100}%` }} /></div>
                  {provisional && <p className="num mt-1 text-[11px] text-muted-foreground">Verified evidence {Math.round((ev.countries.find((e) => e.country === c.country)?.completeness ?? 0) * 100)}% (≥{MIN_COMPLETENESS * 100}% for evidence-backed)</p>}
                </div>
                {(c.blocked.length > 0 || c.unverified.length > 0) && (
                  <div className="mt-3 space-y-1 text-xs">
                    {c.blocked.length > 0 && <p className="flex items-center gap-1.5 text-destructive"><Ban className="h-3.5 w-3.5" />{c.blocked.length} blocked requirement(s)</p>}
                    {c.unverified.length > 0 && <p className="flex items-center gap-1.5 text-warning-text"><AlertTriangle className="h-3.5 w-3.5" />{c.unverified.length} unverified requirement(s)</p>}
                  </div>
                )}
              </div>
            ))}
          </div>

          <Insights r={insightsR} />

          <Panel title="Weighted score comparison" desc="Compare overall market attractiveness based on your selected criteria and their importance. Higher scores indicate stronger performance under your assumptions." tip="Score = Σ(normalized criterion score × weight) ÷ Σ(weights with usable data). Range 0–100.">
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

          <Panel title="Score breakdown by criterion" desc="Understand what contributes to each country's overall score. Each colored segment represents points earned from an evaluation factor." tip="Each segment is that criterion's contribution to the overall score (normalized score × weight ÷ covered weight).">
            <ResponsiveContainer width="100%" height={Math.max(200, breakdownData.length * 56 + 60)}>
              <BarChart data={breakdownData} layout="vertical" margin={{ left: 10, right: 30 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
                <RTooltip cursor={{ fill: "var(--muted)" }} content={({ active, label }) => {
                  if (!active || !hover) return null;
                  const c = order.find((x) => countryName(x.country) === label);
                  const b = c?.breakdown.find((x) => x.criterion.name === hover);
                  return c && b ? <CriterionTip b={b} covered={c.coveredWeight} country={label as string} /> : null;
                }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {state.criteria.map((c, i) => <Bar key={c.id} dataKey={c.name} stackId="a" fill={COLORS[i % COLORS.length]} animationDuration={400} onMouseEnter={() => setHover(c.name)} />)}
              </BarChart>
            </ResponsiveContainer>
            <p className="mt-2 text-xs text-muted-foreground">Hover a segment for details. Numeric scores are relative to the selected countries; missing values earn no points and are shown as “Data unavailable”, never as zero.</p>
          </Panel>

          <Panel title="Criterion-by-criterion comparison" desc="Compare individual factors across countries to identify relative strengths, weaknesses and trade-offs." tip="Raw value entered, with the normalized 0–100 score below. Normalization is relative to the selected markets.">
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
                <List title="Market-entry risks" empty="All feasibility checks verified" items={[...c.blocked.map((l) => `Blocked: ${l}`), ...c.unverified.map((l) => `Unverified: ${l}`)]} cls="text-warning-text" />
                {c.breakdown.some((b) => b.normalized === null) && <List title="Missing data" items={c.breakdown.filter((b) => b.normalized === null).map((b) => `${b.criterion.name} — ${b.reason}`)} cls="text-muted-foreground" />}
              </div>
            ))}
          </div>

          <Methodology />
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
            <p className="mb-4 text-xs text-muted-foreground">Change what matters most to your business and see how market rankings respond. Other weights rebalance to keep 100%.</p>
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

function Panel({ title, tip, desc, children }: { title: string; tip?: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="card-elevated p-5 sm:p-6">
      <h2 className={`${desc ? "mb-1" : "mb-4"} flex items-center gap-2 text-lg`}>{title}{tip && <Tooltip><TooltipTrigger aria-label="More info"><Info className="h-4 w-4 text-muted-foreground" /></TooltipTrigger><TooltipContent className="max-w-xs">{tip}</TooltipContent></Tooltip>}</h2>
      {desc && <p className="mb-4 max-w-2xl text-sm text-muted-foreground">{desc}</p>}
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

function CriterionTip({ b, covered, country }: { b: CountryResult["breakdown"][number]; covered: number; country: string }) {
  const max = covered > 0 ? (b.criterion.weight * 100) / covered : 0;
  const pts = b.normalized === null || covered === 0 ? null : (b.normalized * b.criterion.weight) / covered;
  return (
    <div className="rounded-lg border bg-popover p-3 text-xs shadow-md">
      <p className="mb-1.5 font-medium text-foreground">{b.criterion.name} <span className="font-normal text-muted-foreground">· {country}</span></p>
      <dl className="grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5">
        <dt className="text-muted-foreground">Market value</dt><dd className="num">{b.raw === null ? "Data unavailable" : formatValue(b.raw, b.criterion.unit)}</dd>
        <dt className="text-muted-foreground">Normalized score</dt><dd className="num">{b.normalized === null ? (b.reason ?? "—") : `${b.normalized.toFixed(0)}/100`}</dd>
        <dt className="text-muted-foreground">Criterion weight</dt><dd className="num">{b.criterion.weight}%</dd>
        <dt className="text-muted-foreground">Contribution</dt><dd className="num">{pts === null ? "—" : `${pts.toFixed(1)}/${max.toFixed(1)} points`}</dd>
      </dl>
    </div>
  );
}

function Methodology() {
  const [open, setOpen] = useState(false);
  return (
    <section className="card-elevated p-5 sm:p-6">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between text-left">
        <span className="font-display text-lg">How scores are calculated</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="fade-in-up mt-3 space-y-2 text-sm text-muted-foreground">
          <p><b className="text-foreground">Min–max normalization.</b> For each numeric criterion, the best value among the selected countries receives 100 and the weakest receives 0; others fall in between.</p>
          <p><b className="text-foreground">Relative, not absolute.</b> Scores depend on which countries you compare. Adding or removing a country can change every score.</p>
          <p><b className="text-foreground">Small gaps can look large.</b> If two countries differ only slightly in reality, one still gets 100 and the other 0 on that criterion.</p>
          <p><b className="text-foreground">Weighted score</b> = Σ(normalized score × weight) ÷ Σ(weights with usable data).</p>
        </div>
      )}
    </section>
  );
}

function Insights({ r }: { r: Results }) {
  const top = r.ranked?.[0];
  const second = r.ranked?.[1];
  return (
    <section className="card-elevated border-teal/30 p-5 sm:p-6">
      <h2 className="mb-1 flex items-center gap-2 text-lg"><Lightbulb className="h-4 w-4 text-teal" />Market insights</h2>
      <p className="mb-4 text-sm text-muted-foreground">Generated from your calculated results with fixed rules — not a recommendation to enter a market.</p>
      {top ? (
        <ul className="space-y-2 text-sm">
          <li><b>{flag(top.country)} {countryName(top.country)}</b> scores highest at <span className="num">{top.score!.toFixed(1)}</span>{second ? <> — <span className="num">{(top.score! - second.score!).toFixed(1)}</span> points ahead of {countryName(second.country)}{top.score! - second.score! < 5 ? " (a narrow margin; small weight changes may reverse it)" : ""}</> : null}.</li>
          {(() => {
            const contrib = [...top.breakdown].filter((b) => b.contribution !== null).sort((a, b) => b.contribution! - a.contribution!).slice(0, 2);
            return contrib.length ? <li>Top contributing factors: {contrib.map((b) => b.criterion.name).join(" and ")}.</li> : null;
          })()}
          {top.weaknesses.length > 0 && <li>Trade-offs: weaker on {top.weaknesses.map((b) => b.criterion.name).join(", ")}.</li>}
          {(top.blocked.length > 0 || top.unverified.length > 0) && (
            <li className="text-warning-text">Before deciding, resolve {top.blocked.length ? `${top.blocked.length} blocked` : ""}{top.blocked.length && top.unverified.length ? " and " : ""}{top.unverified.length ? `${top.unverified.length} unverified` : ""} requirement(s): {[...top.blocked, ...top.unverified].slice(0, 3).join("; ")}{top.blocked.length + top.unverified.length > 3 ? "…" : ""}.</li>
          )}
        </ul>
      ) : (
        <div className="space-y-2 text-sm">
          <p>No market can be named highest-scoring yet. {r.rankReason}</p>
          {r.countries.filter((c) => c.completeness < MIN_COMPLETENESS).map((c) => (
            <p key={c.country} className="text-muted-foreground">{flag(c.country)} {countryName(c.country)} is missing: {c.breakdown.filter((b) => b.normalized === null).map((b) => b.criterion.name).join(", ") || "—"}.</p>
          ))}
        </div>
      )}
      <p className="mt-4 border-t pt-3 text-xs text-muted-foreground">Rankings depend entirely on the data you entered and the weights you chose.</p>
    </section>
  );
}
