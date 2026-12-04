// Server-only GetPay helpers (hosted checkout + signed webhooks).
// Keys decide the environment: gp_pk_test_... / gp_sk_test_... never mix with live keys.
const API = "https://getpay.pk";

/** Statuses that mean the money is really in: fulfil only on these. */
export const PAID_STATUSES = new Set(["PAID", "COMPLETED"]);

/** A webhook timestamp older/newer than this is rejected (seconds). */
export const MAX_SKEW_SECONDS = 300;

export function getpayKeys() {
  return {
    public: process.env["GETPAY_PUBLIC_KEY"] ?? "",
    secret: process.env["GETPAY_SECRET_KEY"] ?? "",
    webhook: process.env["GETPAY_WEBHOOK_SECRET"] ?? "",
  };
}

/** True when the checkout API keys are in place. */
export function getpayReady(): boolean {
  const k = getpayKeys();
  return Boolean(k.public && k.secret);
}

export async function getpayRequest(
  method: string,
  path: string,
  body?: unknown,
  idempotencyKey?: string,
) {
  const { public: pk, secret: sk } = getpayKeys();
  const res = await fetch(API + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-GetPay-Key": pk,
      Authorization: `Bearer ${sk}`,
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    console.error("GetPay", path, res.status, JSON.stringify(json));
    throw new Error("GetPay request failed");
  }
  return json;
}

/** The payment object, whether GetPay sends it bare or wrapped in `data`. */
export function paymentOf(json: Record<string, unknown> | null): Record<string, unknown> | null {
  const wrapped = json?.["data"];
  if (wrapped && typeof wrapped === "object") return wrapped as Record<string, unknown>;
  return json;
}

/** Hex HMAC-SHA256 of a message, keyed with a secret. */
export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/**
 * True when the delivery was signed by GetPay right now.
 * The signature is HMAC-SHA256 over `timestamp + "." + raw body`, and a delivery
 * whose clock is more than five minutes off is refused. A secret that was just
 * rotated is still accepted through the previous-secret header for 24 hours.
 */
export async function verifyGetpaySignature(input: {
  raw: string;
  timestamp: string;
  signature: string;
  previous?: string;
  secret: string;
  nowSeconds?: number;
}): Promise<boolean> {
  const { raw, timestamp, signature, previous, secret } = input;
  if (!secret || !timestamp || (!signature && !previous)) return false;
  if (!/^\d{1,20}$/.test(timestamp)) return false;
  const skew = Math.abs((input.nowSeconds ?? Math.floor(Date.now() / 1000)) - Number(timestamp));
  if (skew > MAX_SKEW_SECONDS) return false;
  const expected = await hmacHex(secret, `${timestamp}.${raw}`);
  if (safeEqual(expected, signature)) return true;
  return Boolean(previous) && safeEqual(expected, previous ?? "");
}

/**
 * Marks the checkout paid and adds membership time (idempotent), after the server has
 * confirmed with GetPay. Uses the public key plus GETPAY_DB_TOKEN, checked inside the
 * database, so it needs no master key and runs on Vercel too.
 */
export async function completePayment(tracker: string, reference: string | null, amount: number) {
  const url = import.meta.env["VITE_SUPABASE_URL"] || process.env["SUPABASE_URL"];
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] || process.env["SUPABASE_PUBLISHABLE_KEY"];
  const res = await fetch(`${url}/rest/v1/rpc/server_complete_getpay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
    body: JSON.stringify({ _token: process.env["GETPAY_DB_TOKEN"] ?? "", _tracker: tracker, _reference: reference ?? "", _amount: amount }),
  });
  const out = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`complete failed ${res.status} ${JSON.stringify(out)}`);
  return String(out);
}
