import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

const Body = z.object({ mode: z.literal("check"), datasets: z.array(z.string().regex(/^[a-z0-9_]{2,40}$/)).max(20).optional() });

// Weekly read-only Eurostat check. Only the managed scheduler can call it.
export const Route = createFileRoute("/api/public/jobs/eurostat-check")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return Response.json({ error: "Invalid body" }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { runEurostatCheck } = await import("@/lib/eurostat/sync-runner.server");
        const t = Date.now();
        const results = await runEurostatCheck(supabaseAdmin, { datasets: parsed.data.datasets });
        return Response.json({ ok: true, ms: Date.now() - t, results });
      },
    },
  },
});
