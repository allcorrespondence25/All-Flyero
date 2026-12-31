/*
# Add stopover locations to flight inventory

1. Modified Tables
- `flights`: adds a nullable `stopover_cities` text column. It stores a
  comma-separated list of intermediate cities the flight passes through
  (for example "Accra, Nairobi"). An empty or NULL value means the flight
  is non-stop. Existing rows keep working unchanged: NULL is treated as
  no stopovers.

2. Security
- No policy changes. The table already has RLS enabled with policies and
  grants for anon, authenticated, and service_role; table-level grants
  automatically cover the new column.
*/

ALTER TABLE public.flights ADD COLUMN IF NOT EXISTS stopover_cities text;
