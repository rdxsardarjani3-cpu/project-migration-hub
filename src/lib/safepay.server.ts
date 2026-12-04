// Server-only Safepay helpers (Express / Hosted Checkout).
export function safepayEnv() {
  const env = process.env["SAFEPAY_ENV"] === "production" ? "production" : "sandbox";
  const api = env === "production" ? "https://api.getsafepay.com" : "https://sandbox.api.getsafepay.com";
  const checkout = env === "production" ? "https://getsafepay.com" : "https://sandbox.api.getsafepay.com";
  return { env, api, checkout };
}

export async function safepayRequest(method: string, path: string, body?: unknown) {
  const { api } = safepayEnv();
  const res = await fetch(api + path, {
    method,
    headers: { "Content-Type": "application/json", Accept: "application/json", "X-SFPY-MERCHANT-SECRET": process.env["SAFEPAY_SECRET_KEY"] ?? "" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const json = (await res.json().catch(() => null)) as { data?: unknown } | null;
  if (!res.ok) { console.error("Safepay", path, res.status, JSON.stringify(json)); throw new Error("Safepay request failed"); }
  return json?.data;
}

/** True when Safepay says this tracker was paid. */
export async function isPaid(tracker: string): Promise<boolean> {
  const d = (await safepayRequest("GET", `/reporter/api/v1/payments/${encodeURIComponent(tracker)}`)) as { tracker?: { state?: string } } | undefined;
  return d?.tracker?.state === "TRACKER_ENDED";
}

export async function hmacHex(secret: string, message: string, hash: "SHA-256" | "SHA-512" = "SHA-512"): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/** Marks the checkout paid and adds membership time (idempotent). */
export async function completePayment(tracker: string, reference: string | null) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("complete_payment", { _tracker: tracker, _reference: reference ?? "" });
  if (error) throw new Error(error.message);
  return data as string;
}
