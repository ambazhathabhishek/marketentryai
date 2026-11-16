import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getOfficialPreview } from "@/lib/eurostat/preview.functions";
import { PREVIEW_INDICATORS } from "@/lib/eurostat/preview-config";
import type { BusinessModel } from "@/lib/me/model";

export function OfficialPreview({ country, model }: { country: string; model: BusinessModel }) {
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
                    </>}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
