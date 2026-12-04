import { createFileRoute } from "@tanstack/react-router";

// GetPay calls this when a payment changes state, even if the reader closed the page.
// Nothing is granted from the browser: the signature is checked, then GetPay is asked again.
export const Route = createFileRoute("/api/public/getpay/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { verifyGetpaySignature, getpayRequest, paymentOf, PAID_STATUSES, completePayment, getpayKeys } =
          await import("@/lib/getpay.server");
        if (!getpayKeys().webhook) return new Response("Not configured", { status: 503 });

        const raw = await request.text();
        const ok = await verifyGetpaySignature({
          raw,
          timestamp: request.headers.get("x-getpay-timestamp") ?? "",
          signature: request.headers.get("x-getpay-signature") ?? "",
          previous: request.headers.get("x-getpay-signature-previous") ?? "",
          secret: getpayKeys().webhook,
        });
        if (!ok) return new Response("Invalid signature", { status: 401 });

        let event: { type?: string; data?: { payment?: Record<string, unknown> } };
        try {
          event = JSON.parse(raw);
        } catch {
          return new Response("Bad request", { status: 400 });
        }
        const type = event.type ?? "";
        const payment = event.data?.payment;
        const rawId = payment?.["payment_id"] ?? payment?.["id"];
        const payId = typeof rawId === "string" ? rawId : "";
        if (!payId || !/^payment\.(paid|completed|status_changed)$/.test(type)) return Response.json({ ok: true });

        // The webhook only tells us something changed; the payment read decides whether it was paid.
        let live: Record<string, unknown> | null = null;
        try {
          live = paymentOf(await getpayRequest("GET", `/api/v1/payments/${encodeURIComponent(payId)}`));
        } catch {
          return new Response("GetPay unavailable", { status: 502 });
        }
        const status = String(live?.["status"] ?? "");
        if (!live || !PAID_STATUSES.has(status)) return Response.json({ ok: true });

        const paid = Number(live["amount"]);
        if (!Number.isFinite(paid)) return Response.json({ ok: true, reason: "bad_amount" });
        const ref = live["merchant_reference"];
        try {
          const result = await completePayment(payId, typeof ref === "string" ? ref : null, paid);
          if (result !== "paid" && result !== "already_paid") return Response.json({ ok: true, reason: result });
        } catch (e) {
          console.error("GetPay webhook", e);
          return new Response("Could not record the payment", { status: 500 });
        }
        return Response.json({ ok: true });
      },
    },
  },
});
