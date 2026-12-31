/*
# Add passenger gender to bookings

1. Modified Tables
- `bookings`: new nullable text column `passenger_gender` storing the gender the passenger selects at checkout (e.g. Female, Male, Prefer not to say). Existing rows keep NULL and documents fall back to "Not specified".
2. Security
- No policy or grant changes: the column is covered by the table-level privileges already granted to anon, authenticated, and service_role.
*/

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS passenger_gender text;
