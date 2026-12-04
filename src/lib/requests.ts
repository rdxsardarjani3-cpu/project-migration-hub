import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const MAX_REQUEST_CHARS = 1000;

export const requestsQuery = () =>
  queryOptions({
    queryKey: ["reader-requests"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_reader_requests");
      if (error) throw error;
      return data ?? [];
    },
  });

export const memberCountsQuery = () =>
  queryOptions({
    queryKey: ["member-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_member_counts");
      if (error) throw error;
      const row = data?.[0];
      return { total: Number(row?.total_members ?? 0), signedIn: Number(row?.signed_in_members ?? 0) };
    },
    staleTime: 60_000,
  });

export async function sendRequest(name: string, message: string) {
  const text = message.trim();
  if (!text) throw new Error("Please write your request.");
  const { error } = await supabase
    .from("reader_requests")
    .insert({ name: name.trim().slice(0, 60) || "Reader", message: text.slice(0, MAX_REQUEST_CHARS) });
  if (error) throw new Error("Could not send your request. Please try again.");
}

export async function replyToRequest(id: string, reply: string | null) {
  const text = reply?.trim() || null;
  const { error } = await supabase
    .from("reader_requests")
    .update({ reply: text ? text.slice(0, 1000) : null, replied_at: text ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteRequest(id: string) {
  const { error } = await supabase.from("reader_requests").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
