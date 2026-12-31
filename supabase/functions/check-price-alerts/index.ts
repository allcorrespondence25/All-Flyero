import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const functionVersion = "2026-11-09";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};
const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  try {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const token = req.headers.get("Authorization")?.replace("Bearer ", "");
    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const { data: authData } = await supabase.auth.getUser(token);
    if (!authData.user) return json({ error: "Not authorized" }, 401);
    const providerKey = Deno.env.get("SERPAPI_KEY");
    if (!providerKey) return json({ error: "Live price checks are not configured" }, 503);
    const { data: alerts } = await supabase.from("price_alerts").select("id, origin_code, destination_code, departure_date, target_price").eq("user_id", authData.user.id).eq("active", true);
    const updates: Array<{ id: string; price: number; triggered: boolean }> = [];
    for (const alert of alerts ?? []) {
      const params = new URLSearchParams({ engine: "google_flights", departure_id: alert.origin_code, arrival_id: alert.destination_code, outbound_date: alert.departure_date, adults: "1", currency: "USD", api_key: providerKey });
      const providerResponse = await fetch(`https://serpapi.com/search.json?${params.toString()}`);
      if (!providerResponse.ok) continue;
      const result = await providerResponse.json() as { best_flights?: Array<{ price?: number }> };
      const price = result.best_flights?.[0]?.price;
      if (typeof price !== "number") continue;
      await supabase.from("price_alerts").update({ latest_price: price }).eq("id", alert.id).eq("user_id", authData.user.id);
      updates.push({ id: alert.id, price, triggered: price <= Number(alert.target_price) });
    }
    return json({ checked: updates.length, alerts: updates });
  } catch (error) {
    console.error("check-price-alerts failed", error);
    return json({ error: "Unable to check price alerts" }, 400);
  }
});
