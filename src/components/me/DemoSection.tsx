import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { PlayCircle } from "lucide-react";
import { demoBase } from "@/lib/me/demo";
import { useStore } from "@/lib/me/store";
import { Button } from "@/components/ui/button";

export function DemoSection() {
  const { startDemo } = useStore();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  // Guided demo: load only the fictional profile and stay on Step 1; visitors pick markets themselves.
  const run = async () => {
    setBusy(true);
    startDemo(demoBase());
    window.scrollTo({ top: 0, behavior: "smooth" });
    await navigate({ to: "/" });
    setBusy(false);
  };
  return (
    <section className="card-elevated mb-6 flex flex-col gap-4 border-teal/40 bg-teal-soft/40 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="max-w-2xl">
        <h2 className="text-xl">Explore MarketEntry AI in Action</h2>
        <p className="mt-1 text-sm text-muted-foreground">See how MarketEntry AI compares European markets using official statistics, transparent estimates and customizable business priorities. Load a prefilled sample company, pick any 2–5 markets and generate a complete illustrative assessment.</p>
      </div>
      <Button size="lg" className="w-full shrink-0 sm:w-auto" onClick={run} disabled={busy}>
        <PlayCircle className="mr-2 h-4 w-4" />{busy ? "Loading demo…" : "Try StockPulse Demo"}
      </Button>
    </section>
  );
}
