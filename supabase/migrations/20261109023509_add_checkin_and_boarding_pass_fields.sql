/*
# Add check-in and boarding pass fields

1. Modified Tables
- `bookings.checkin_status`: tracks whether a traveller is eligible or checked in.
- `bookings.checked_in_at`: records the check-in timestamp.
- `bookings.seat_number`: stores the assigned seat.
- `bookings.boarding_group`: stores the boarding group shown on the pass.
- `bookings.ticket_number`: stores the generated e-ticket number.

2. Security
- Keeps the existing single-tenant prototype access model on `bookings`.
- Grants anon and authenticated roles the added fields through the existing table grants.

3. Important Notes
- Existing bookings remain confirmed and receive a pending check-in state.
- The online check-in flow updates only an existing booking after the traveller supplies their booking reference and email.
*/

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS checkin_status text NOT NULL DEFAULT 'not_checked_in',
  ADD COLUMN IF NOT EXISTS checked_in_at timestamptz,
  ADD COLUMN IF NOT EXISTS seat_number text,
  ADD COLUMN IF NOT EXISTS boarding_group text,
  ADD COLUMN IF NOT EXISTS ticket_number text;

UPDATE public.bookings
SET checkin_status = 'not_checked_in'
WHERE checkin_status IS NULL;
