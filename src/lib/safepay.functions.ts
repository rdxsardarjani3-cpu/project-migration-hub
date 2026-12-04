import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { safepayEnv, safepayRequest } from "./safepay.server";

/** Starts a Safepay hosted checkout for one plan and returns the page to send the reader to. */
export const startCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ planId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const apiKey = process.env["SAFEPAY_API_KEY"];
    if (!apiKey || !process.env["SAFEPAY_SECRET_KEY"]) return { url: null, error: "Online payment is not set up yet." };
    const { data: u } = await context.supabase.auth.getUser();
    const userId = u.user?.id;
    if (!userId) return { url: null, error: "Please sign in first." };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: plan } = await supabaseAdmin.from("membership_plans").select("*").eq("id", data.planId).eq("active", true).maybeSingle();
    if (!plan) return { url: null, error: "This plan is not available." };

    const { env, checkout: checkoutBase } = safepayEnv();
    let tracker: string | undefined;
    let tbt: string | undefined;
    try {
      const session = (await safepayRequest("POST", "/order/payments/v3/", {
        merchant_api_key: apiKey, intent: "CYBERSOURCE", mode: "payment",
        currency: plan.currency || "PKR", amount: Math.round(Number(plan.price) * 100), include_fees: false,
      })) as { tracker?: { token?: string } } | undefined;
      tracker = session?.tracker?.token;
      tbt = (await safepayRequest("POST", "/client/passport/v1/token")) as string | undefined;
    } catch { /* logged in safepayRequest */ }
    if (!tracker || typeof tbt !== "string" || !tbt) return { url: null, error: "Payment could not start. Please try again." };
    const { data: pay, error } = await supabaseAdmin.from("payments").insert({
      user_id: userId, plan_id: plan.id, plan_name: plan.name, months: plan.months, amount: plan.price, currency: plan.currency || "PKR", tracker,
    }).select("id").single();
    if (error) throw new Error("Could not save the payment.");

    const origin = new URL(getRequest().url).origin;
    const q = new URLSearchParams({
      tbt, tracker, environment: env, source: "hosted", order_id: pay.id,
      redirect_url: `${origin}/api/public/safepay/return`,
      cancel_url: `${origin}/plans?payment=cancelled`,
    });
    return { url: `${checkoutBase}/embedded/?${q}`, error: null };
  });
