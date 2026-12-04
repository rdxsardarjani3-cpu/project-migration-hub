import { createFileRoute } from "@tanstack/react-router";

// GetPay sends the reader back here with payment_id + status. That return is navigation
// only: we ask GetPay itself whether the payment was paid before saying anything.
async function handle(request: Request) {
  const { getpayRequest, paymentOf, PAID_STATUSES, completePayment } = await import("@/lib/getpay.server");
  const url = new URL(request.url);
  const payId = url.searchParams.get("payment_id") ?? "";
  const back = (s: string) => Response.redirect(`${url.origin}/plans?payment=${s}`, 303);
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(payId)) return back("failed");

  try {
    const live = paymentOf(await getpayRequest("GET", `/api/v1/payments/${encodeURIComponent(payId)}`));
    const status = String(live?.["status"] ?? "");
    if (!live || !PAID_STATUSES.has(status)) return back(status === "FAILED" || status === "EXPIRED" ? "failed" : "pending");

    const paid = Number(live["amount"]);
    if (!Number.isFinite(paid)) return back("failed");
    const ref = live["merchant_reference"];
    const result = await completePayment(payId, typeof ref === "string" ? ref : null, paid);
    if (result === "amount_mismatch") return back("failed");
    if (result === "not_found") return back("pending");
  } catch (e) {
    console.error("GetPay return", e);
    return back("failed");
  }
  return back("success");
}

export const Route = createFileRoute("/api/public/getpay/return")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
