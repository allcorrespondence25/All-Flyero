/*
# Create Flyero core travel data

1. New Tables
- `flights`: public flight inventory used by the search experience, including route, airline, pricing, schedule, destination image, and seat availability.
- `bookings`: booking requests created from the checkout flow, including passenger contact details, selected flight, amount, and booking status.

2. Seed Data
- Adds realistic simulator flights for London, Paris, Dubai, Copenhagen, Djibouti, Cape Town, Johannesburg, and Mogadishu routes.

3. Security
- Enables row level security on both tables.
- Grants the no-sign-in prototype read/write access to anon and authenticated roles.
- Adds separate CRUD policies for each table because this is intentionally a shared single-tenant prototype.

4. Notes
- This migration uses simulated pricing and schedules so the product works immediately without third-party service credentials.
- Live provider integration can replace the seeded inventory later without changing the booking experience.
*/

CREATE TABLE IF NOT EXISTS public.flights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  origin_code text NOT NULL,
  origin_city text NOT NULL,
  destination_code text NOT NULL,
  destination_city text NOT NULL,
  destination_country text NOT NULL,
  airline text NOT NULL,
  airline_code text NOT NULL,
  departure_time text NOT NULL,
  arrival_time text NOT NULL,
  duration text NOT NULL,
  stops text NOT NULL DEFAULT 'Non-stop',
  cabin text NOT NULL DEFAULT 'Economy',
  price numeric(10,2) NOT NULL,
  original_price numeric(10,2),
  seats_left integer NOT NULL DEFAULT 9,
  image_url text NOT NULL,
  featured boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flight_id uuid REFERENCES public.flights(id) ON DELETE SET NULL,
  booking_reference text NOT NULL UNIQUE,
  passenger_name text NOT NULL,
  passenger_email text NOT NULL,
  passenger_phone text,
  travel_date date NOT NULL,
  passengers integer NOT NULL DEFAULT 1,
  total_amount numeric(10,2) NOT NULL,
  status text NOT NULL DEFAULT 'confirmed',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.flights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.flights TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings TO anon, authenticated;

DROP POLICY IF EXISTS "public_read_flights" ON public.flights;
CREATE POLICY "public_read_flights" ON public.flights FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_flights" ON public.flights;
CREATE POLICY "public_insert_flights" ON public.flights FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_flights" ON public.flights;
CREATE POLICY "public_update_flights" ON public.flights FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_flights" ON public.flights;
CREATE POLICY "public_delete_flights" ON public.flights FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public_read_bookings" ON public.bookings;
CREATE POLICY "public_read_bookings" ON public.bookings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "public_insert_bookings" ON public.bookings;
CREATE POLICY "public_insert_bookings" ON public.bookings FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "public_update_bookings" ON public.bookings;
CREATE POLICY "public_update_bookings" ON public.bookings FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "public_delete_bookings" ON public.bookings;
CREATE POLICY "public_delete_bookings" ON public.bookings FOR DELETE TO anon, authenticated USING (true);

INSERT INTO public.flights (origin_code, origin_city, destination_code, destination_city, destination_country, airline, airline_code, departure_time, arrival_time, duration, stops, price, original_price, seats_left, image_url, featured)
SELECT * FROM (VALUES
  ('LOS','Lagos','LHR','London','United Kingdom','British Airways','BA','09:10','16:25','6h 15m','Non-stop',689,940,6,'https://images.pexels.com/photos/460672/pexels-photo-460672.jpeg?auto=compress&cs=tinysrgb&w=1200',true),
  ('JFK','New York','CDG','Paris','France','Air France','AF','18:40','07:20','7h 40m','Non-stop',529,780,4,'https://images.pexels.com/photos/532826/pexels-photo-532826.jpeg?auto=compress&cs=tinysrgb&w=1200',true),
  ('LOS','Lagos','DXB','Dubai','United Arab Emirates','Emirates','EK','14:15','02:05','8h 50m','Non-stop',445,610,8,'https://images.pexels.com/photos/1470502/pexels-photo-1470502.jpeg?auto=compress&cs=tinysrgb&w=1200',true),
  ('LAX','Los Angeles','HND','Tokyo','Japan','Japan Airlines','JL','11:30','15:10','11h 40m','Non-stop',812,1120,5,'https://images.pexels.com/photos/2614818/pexels-photo-2614818.jpeg?auto=compress&cs=tinysrgb&w=1200',true),
  ('LOS','Lagos','CPH','Copenhagen','Denmark','Turkish Airlines','TK','22:10','12:45','10h 35m','1 stop',598,740,7,'https://images.pexels.com/photos/3769138/pexels-photo-3769138.jpeg?auto=compress&cs=tinysrgb&w=1200',false),
  ('LOS','Lagos','JIB','Djibouti','Djibouti','Ethiopian Airlines','ET','08:30','15:20','5h 50m','1 stop',472,590,9,'https://images.pexels.com/photos/3889855/pexels-photo-3889855.jpeg?auto=compress&cs=tinysrgb&w=1200',false),
  ('LOS','Lagos','CPT','Cape Town','South Africa','Air Peace','P4','13:05','19:25','6h 20m','Non-stop',385,510,3,'https://images.pexels.com/photos/259447/pexels-photo-259447.jpeg?auto=compress&cs=tinysrgb&w=1200',false),
  ('LOS','Lagos','JNB','Johannesburg','South Africa','South African Airways','SA','10:40','17:05','6h 25m','Non-stop',410,560,11,'https://images.pexels.com/photos/2064827/pexels-photo-2064827.jpeg?auto=compress&cs=tinysrgb&w=1200',false),
  ('LOS','Lagos','MGQ','Mogadishu','Somalia','Ethiopian Airlines','ET','16:20','01:40','7h 20m','1 stop',536,690,5,'https://images.pexels.com/photos/374870/pexels-photo-374870.jpeg?auto=compress&cs=tinysrgb&w=1200',false)
) AS seed(origin_code, origin_city, destination_code, destination_city, destination_country, airline, airline_code, departure_time, arrival_time, duration, stops, price, original_price, seats_left, image_url, featured)
WHERE NOT EXISTS (SELECT 1 FROM public.flights);
