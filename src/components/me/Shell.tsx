import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { DEMO_DISCLOSURE } from "@/lib/me/demo";
import type { ReactNode } from "react";
import { Check, RotateCcw } from "lucide-react";
import { useStore } from "@/lib/me/store";
import { Button } from "@/components/ui/button";

const STEPS = [
  { to: "/", label: "Company Profile" },
  { to: "/markets", label: "Select Markets" },
  { to: "/framework", label: "Evaluation Framework" },
  { to: "/data", label: "Market Data" },
  { to: "/dashboard", label: "Comparison Dashboard" },
] as const;

export function Shell({ title, subtitle, children, actions }: { title: string; subtitle?: string; children: ReactNode; actions?: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const idx = STEPS.findIndex((s) => s.to === path);
  const { state, reset, hydrated, demo, exitDemo } = useStore();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-baseline gap-2">
            <span className="font-display text-xl font-semibold text-primary">MarketEntry</span>
            <span className="num rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-accent-foreground">AI</span>
            <span className="hidden text-xs text-muted-foreground md:inline">European SaaS Expansion Intelligence</span>
          </Link>
          <Button variant="ghost" size="sm" onClick={() => { if (demo) { exitDemo(); navigate({ to: "/" }); } else if (confirm("Clear all entered data and start over?")) reset(); }}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" /> {demo ? "Exit demo" : "Start over"}
          </Button>
        </div>
        <nav className="mx-auto max-w-7xl overflow-x-auto px-4 sm:px-6">
          <ol className="flex min-w-max gap-1 pb-2">
            {STEPS.map((s, i) => {
              const active = i === idx, done = i < idx;
              return (
                <li key={s.to}>
                  <Link to={s.to} className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors ${active ? "bg-primary text-primary-foreground shadow-sm" : done ? "text-foreground hover:bg-secondary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"}`}>
                    <span className={`num flex h-5 w-5 items-center justify-center rounded-full border text-[11px] ${active ? "border-primary-foreground/40" : done ? "border-teal bg-teal-soft text-teal" : ""}`}>
                      {done ? <Check className="h-3 w-3" /> : i + 1}
                    </span>
                    {s.label}
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
        <div className="h-0.5 w-full bg-border/60" aria-hidden>
          <div className="h-full bg-teal transition-all duration-500" style={{ width: `${((Math.max(idx, 0) + 1) / STEPS.length) * 100}%` }} />
        </div>
      </header>
      {demo && (
        <div role="note" className="border-b bg-teal-soft px-4 py-2.5 text-xs">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p><strong>Demo mode.</strong> {DEMO_DISCLOSURE} Your own saved analysis is untouched.</p>
            <Button size="sm" variant="outline" className="shrink-0" onClick={() => { exitDemo(); navigate({ to: "/" }); }}>Start My Own Analysis</Button>
          </div>
        </div>
      )}
      {state.illustrative && (
        <div className="border-b bg-warning-soft px-4 py-2 text-center text-xs text-warning-text">
          Illustrative test inputs are loaded. All values are hypothetical and are <strong>not</strong> real market statistics.
        </div>
      )}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="num mb-2 text-xs uppercase tracking-widest text-teal">Step {idx + 1} of 5 · {STEPS[idx]?.label}</p>
            <h1 className="text-3xl font-medium leading-tight sm:text-[2.6rem]">{title}</h1>
            {subtitle && <p className="mt-2 max-w-2xl text-muted-foreground">{subtitle}</p>}
          </div>
          {actions}
        </div>
        {hydrated ? <div className="fade-in-up">{children}</div> : <div className="h-64 animate-pulse rounded-xl bg-muted" />}
      </main>
    </div>
  );
}

export function StepNav({ prev, next, nextLabel, disabled, hint }: { prev?: string; next?: string; nextLabel?: string; disabled?: boolean; hint?: string | undefined }) {
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-6">
      {prev ? <Button variant="outline" asChild><Link to={prev}>← Back</Link></Button> : <span />}
      <div className="flex items-center gap-3">
        {hint && <span className="text-sm text-muted-foreground">{hint}</span>}
        {next && (disabled ? <Button disabled>{nextLabel ?? "Continue"} →</Button> : <Button asChild><Link to={next}>{nextLabel ?? "Continue"} →</Link></Button>)}
      </div>
    </div>
  );
}
