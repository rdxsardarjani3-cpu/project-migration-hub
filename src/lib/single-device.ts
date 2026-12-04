import { supabase } from "@/integrations/supabase/client";

export type ClaimSessionResult = "claimed" | "owner";

let activation: Promise<ClaimSessionResult> | null = null;
let fallbackDeviceId: string | null = null;
const DEVICE_KEY = "nf-device-id";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Stable per browser storage; a different phone or browser gets a different identifier. */
function currentDeviceId(): string {
  try {
    const saved = window.localStorage.getItem(DEVICE_KEY);
    if (saved && UUID.test(saved)) return saved;
    const created = crypto.randomUUID();
    window.localStorage.setItem(DEVICE_KEY, created);
    return created;
  } catch {
    fallbackDeviceId ??= crypto.randomUUID();
    return fallbackDeviceId;
  }
}

/** Only reader logins revoke other devices; the owner account stays exempt. */
export function shouldSignOutOtherSessions(result: ClaimSessionResult): boolean {
  return result === "claimed";
}

const CLAIMED_KEY = "nf-claimed-session";
const RETRY_DELAYS_MS = [700, 1800];

/** The sign-in's own id from its access token; null when the token cannot be read. */
export function sessionIdOf(accessToken: string | null | undefined): string | null {
  const part = accessToken?.split(".")[1];
  if (!part) return null;
  try {
    const parsed: unknown = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    if (typeof parsed !== "object" || parsed === null || !("session_id" in parsed)) return null;
    return typeof parsed.session_id === "string" && parsed.session_id ? parsed.session_id : null;
  } catch {
    return null;
  }
}

/** A sign-in claims the device once; repeat SIGNED_IN events (tab refocus, other tabs) must not claim again. */
export function needsClaim(sessionId: string | null, lastClaimed: string | null): boolean {
  return sessionId === null || sessionId !== lastClaimed;
}

function readClaimed(): string | null {
  try { return window.localStorage.getItem(CLAIMED_KEY); } catch { return null; }
}

function rememberClaimed(sessionId: string | null): void {
  if (!sessionId) return;
  try { window.localStorage.setItem(CLAIMED_KEY, sessionId); } catch { /* blocked storage: claim again next time */ }
}

async function claimOnce(accessToken: string | undefined): Promise<ClaimSessionResult> {
  const call = supabase.rpc("claim_device_session", { _device_id: currentDeviceId() });
  // Send the fresh token itself: right after sign-in the stored session can lag behind.
  if (accessToken) call.setHeader("Authorization", `Bearer ${accessToken}`);
  const { data, error } = await call;
  if (error || (data !== "claimed" && data !== "owner")) {
    throw new Error("Could not protect this sign-in session.");
  }
  if (shouldSignOutOtherSessions(data)) {
    const revoked = await supabase.auth.signOut({ scope: "others" });
    if (revoked.error) throw revoked.error;
  }
  return data;
}

/**
 * Make this login the reader's only active session and revoke every other refresh session.
 * Resolves "skipped" when this sign-in already claimed the device; retries brief failures.
 */
export function activateReaderSession(accessToken?: string): Promise<ClaimSessionResult | "skipped"> {
  const sessionId = sessionIdOf(accessToken);
  if (!needsClaim(sessionId, readClaimed())) return Promise.resolve("skipped");
  if (activation) return activation;
  const task = (async (): Promise<ClaimSessionResult> => {
    for (let attempt = 0; ; attempt++) {
      try {
        const result = await claimOnce(accessToken);
        rememberClaimed(sessionId);
        return result;
      } catch (error) {
        const wait = RETRY_DELAYS_MS[attempt];
        if (wait === undefined) throw error;
        await new Promise<void>((resolve) => setTimeout(resolve, wait));
      }
    }
  })();
  activation = task;
  const clear = () => { if (activation === task) activation = null; };
  void task.then(clear, clear);
  return task;
}

/** null means the check could not run (for example offline), so never log out on that result. */
export async function verifyReaderSession(): Promise<boolean | null> {
  try {
    if (activation) await activation;
    // Without a readable sign-in the server would answer "not this device"; that is "could not check".
    const { data: current } = await supabase.auth.getSession();
    const token = current.session?.access_token;
    if (!token) return null;
    const { data, error } = await supabase
      .rpc("verify_device_session", { _device_id: currentDeviceId() })
      .setHeader("Authorization", `Bearer ${token}`);
    if (error) return null;
    return data === true;
  } catch {
    return null;
  }
}
