// Free live flight tracker using OpenSky Network API (no API key required)
// Returns currently airborne flights near a destination region

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type Region = { name: string; minLat: number; maxLat: number; minLon: number; maxLon: number };

const regions: Record<string, Region> = {
  CPH: { name: "Copenhagen", minLat: 54.5, maxLat: 57.5, minLon: 10.5, maxLon: 14.5 },
  EKCH: { name: "Copenhagen", minLat: 54.5, maxLat: 57.5, minLon: 10.5, maxLon: 14.5 },
  JIB: { name: "Djibouti", minLat: 10.5, maxLat: 12.5, minLon: 41.5, maxLon: 44.5 },
  HDAM: { name: "Djibouti", minLat: 10.5, maxLat: 12.5, minLon: 41.5, maxLon: 44.5 },
  CPT: { name: "Cape Town", minLat: -35.5, maxLat: -32.0, minLon: 17.0, maxLon: 20.0 },
  FACT: { name: "Cape Town", minLat: -35.5, maxLat: -32.0, minLon: 17.0, maxLon: 20.0 },
  JNB: { name: "Johannesburg", minLat: -27.5, maxLat: -24.5, minLon: 26.5, maxLon: 29.5 },
  FAOR: { name: "Johannesburg", minLat: -27.5, maxLat: -24.5, minLon: 26.5, maxLon: 29.5 },
  MGQ: { name: "Mogadishu", minLat: 1.0, maxLat: 3.5, minLon: 44.0, maxLon: 47.0 },
  HCMM: { name: "Mogadishu", minLat: 1.0, maxLat: 3.5, minLon: 44.0, maxLon: 47.0 },
  LOS: { name: "Lagos", minLat: 5.5, maxLat: 7.5, minLon: 2.5, maxLon: 4.5 },
  DNMM: { name: "Lagos", minLat: 5.5, maxLat: 7.5, minLon: 2.5, maxLon: 4.5 },
  LHR: { name: "London", minLat: 50.0, maxLat: 52.0, minLon: -1.0, maxLon: 1.0 },
  EGLL: { name: "London", minLat: 50.0, maxLat: 52.0, minLon: -1.0, maxLon: 1.0 },
  DXB: { name: "Dubai", minLat: 24.0, maxLat: 26.5, minLon: 54.5, maxLon: 56.5 },
  OMDB: { name: "Dubai", minLat: 24.0, maxLat: 26.5, minLon: 54.5, maxLon: 56.5 },
};

const cityCodes: Record<string, string> = {
  LONDON: "LHR", PARIS: "CDG", DUBAI: "DXB", COPENHAGEN: "CPH", DJIBOUTI: "JIB",
  "CAPE TOWN": "CPT", JOHANNESBURG: "JNB", MOGADISHU: "MGQ", LAGOS: "LOS",
  TOKYO: "HND", "NEW YORK": "JFK", "LOS ANGELES": "LAX",
};

const resolveCode = (input: string) => {
  const text = input.trim().toUpperCase();
  return cityCodes[text] ?? text.slice(0, 3);
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const code = resolveCode(String(body.code ?? body.destination ?? ""));
    const region = regions[code] ?? null;

    if (!region) {
      return new Response(
        JSON.stringify({ error: `No tracking region for code: ${code}`, flights: [] }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const url = `https://opensky-network.org/api/states/all?lamin=${region.minLat}&lomin=${region.minLon}&lamax=${region.maxLat}&lomax=${region.maxLon}`;

    const response = await fetch(url, {
      headers: { "User-Agent": "Flyero/1.0" },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return new Response(
        JSON.stringify({ error: "Live tracking temporarily unavailable", flights: [] }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json() as { time: number; states: Array<Array<unknown>> | null };

    const flights = (data.states ?? []).slice(0, 20).map((state) => {
      const callsign = String(state[1] ?? "").trim() || "Unknown";
      const onGround = Boolean(state[8]);
      const velocity = Number(state[9] ?? 0);
      const altitude = Number(state[13] ?? state[7] ?? 0);
      const latitude = Number(state[6] ?? 0);
      const longitude = Number(state[5] ?? 0);
      const track = Number(state[10] ?? 0);
      return {
        callsign,
        originCountry: String(state[2] ?? ""),
        onGround,
        velocity: Math.round(velocity * 3.6),
        altitude: Math.round(altitude),
        latitude: Number(latitude.toFixed(3)),
        longitude: Number(longitude.toFixed(3)),
        heading: Math.round(track),
        region: region.name,
      };
    });

    return new Response(
      JSON.stringify({ region: region.name, timestamp: data.time, count: flights.length, flights }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: "Live tracking request failed", flights: [] }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
 
