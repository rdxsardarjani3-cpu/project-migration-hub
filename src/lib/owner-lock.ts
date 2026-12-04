import { supabase } from "@/integrations/supabase/client";

export type LockKind = "pin" | "pattern" | "password";
const UNLOCK_KEY = "nf-owner-unlocked";

/** Problem with a new lock code, or null when it can be saved. */
export function lockCodeProblem(kind: LockKind, code: string): string | null {
  if (kind === "pin") return /^\d{4,8}$/.test(code) ? null : "PIN 4 se 8 numbers ka hona chahiye.";
  if (kind === "pattern") return code.split("-").length >= 4 ? null : "Pattern kam az kam 4 dots ka banayen.";
  return code.length >= 6 && code.length <= 100 ? null : "Password kam az kam 6 characters ka ho.";
}

export async function getLockKind(): Promise<LockKind | null> {
  const { data, error } = await supabase.rpc("owner_lock_kind");
  if (error) return null;
  return (data as LockKind | null) ?? null;
}

export async function checkLock(code: string) {
  const { data, error } = await supabase.rpc("check_owner_lock", { _code: code });
  if (error) throw new Error("Abhi check nahi ho saka, dobara koshish karein.");
  return data === true;
}

export async function setLock(kind: LockKind | null, code = "") {
  const { error } = await supabase.rpc("set_owner_lock", { _kind: kind as string, _code: code });
  if (error) throw new Error(error.message);
}

export const isUnlocked = () => typeof window !== "undefined" && sessionStorage.getItem(UNLOCK_KEY) === "1";
export const markUnlocked = () => sessionStorage.setItem(UNLOCK_KEY, "1");
