import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type OwnerAnalytics = {
  readers: number; readers_7d: number; active_7d: number;
  signups: { day: string; count: number }[];
  countries: { code: string; count: number }[];
  payments_by_status: { status: string; count: number; amount: number }[];
  paid_readers: number; revenue: number; revenue_30d: number;
  revenue_daily: { day: string; amount: number; count: number }[];
  plans: { plan: string; count: number; amount: number }[];
  recent_payments: { plan: string; amount: number; currency: string; status: string; at: string; reader: string }[];
  active_members: number; free_members: number;
  top_novels: { slug: string; views: number; pdf_reads: number; pdf_downloads: number }[];
  total_listens: number; total_pdf_reads: number; total_pdf_downloads: number;
  reviews: number; avg_rating: number | null;
  ratings: { stars: number; count: number }[];
  messages: number; requests: number; requests_open: number;
};

export const ownerAnalyticsQuery = () =>
  queryOptions({
    queryKey: ["owner-analytics"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_owner_analytics");
      if (error) throw error;
      return data as unknown as OwnerAnalytics;
    },
    refetchInterval: 60_000,
  });

export type FoundReader = { user_id: string; email: string; username: string | null; country_code: string | null; created_at: string; last_sign_in_at: string | null };

export async function findReader(email: string): Promise<FoundReader | null> {
  const { data, error } = await supabase.rpc("helper_find_reader", { _email: email });
  if (error) throw error;
  return ((data ?? []) as FoundReader[])[0] ?? null;
}

export async function setReaderPassword(email: string, password: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("helper_set_password", { _email: email, _new_password: password });
  if (error) throw error;
  return data === true;
}
