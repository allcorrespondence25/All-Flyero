/*
# Add customer accounts, approvals, extras, and price alerts

1. Modified Tables
- `flights.approved`: controls whether an administrator has approved a flight for customer booking.
- `bookings.user_id`: associates a booking with the signed-in traveller.
- `bookings.seat_number`: stores the selected seat.
- `bookings.checked_bags`: stores the number of checked bags.
- `bookings.priority_boarding`: stores the priority boarding choice.
- `bookings.travel_insurance`: stores the travel insurance choice.
- `bookings.addons_total`: stores the add-on amount calculated at checkout.

2. New Tables
- `price_alerts`: stores route-specific fare alerts owned by a signed-in traveller, including the target price and latest observed price.

3. Security
- Enables row level security on `price_alerts`.
- Customer bookings are readable and editable only by their signed-in owner.
- Customer price alerts are readable and editable only by their signed-in owner.
- Flights remain publicly readable only when active and approved.
- Authenticated customers may create bookings for themselves; privileged admin claims can manage all flight and booking records.

4. Important Notes
- Existing bookings remain available as legacy records with a null owner until they are associated with a signed-in account.
- Admin access expects an `admin` role in immutable auth app metadata; this avoids trusting a browser-supplied email address.
*/

ALTER TABLE public.flights
  ADD COLUMN IF NOT EXISTS approved boolean NOT NULL DEFAULT true;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS seat_number text,
  ADD COLUMN IF NOT EXISTS checked_bags integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS priority_boarding boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS travel_insurance boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS addons_total numeric(10,2) NOT NULL DEFAULT 0;

ALTER TABLE public.bookings ALTER COLUMN user_id SET DEFAULT auth.uid();

CREATE TABLE IF NOT EXISTS public.price_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  origin_code text NOT NULL,
  destination_code text NOT NULL,
  departure_date date NOT NULL,
  target_price numeric(10,2) NOT NULL,
  latest_price numeric(10,2),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.price_alerts ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.price_alerts TO authenticated;
GRANT SELECT ON public.flights TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.bookings TO authenticated;

DROP POLICY IF EXISTS "public_read_flights" ON public.flights;
CREATE POLICY "public_read_flights" ON public.flights FOR SELECT TO anon, authenticated USING (active = true AND approved = true OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
DROP POLICY IF EXISTS "public_insert_flights" ON public.flights;
CREATE POLICY "public_insert_flights" ON public.flights FOR INSERT TO authenticated WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
DROP POLICY IF EXISTS "public_update_flights" ON public.flights;
CREATE POLICY "public_update_flights" ON public.flights FOR UPDATE TO authenticated USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin') WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
DROP POLICY IF EXISTS "public_delete_flights" ON public.flights;
CREATE POLICY "public_delete_flights" ON public.flights FOR DELETE TO authenticated USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS "public_read_bookings" ON public.bookings;
CREATE POLICY "public_read_bookings" ON public.bookings FOR SELECT TO authenticated USING (user_id = auth.uid() OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
DROP POLICY IF EXISTS "public_insert_bookings" ON public.bookings;
CREATE POLICY "public_insert_bookings" ON public.bookings FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "public_update_bookings" ON public.bookings;
CREATE POLICY "public_update_bookings" ON public.bookings FOR UPDATE TO authenticated USING (user_id = auth.uid() OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin') WITH CHECK (user_id = auth.uid() OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
DROP POLICY IF EXISTS "public_delete_bookings" ON public.bookings;
CREATE POLICY "public_delete_bookings" ON public.bookings FOR DELETE TO authenticated USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS "alerts_select_own" ON public.price_alerts;
CREATE POLICY "alerts_select_own" ON public.price_alerts FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "alerts_insert_own" ON public.price_alerts;
CREATE POLICY "alerts_insert_own" ON public.price_alerts FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "alerts_update_own" ON public.price_alerts;
CREATE POLICY "alerts_update_own" ON public.price_alerts FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "alerts_delete_own" ON public.price_alerts;
CREATE POLICY "alerts_delete_own" ON public.price_alerts FOR DELETE TO authenticated USING (user_id = auth.uid());
