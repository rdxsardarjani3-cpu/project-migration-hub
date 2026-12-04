import { useQuery } from "@tanstack/react-query";
import { useAccount } from "@/lib/account";
import { isAdminQuery } from "@/lib/admin";

/** True when the signed-in account has the owner role (display only — the database re-checks every owner action). */
export function useIsOwner(): boolean {
  const account = useAccount();
  const { data } = useQuery({
    ...isAdminQuery(account?.id ?? ""),
    enabled: Boolean(account?.id),
    staleTime: 5 * 60_000,
  });
  return Boolean(account?.id && data);
}
