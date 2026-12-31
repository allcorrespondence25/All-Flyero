const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

import { createClient } from "npm:@supabase/supabase-js@2";

const cityCodes: Record<string, string> = {
  johannesburg: "JNB", washington: "WAS", lagos: "LOS", london: "LHR", paris: "CDG",
  dubai: "DXB", tokyo: "HND", "new york": "JFK", "los angeles": "LAX", "cape town": "CPT",
  nairobi: "NBO", accra: "ACC", cairo: "CAI", frankfurt: "FRA", amsterdam: "AMS",
  singapore: "SIN", sydney: "SYD", toronto: "YYZ", chicago: "ORD", madrid: "MAD", rome: "FCO", doha: "DOH",
};

const photos = [
  "https://images.pexels.com/photos/16771428/pexels-photo-16771428.png?auto=compress&cs=tinysrgb&h=650&w=940",
  "https://images.pexels.com/photos/31482953/pexels-photo-31482953.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
  "https://images.pexels.com/photos/28350363/pexels-photo-28350363.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
  "https://images.pexels.com/photos/20378132/pexels-photo-20378132.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
  "https://images.pexels.com/photos/36597753/pexels-photo-36597753.jpeg?auto=compress&cs=tinysrgb&h=650&w=940",
];

const airlines = ["Emirates", "Ethiopian Airlines", "Qatar Airways", "British Airways", "Air Peace", "Turkish Airlines", "KLM", "Delta Air Lines"];

const codeFor = (city: string) => {
  const normalized = city.trim().toLowerCase();
  if (cityCodes[normalized]) return cityCodes[normalized];
  const letters = city.replace(/[^a-zA-Z]/g, "").toUpperCase();
  return letters.length >= 3 ? letters.slice(0, 3) : letters.padEnd(3, "X");
};

const seedOf = (...parts: string[]) => parts.join("|").split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const { origin, destination } = await req.json();
    const originCity = String(origin ?? "").trim();
    const destinationCity = String(destination ?? "").trim();
    if (!originCity || !destinationCity) {
      return new Response(JSON.stringify({ error: "origin and destination are required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const existing = await supabase
      .from("flights")
      .select("id")
      .ilike("origin_city", originCity)
      .ilike("destination_city", destinationCity)
      .limit(1)
      .maybeSingle();
    if (existing.data?.id) {
      return new Response(JSON.stringify({ flightId: existing.data.id, created: false }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const seed = seedOf(originCity, destinationCity);
    const airline = airlines[seed % airlines.length];
    const airlineCode = airline.split(" ").map((word) => word[0]).join("").slice(0, 2).toUpperCase();
    const departHour = 5 + (seed % 16);
    const departMinute = [0, 10, 15, 25, 30, 40, 45, 55][seed % 8];
    const flightHours = 4 + (seed % 9);
    const flightMinutes = [0, 15, 25, 35, 50][seed % 5];
    const arriveTotal = departHour * 60 + departMinute + flightHours * 60 + flightMinutes;
    const pad = (value: number) => String(value).padStart(2, "0");
    const price = 180 + ((originCity.length + destinationCity.length) * 47 + seed) % 700;

    const { data, error } = await supabase
      .from("flights")
      .insert({
        origin_code: codeFor(originCity),
        origin_city: originCity,
        destination_code: codeFor(destinationCity),
        destination_city: destinationCity,
        destination_country: destinationCity,
        airline,
        airline_code: airlineCode,
        departure_time: `${pad(departHour)}:${pad(departMinute)}`,
        arrival_time: `${pad(Math.floor(arriveTotal / 60) % 24)}:${pad(arriveTotal % 60)}`,
        duration: `${flightHours}h ${pad(flightMinutes)}m`,
        stops: "Non-stop",
        cabin: "Economy",
        price,
        original_price: Math.round(price * 1.3),
        seats_left: 9,
        image_url: photos[seed % photos.length],
        featured: false,
        active: true,
        approved: true,
      })
      .select("id")
      .maybeSingle();

    if (error) throw new Error(error.message);
    return new Response(JSON.stringify({ flightId: data?.id ?? null, created: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Unexpected error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
