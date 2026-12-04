import { createFileRoute } from "@tanstack/react-router";

// Safepay sends the reader back here with ?tracker=...; we ask Safepay directly whether it was paid.
async function handle(request: Request) {
  const { isPaid, completePayment } = await import("@/lib/safepay.server");
  const url = new URL(request.url);
  const tracker = url.searchParams.get("tracker") ?? "";
  const back = (s: string) => Response.redirect(`${url.origin}/plans?payment=${s}`, 303);
  if (!/^track_[A-Za-z0-9-]{8,80}$/.test(tracker)) return back("failed");
  try {
    if (!(await isPaid(tracker))) return back("pending");
    await completePayment(tracker, url.searchParams.get("reference"));
  } catch (e) { console.error("Safepay return", e); return back("failed"); }
  return back("success");
}

export const Route = createFileRoute("/api/public/safepay/return")({
  server: { handlers: { GET: ({ request }) => handle(request), POST: ({ request }) => handle(request) } },
});
