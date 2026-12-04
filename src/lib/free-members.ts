/**
 * Free member accounts: readers the owner lets into every paid novel without a plan.
 * The owner creates the account (email + password) from the admin portal and can end
 * the free access at any time. The database decides who is free; this file only asks.
 */
import { createClient } from "@supabase/supabase-js";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { isAllowedLoginEmail, isValidUsername, type EmailAuthClient } from "@/lib/login";

export type FreeMember = { user_id: string; email: string; created_at: string };
export type FreeMemberResult = "created" | "granted-existing" | "bad-email" | "weak-password" | "error";

export type GrantResult = "ok" | "no-account" | "error";

export const MIN_FREE_PASSWORD = 8;

/** Pure rule: paid novels open for the owner, a reader with an active plan, or a free member. */
export function canOpenPaid(who: { isOwner: boolean; planActive: boolean; isFree: boolean }): boolean {
  return who.isOwner || who.planActive || who.isFree;
}

/** A site username made from the email's first part; `attempt` adds a number when the name is taken. */
export function usernameFromEmail(email: string, attempt = 0): string {
  const local = (email.trim().toLowerCase().split("@")[0] ?? "").replace(/[^a-z0-9._-]/g, "").replace(/^[._-]+/, "");
  const suffix = attempt > 0 ? String(attempt + 1) : "";
  const base = (local.length >= 3 ? local : `reader${local}`).slice(0, 32 - suffix.length);
  return `${base}${suffix}`;
}

/**
 * Creates the reader account (or reuses an existing one with that email) and gives it free access.
 * `auth` must not be the owner's own session, or creating the account would sign the owner out.
 */
export async function createFreeMember(
  auth: EmailAuthClient,
  grant: (email: string) => Promise<GrantResult>,
  isUsernameFree: (name: string) => Promise<boolean>,
  email: string,
  password: string,
): Promise<FreeMemberResult> {
  const clean = email.trim().toLowerCase();
  // An email that already has an account keeps its own password and just gets the free access.
  const first = await grant(clean);
  if (first === "ok") return "granted-existing";
  if (first === "error") return "error";
  if (!isAllowedLoginEmail(clean)) return "bad-email";
  if (password.length < MIN_FREE_PASSWORD) return "weak-password";
  let username = "";
  for (let attempt = 0; attempt < 6 && !username; attempt++) {
    const candidate = usernameFromEmail(clean, attempt);
    if (isValidUsername(candidate) && (await isUsernameFree(candidate))) username = candidate;
  }
  const signUp = await auth.signUp({
    email: clean,
    password,
    options: { data: username ? { username, display_name: username } : {} },
  });
  if (signUp.error) return /pwned|weak|leak|password/i.test(signUp.error.message) ? "weak-password" : "error";
  return (await grant(clean)) === "ok" ? "created" : "error";
}

/** Runs the real thing from the admin portal, through a throwaway client that keeps no session. */
export async function addFreeMember(email: string, password: string): Promise<FreeMemberResult> {
  const url = import.meta.env["VITE_SUPABASE_URL"] as string;
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string;
  const side = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "nf-free-member-setup" },
  });
  try {
    return await createFreeMember(
      side.auth,
      async (mail) => {
        const { error } = await supabase.rpc("grant_free_access", { _email: mail });
        if (!error) return "ok";
        return error.code === "P0002" ? "no-account" : "error";
      },
      async (name) => (await supabase.rpc("is_username_available", { _name: name })).data === true,
      email,
      password,
    );
  } finally {
    // Close the new reader's setup session; the owner's own session is untouched.
    await side.auth.signOut({ scope: "local" }).catch(() => undefined);
  }
}

export async function endFreeAccess(userId: string) {
  const { error } = await supabase.from("free_members").delete().eq("user_id", userId);
  if (error) throw error;
}

export const freeMembersQuery = () =>
  queryOptions({
    queryKey: ["admin-free-members"],
    queryFn: async (): Promise<FreeMember[]> => {
      const { data, error } = await supabase.from("free_members").select("user_id, email, created_at").order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return data ?? [];
    },
  });

export const myFreeAccessQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-free-access", userId],
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await supabase.from("free_members").select("user_id").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return Boolean(data);
    },
  });
