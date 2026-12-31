const functionVersion = "2026-11-09";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};
const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const required = (value: unknown, name: string) => { if (typeof value !== "string" || value.trim().length === 0 || value.length > 200) throw new Error(`Invalid ${name}`); return value.trim(); };
const htmlEscape = (value: string) => value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character] ?? character));
const attachment = (filename: string, content: string) => ({ filename, content: btoa(unescape(encodeURIComponent(content))) });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  try {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const apiKey = Deno.env.get("RESEND_API_KEY");
    const from = Deno.env.get("RESEND_FROM_EMAIL");
    if (!apiKey || !from) return json({ error: "Email delivery is not configured" }, 503);
    const body = await req.json() as Record<string, unknown>;
    const email = required(body.email, "email");
    const reference = required(body.reference, "reference");
    const name = required(body.name, "name");
    const origin = required(body.origin, "origin");
    const destination = required(body.destination, "destination");
    const travelDate = required(body.travelDate, "travel date");
    const seat = required(body.seat, "seat");
    const boardingGroup = required(body.boardingGroup, "boarding group");
    const ticketNumber = required(body.ticketNumber, "ticket number");
    const total = required(body.total, "total");
    const ticketHtml = `<h1>Flyero e-ticket</h1><p>Passenger: ${htmlEscape(name)}</p><p>Booking: ${htmlEscape(reference)}</p><p>Route: ${htmlEscape(origin)} to ${htmlEscape(destination)}</p><p>Date: ${htmlEscape(travelDate)}</p><p>Total: ${htmlEscape(total)}</p>`;
    const boardingHtml = `<h1>Flyero boarding pass</h1><p>${htmlEscape(origin)} to ${htmlEscape(destination)}</p><p>Passenger: ${htmlEscape(name)}</p><p>Seat: ${htmlEscape(seat)}</p><p>Group: ${htmlEscape(boardingGroup)}</p><p>Ticket: ${htmlEscape(ticketNumber)}</p>`;
    const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [email], subject: `Your Flyero booking ${reference} is confirmed`, html: `<p>Hi ${htmlEscape(name)},</p><p>Your Flyero journey is confirmed. Your e-ticket and boarding pass are attached.</p><p><strong>${htmlEscape(origin)} → ${htmlEscape(destination)}</strong><br />${htmlEscape(travelDate)} · Seat ${htmlEscape(seat)}</p>`, attachments: [attachment(`flyero-${reference}-ticket.html`, ticketHtml), attachment(`flyero-${reference}-boarding-pass.html`, boardingHtml)] }) });
    if (!response.ok) return json({ error: "Email provider unavailable" }, 502);
    return json({ sent: true });
  } catch (error) {
    console.error("send-booking-email failed", error);
    return json({ error: "Unable to send booking email" }, 400);
  }
});
