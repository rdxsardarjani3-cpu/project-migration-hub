import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/lib/account";
import { canOpenPaid, myFreeAccessQuery } from "@/lib/free-members";

export type Plan = { id: string; name: string; months: number; price: number; currency: string; description: string | null; active: boolean; sort: number };
export type PaidRules = { novels: Map<string, boolean>; episodes: Set<string> };
export type Membership = { id: string; plan_name: string; starts_at: string; ends_at: string; is_trial: boolean };

/** Pure rule: a part is paid when its whole novel is paid or that part is marked paid. */
export function isPaidEpisode(rules: PaidRules | undefined, slug: string, episodeId: string): boolean {
  if (!rules) return false;
  if (rules.novels.get(slug) === true) return true;
  return rules.episodes.has(episodeId);
}

/** Pure rule: access lasts until the latest end date that is still in the future. */
export function activeUntil(list: Pick<Membership, "ends_at">[], now: number = Date.now()): Date | null {
  const best = list.reduce<number>((m, x) => Math.max(m, new Date(x.ends_at).getTime()), 0);
  return best > now ? new Date(best) : null;
}

/** WhatsApp click-to-chat link for reader help. */
export function whatsappLink(number: string | null | undefined): string | null {
  const digits = (number ?? "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  const text = "Assalam o Alaikum! Mujhe Novels Forever ke plan ke baare mein madad chahiye.";
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export const plansQuery = () =>
  queryOptions({
    queryKey: ["membership-plans"],
    queryFn: async (): Promise<Plan[]> => {
      const { data, error } = await supabase.from("membership_plans").select("*").order("sort").order("months");
      if (error) throw error;
      return (data ?? []).map((p) => ({ ...p, price: Number(p.price) }));
    },
  });

export const settingsQuery = () =>
  queryOptions({
    queryKey: ["membership-settings"],
    queryFn: async () => {
      const { data: rows, error } = await supabase.rpc("get_membership_settings");
      if (error) throw error;
      const data = rows?.[0];
      return { whatsapp: data?.whatsapp_number ?? "", trialDays: data?.trial_days ?? 0 };
    },
  });

export const paidRulesQuery = () =>
  queryOptions({
    queryKey: ["paid-rules"],
    staleTime: 60_000,
    queryFn: async (): Promise<PaidRules> => {
      const { data, error } = await supabase.rpc("get_paid_rules");
      if (error) throw error;
      const rows = data ?? [];
      return {
        novels: new Map(rows.filter((r) => r.kind === "novel").map((r) => [r.ref, r.whole ?? true])),
        episodes: new Set(rows.filter((r) => r.kind === "episode").map((r) => r.ref)),
      };
    },
  });

export const myMembershipQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-membership", userId],
    queryFn: async () => {
      const { data: key, error: kErr } = await supabase.rpc("my_member_key");
      if (kErr) throw kErr;
      const { data, error } = await supabase
        .from("memberships")
        .select("id, plan_name, starts_at, ends_at, is_trial")
        .eq("user_id", userId)
        .order("ends_at", { ascending: false });
      if (error) throw error;
      return { key: key as string, list: (data ?? []) as Membership[] };
    },
  });

/** What the current reader may play. Display gate only; owners always pass. */
export function useMemberAccess() {
  const account = useAccount();
  const { data: rules } = useQuery(paidRulesQuery());
  const { data: mine } = useQuery({ ...myMembershipQuery(account?.id ?? ""), enabled: Boolean(account?.id) });
  const { data: isOwner } = useQuery({
    queryKey: ["is-admin", account?.id ?? ""],
    enabled: Boolean(account?.id),
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", account!.id).eq("role", "admin").maybeSingle();
      return data?.role === "admin";
    },
  });
  const { data: isFree } = useQuery({ ...myFreeAccessQuery(account?.id ?? ""), enabled: Boolean(account?.id) });
  const until = mine ? activeUntil(mine.list) : null;
  const hasAccess = canOpenPaid({ isOwner: Boolean(isOwner), planActive: Boolean(until), isFree: Boolean(isFree) });
  const locked = (slug: string, episodeId: string) => !hasAccess && isPaidEpisode(rules, slug, episodeId);
  const isPaid = (slug: string, episodeId: string) => isPaidEpisode(rules, slug, episodeId);
  return { account, rules, hasAccess, until, isFree: Boolean(isFree), key: mine?.key ?? null, locked, isPaid };
}

// ---- Owner actions ----
export async function savePlan(p: Partial<Plan> & { name: string; months: number; price: number }) {
  const row = { name: p.name, months: p.months, price: p.price, currency: p.currency ?? "PKR", description: p.description ?? null, active: p.active ?? true, sort: p.sort ?? 0 };
  const { error } = p.id ? await supabase.from("membership_plans").update(row).eq("id", p.id) : await supabase.from("membership_plans").insert(row);
  if (error) throw error;
}
export async function deletePlan(id: string) {
  const { error } = await supabase.from("membership_plans").delete().eq("id", id);
  if (error) throw error;
}
export async function saveSettings(whatsapp: string, trialDays: number) {
  const { error } = await supabase.from("membership_settings").update({ whatsapp_number: whatsapp.trim() || null, trial_days: trialDays, updated_at: new Date().toISOString() }).eq("id", 1);
  if (error) throw error;
}
export async function setNovelPaid(slug: string, whole: boolean | null) {
  const { error } = whole === null
    ? await supabase.from("paid_novels").delete().eq("novel_slug", slug)
    : await supabase.from("paid_novels").upsert({ novel_slug: slug, whole, updated_at: new Date().toISOString() });
  if (error) throw error;
}
export async function setEpisodePaid(slug: string, episodeId: string, paid: boolean) {
  const { error } = paid
    ? await supabase.from("paid_episodes").upsert({ episode_id: episodeId, novel_slug: slug })
    : await supabase.from("paid_episodes").delete().eq("episode_id", episodeId);
  if (error) throw error;
}
export async function removeMembership(id: string) {
  const { error } = await supabase.from("memberships").delete().eq("id", id);
  if (error) throw error;
}
export const membersQuery = () =>
  queryOptions({
    queryKey: ["admin-members"],
    queryFn: async () => {
      const [k, m] = await Promise.all([
        supabase.from("member_keys").select("user_id, key, email, created_at").order("created_at", { ascending: false }).limit(1000),
        supabase.from("memberships").select("id, user_id, plan_name, starts_at, ends_at, is_trial").order("ends_at", { ascending: false }).limit(5000),
      ]);
      if (k.error) throw k.error;
      if (m.error) throw m.error;
      return (k.data ?? []).map((row) => {
        const list = (m.data ?? []).filter((x) => x.user_id === row.user_id) as Membership[];
        return { ...row, list, until: activeUntil(list) };
      });
    },
  });
