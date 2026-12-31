# Project memory

## Product intent & audience

- **Flyero** — a production-grade flight booking web app.
- Consumer travellers: search flights, book trips, check in online, manage bookings and price alerts.
- Admin operators: manage flight inventory, review bookings, view revenue, download manifests and e-tickets.

## Brand personality & voice

- Travel-booking tone: clear, trustworthy, action-oriented; admin surfaces emphasize efficiency and data clarity.

## Visual design & UX direction

- Vite + React (JSX), Tailwind, hooks, `lucide-react` icons; `@/` alias maps to `src/`.
- Home: deals section + search card (round-trip / one-way).
- Booking flow: live results → checkout (seat, bags, priority boarding, insurance, gender dropdown) → confirmation.
- Check-in flow: reference + email lookup → seat/boarding group → printable boarding pass.
- Auth-gated: My Trips, Price Alerts, admin approvals.
- Admin centre: revenue overview, flight CRUD, bookings review, status updates, CSV manifests, e-ticket downloads.
- Red/blue brand theme on documents; boarding pass header uses a photo image.
- **Generated travel documents:**
  - **E-ticket:** full A4 PDF; shows departure/arrival times (route panel with city codes), passenger gender, reference, airline, cabin, seat, ticket number, passenger count, bags, total paid, "Confirmed — paid" status.
  - **Boarding pass:** keeps prior (small) size; photo header retained; body is plain white with a faded image of passengers boarding a plane along the left edge; shows departure/arrival times.
  - Both include an advisory: arrive at least 45 minutes before departure; check-in closes 30 minutes before departure — shown in the notice area and footer.

## Decisions, constraints & rationale

- No UI theme/icon packages beyond `lucide-react` unless requested.
- Backend: database with flights, bookings, price alerts tables; RLS enabled; four edge functions deployed, security review clean.
- Gender added as a booking column (migration run); existing bookings show "Not specified" until rebooked.
- After booking insert, joined flight data is refreshed so tickets/passes always have departure/arrival times.
- `Booking` type exported for document generation; build and typecheck pass.

## Open questions & assumptions

- No real payment integration (Stripe suggested); no interactive seat-picker map; no help-centre page yet.
- Assumed supabase-style backend (edge functions, RLS, auth).
- Generated PDF/PNG layouts not yet visually verified by the user in a browser — needs confirmation after next booking.