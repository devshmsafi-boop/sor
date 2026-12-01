// SOR-AB — Supabase Edge Function: health
// Deploy: supabase functions deploy health
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

serve(() =>
  new Response(
    JSON.stringify({
      data: { service: "sor-ab-edge", status: "ok", runtime: "deno", region: Deno.env.get("SB_REGION") ?? "local" },
    }),
    { headers: { "Content-Type": "application/json" } }
  )
);
