const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const cleanParam = (value: unknown, name: string, maxLength = 80) => {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maxLength) {
    throw new Error(`Invalid ${name}`);
  }
  return value.trim();
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const apiKey = Deno.env.get("SERPAPI_KEY");
    if (!apiKey) return json({ error: "Live flight search is not configured" }, 503);

    const body = await req.json() as Record<string, unknown>;
    const origin = cleanParam(body.origin, "origin");
    const destination = cleanParam(body.destination, "destination");
    const departureDate = cleanParam(body.departureDate, "departure date", 20);
    const returnDate = typeof body.returnDate === "string" && body.returnDate ? cleanParam(body.returnDate, "return date", 20) : undefined;
    const passengers = Number(body.passengers ?? 1);
    if (!Number.isInteger(passengers) || passengers < 1 || passengers > 9) return json({ error: "Invalid passenger count" }, 400);

    const params = new URLSearchParams({
      engine: "google_flights",
      departure_id: origin.toUpperCase(),
      arrival_id: destination.toUpperCase(),
      outbound_date: departureDate,
      adults: String(passengers),
      currency: "USD",
      hl: "en",
      api_key: apiKey,
    });
    if (returnDate) params.set("return_date", returnDate);

    const response = await fetch(`https://serpapi.com/search.json?${params.toString()}`);
    if (!response.ok) return json({ error: "Live flight provider unavailable" }, 502);
    const result = await response.json() as Record<string, unknown>;
    return json({ best_flights: Array.isArray(result.best_flights) ? result.best_flights : [], other_flights: Array.isArray(result.other_flights) ? result.other_flights : [] });
  } catch (error) {
    console.error("serpapi-flights failed", error);
    return json({ error: "Unable to search live flights" }, 400);
  }
});
