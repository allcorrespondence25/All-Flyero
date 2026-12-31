import { supabase } from '@/lib/supabase';

// Books from any city pair: asks the server to guarantee a flight row exists for
// the route (creating a simulated one if needed) so every booking has a real
// flight behind it and shows up in the manifest.
export async function ensureFlightForBooking(origin: string, destination: string): Promise<string | null> {
  try {
    const response = await supabase.functions.invoke('ensure-flight', { body: { origin, destination } });
    if (response.error) return null;
    const payload = response.data as { flightId?: string | null } | null;
    return payload?.flightId ?? null;
  } catch {
    return null;
  }
}
