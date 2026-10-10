import { useState } from "react";
import { Compass } from "lucide-react";
import { ANSWERS, GUIDES, guidedScore } from "@/lib/me/guided";
import type { Criterion, DataPoint, GuidedAnswer } from "@/lib/me/model";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function GuidedDialog({ c, p, country, onSave, compact }: { c: Criterion; p: DataPoint; country: string; onSave: (patch: Partial<DataPoint>) => void; compact?: boolean }) {
  const qs = GUIDES[c.id];
  const [open, setOpen] = useState(false);
  const [g, setG] = useState<GuidedAnswer>(p.guided ?? { answers: {}, override: null, justification: "" });
  if (!qs) return null;
  const calc = guidedScore(g, qs);
  const final = g.override ?? calc;
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setG(p.guided ?? { answers: {}, override: null, justification: "" }); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size={compact ? "icon" : "sm"} aria-label="Guided assessment" className={p.guided ? "border-teal text-teal" : ""}>
          <Compass className="h-4 w-4" />{!compact && <span className="ml-1.5">Guided</span>}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-medium">{c.name} — {country}</DialogTitle>
          <DialogDescription>Answer what you know. Unanswered questions are excluded. The result is your own structured judgement, not a verified market fact.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {qs.map((q) => (
            <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <span className="flex-1 text-sm">{q.text}</span>
              <div className="flex gap-1">
                {ANSWERS.map((a) => {
                  const on = g.answers[q.id] === a.v;
                  return (
                    <button key={a.v} type="button" onClick={() => setG((x) => { const answers = { ...x.answers }; if (on) delete answers[q.id]; else answers[q.id] = a.v; return { ...x, answers }; })}
                      className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-secondary"}`}>{a.label}</button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-lg bg-secondary p-3 text-sm">
          <div className="flex items-center justify-between">
            <span>Calculated score</span><span className="num text-lg">{calc === null ? "—" : `${calc} / 5`}</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Rubric: Yes = 2, Partly = 1, No = 0. Score = 1 + 4 × (points ÷ max points), rounded to 0.5.</p>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Manual override (optional)</p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => setG((x) => ({ ...x, override: x.override === n ? null : n }))}
                className={`num h-8 w-8 rounded-md border text-sm ${g.override === n ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40"}`}>{n}</button>
            ))}
          </div>
          {g.override !== null && <Textarea maxLength={400} rows={2} placeholder="Why are you overriding the calculated score?" value={g.justification} onChange={(e) => setG((x) => ({ ...x, justification: e.target.value }))} />}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button disabled={final === null} onClick={() => {
            const factors = qs.filter((q) => g.answers[q.id] !== undefined).map((q) => `${q.text.replace(/\?$/, "")}: ${ANSWERS.find((a) => a.v === g.answers[q.id])!.label}`);
            onSave({ value: final, guided: g, origin: "assumption", notes: `Guided assessment${g.override !== null ? ` (override: ${g.justification || "no justification"})` : ""} — ${factors.join("; ")}`.slice(0, 500) });
            setOpen(false);
          }}>Use score {final ?? ""}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
