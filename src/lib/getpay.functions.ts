import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getpayReady, getpayRequest, paymentOf } from "./getpay.server";

/** Starts a GetPay hosted checkout for one plan and returns the page to send the reader to. */
export const startGetPayCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ planId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!getpayReady()) return { url: null, error: "Online payment is not set up yet." };
    const { data: u } = await context.supabase.auth.getUser();
    const userId = u.user?.id;
    if (!userId) return { url: null, error: "Please sign in first." };

    // Uses the reader's own session (no master key) so this also works on Vercel.
    const { data: rows, error } = await context.supabase.rpc("start_getpay_payment", { _plan_id: data.planId });
    const started = Array.isArray(rows) ? rows[0] : rows;
    if (error || !started) return { url: null, error: "This plan is not available." };
    const pay = { id: started.payment_id as string };
    const plan = { price: Number(started.amount), currency: started.currency as string, name: started.plan_name as string };

    const email = u.user?.email;
    let created: Record<string, unknown> | null = null;
    try {
      created = await getpayRequest(
        "POST",
        "/api/v1/payments",
        {
          amount: Number(plan.price).toFixed(2),
          currency: plan.currency || "PKR",
          merchant_reference: pay.id,
          description: `Novels Forever — ${plan.name}`,
          expires_in_minutes: 15,
          ...(email ? { payer_email: email } : {}),
        },
        `nf-${pay.id}`,
      );
    } catch {
      return { url: null, error: "Payment could not start. Please try again." };
    }

    const p = paymentOf(created);
    const payId = p?.["payment_id"] ?? p?.["id"];
    const checkout = p?.["checkout_url"];
    if (typeof payId !== "string" || typeof checkout !== "string" || !checkout) {
      return { url: null, error: "Payment could not start. Please try again." };
    }
    await context.supabase.rpc("set_getpay_tracker", { _payment_id: pay.id, _tracker: payId });
    const url = checkout.startsWith("http") ? checkout : `https://getpay.pk${checkout}`;
    return { url, error: null };
  });

/**
 * Checks the signed-in reader's own unpaid checkouts with GetPay and activates any that
 * GetPay confirms as paid. Covers payments where the reader never came back to the site
 * and the webhook did not arrive.
 */
export const syncMyGetPayPayments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!getpayReady()) return { activated: 0 };
    const { completePayment, PAID_STATUSES } = await import("./getpay.server");
    const { data: rows } = await context.supabase
      .from("payments")
      .select("id, tracker")
      .eq("user_id", context.userId)
      .eq("status", "pending")
      .not("tracker", "is", null)
      .order("created_at", { ascending: false })
      .limit(5);
    let activated = 0;
    for (const row of rows ?? []) {
      const tracker = row.tracker as string;
      if (!/^[A-Za-z0-9_-]{6,80}$/.test(tracker)) continue;
      try {
        const live = paymentOf(await getpayRequest("GET", `/api/v1/payments/${encodeURIComponent(tracker)}`));
        if (!live || !PAID_STATUSES.has(String(live["status"] ?? ""))) continue;
        const paid = Number(live["amount"]);
        if (!Number.isFinite(paid)) continue;
        const ref = live["merchant_reference"];
        const r = await completePayment(tracker, typeof ref === "string" ? ref : null, paid);
        if (r === "paid") activated++;
      } catch (e) {
        console.error("GetPay sync", e);
      }
    }
    return { activated };
  });
