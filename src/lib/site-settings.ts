import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { coverSrc } from "@/lib/covers";
import { media } from "@/lib/media";

export const siteSettingsQuery = () =>
  queryOptions({
    queryKey: ["site-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("owner_photo").eq("id", 1).maybeSingle();
      return { ownerPhoto: data?.owner_photo ?? null };
    },
    staleTime: 5 * 60_000,
  });

/** Nadia Nawaz's picture: the owner's uploaded one, else the bundled photo. */
export function useOwnerPhoto(): string {
  const { data } = useQuery(siteSettingsQuery());
  return coverSrc(data?.ownerPhoto) ?? media.narrator;
}

/** Owner only (database rule): saves the uploaded picture value, or null to go back to the default. */
export async function saveOwnerPhoto(value: string | null) {
  const { error } = await supabase.from("site_settings").update({ owner_photo: value, updated_at: new Date().toISOString() }).eq("id", 1);
  if (error) throw new Error(error.message);
}
