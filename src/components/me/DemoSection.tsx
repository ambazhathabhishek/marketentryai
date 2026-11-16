import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { PlayCircle } from "lucide-react";
import { toast } from "sonner";
import { getAssessmentData } from "@/lib/eurostat/assessment.functions";
import { buildDemo, DEMO_COUNTRIES } from "@/lib/me/demo";
import { useStore } from "@/lib/me/store";
import { Button } from "@/components/ui/button";

export function DemoSection() {
  const { startDemo } = useStore();
  const fetchData = useServerFn(getAssessmentData);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const bundles = await fetchData({ data: { countries: DEMO_COUNTRIES } });
      startDemo(buildDemo(bundles));
      await navigate({ to: "/dashboard" });
    } catch { toast.error("The demo couldn't load official data. Please try again."); }
    finally { setBusy(false); }
  };
  return (
    <section className="card-elevated mb-6 flex flex-col gap-4 border-teal/40 bg-teal-soft/40 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="max-w-2xl">
        <h2 className="text-xl">Explore MarketEntry AI in Action</h2>
        <p className="mt-1 text-sm text-muted-foreground">See how MarketEntry AI compares European markets using official statistics, transparent estimates and customizable business priorities. Try a sample analysis without entering any information.</p>
      </div>
      <Button size="lg" className="w-full shrink-0 sm:w-auto" onClick={run} disabled={busy}>
        <PlayCircle className="mr-2 h-4 w-4" />{busy ? "Loading demo…" : "Try Stockgro Demo"}
      </Button>
    </section>
  );
}
