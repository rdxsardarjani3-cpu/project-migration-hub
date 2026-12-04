import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/lib/account";
import { verifyReaderSession } from "@/lib/single-device";

const CHECK_EVERY_MS = 20_000;

/** Signs out a replaced reader session; owner sessions always pass the server check. */
export function SingleDeviceGuard() {
  const account = useAccount();
  const queryClient = useQueryClient();
  const ending = useRef(false);

  useEffect(() => {
    if (!account?.id) {
      ending.current = false;
      return;
    }
    let active = true;
    let checking = false;

    const check = async () => {
      if (!active || checking || ending.current) return;
      checking = true;
      const current = await verifyReaderSession();
      checking = false;
      if (!active || current !== false || ending.current) return;
      ending.current = true;
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut({ scope: "local" });
      toast.error("This account was signed in on another device, so this device has been signed out.");
    };

    const first = window.setTimeout(() => void check(), 3_000);
    const interval = window.setInterval(() => void check(), CHECK_EVERY_MS);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      active = false;
      window.clearTimeout(first);
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [account?.id, queryClient]);

  return null;
}
