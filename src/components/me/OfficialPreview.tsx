import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getOfficialPreview } from "@/lib/eurostat/preview.functions";
import { PREVIEW_INDICATORS } from "@/lib/eurostat/preview-config";
import { useState } from "react";
import { prefillPoint, prefillTarget } from "@/lib/eurostat/prefill";
import type { BusinessModel, DataPoint, Profile } from "@/lib/me/model";
import { Button } from "@/components/ui/button";

type Props = {
  country: string; model: BusinessModel; profile: Profile; criteria: { id: string; name: string }[];
  points: Record<string, DataPoint | undefined>; onAccept: (criterionId: string, p: DataPoint) => void;
};

export function OfficialPreview({ country, model, profile, criteria, points, onAccept }: Props) {
  const [declined, setDeclined] = useState<Record<string, boolean>>({});
  const fetchPreview = useServerFn(getOfficialPreview);
  const q = useQuery({ queryKey: ["official-preview", country], queryFn: () => fetchPreview({ data: { country } }), staleTime: 3600_000 });
  const inds = PREVIEW_INDICATORS.filter((i) => model === "Hybrid" || i.model === model);
  return (
    <section className="card-elevated p-5" aria-label="Official Eurostat statistics">
      <div className="mb-3">
        <p className="text-sm font-medium">Official statistics (Eurostat) — reference only</p>
        <p className="text-xs text-muted-foreground">Shown for context. These figures are not entered into your criteria and do not affect scores or rankings.</p>
      </div>
      <div className="divide-y">
        {inds.map((ind) => {
          const v = q.data?.find((d) => d.id === ind.id);
          return (
            <div key={ind.id} className="grid gap-1 py-3 sm:grid-cols-[1fr_auto] sm:gap-4">
              <div>
                <p className="text-sm font-medium">{ind.label}
                  <span className={`ml-2 rounded px-1.5 py-0.5 text-[11px] font-medium ${ind.role === "proxy" ? "bg-teal-soft text-teal" : "bg-muted text-muted-foreground"}`}>
                    {ind.role === "proxy" ? "Proxy" : "Context"}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">{ind.description} {ind.roleNote}</p>
                <p className="text-xs text-muted-foreground">Coverage: {ind.coverage} · Source: Eurostat · <span className="num">{ind.id}</span></p>
              </div>
              <div className="text-left sm:text-right">
                {q.isLoading ? <p className="text-sm text-muted-foreground">Loading…</p>
                  : q.isError || !v || v.value === null ? <p className="text-sm text-muted-foreground">Official data unavailable</p>
                  : <>
                      <p className="num text-sm font-medium">{v.value.toLocaleString("en-GB")} <span className="text-xs font-normal text-muted-foreground">{ind.unitLabel}</span></p>
                      <p className="text-xs text-muted-foreground">Reference year <span className="num">{v.year}</span></p>
                      {v.flag && <p className="text-xs text-warning-text">Flag <span className="num">{v.flag}</span>: {v.flagLabel}</p>}
                      {v.year !== null && v.year !== ind.years[0] && <p className="text-xs text-warning-text">Older reference year than the preferred {ind.years[0]}</p>}
                    </>}
                {v && v.value !== null && v.year !== null && (() => {
                  const d = prefillTarget(ind.id, model, profile, criteria.map((c) => c.id));
                  if (d.criterionId === null) return ind.role === "proxy" ? <p className="mt-1 text-xs text-muted-foreground">Context only: {d.reason}</p> : null;
                  const cid = d.criterionId;
                  const cname = criteria.find((c) => c.id === cid)?.name ?? cid;
                  const cur = points[cid];
                  const snap = { indicator: ind.id, value: v.value, year: v.year, flag: v.flag, flagLabel: v.flagLabel };
                  const inUse = cur?.official?.indicator === ind.id && cur.value === v.value;
                  if (inUse) return <p className="mt-1 text-xs text-success">Used for “{cname}”</p>;
                  if (declined[ind.id]) return <button className="mt-1 text-xs text-muted-foreground underline" onClick={() => setDeclined((x) => ({ ...x, [ind.id]: false }))}>Declined — show suggestion again</button>;
                  return (
                    <div className="mt-2 flex flex-wrap gap-1.5 sm:justify-end">
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => {
                        if (cur && cur.value !== null && !window.confirm(`Replace your current “${cname}” value (${cur.value}) with the Eurostat proxy ${v.value}?`)) return;
                        onAccept(cid, prefillPoint(ind, snap));
                      }}>Use this data in my assessment</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setDeclined((x) => ({ ...x, [ind.id]: true }))}>Decline</Button>
                      <p className="w-full text-[11px] text-muted-foreground sm:text-right">Fills “{cname}” as an Eurostat proxy, not verified product demand. You can edit it afterwards.</p>
                    </div>
                  );
                })()}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
