import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type PaymentNotice = {
  id: string;
  user_id: string;
  plan_name: string;
  amount: number;
  currency: string;
  status: string;
  paid_at: string | null;
  created_at: string;
  email: string | null;
};

/** Only completed, unseen payments belong in the owner's payment alert count. */
export function isUnseenPayment(payment: Pick<PaymentNotice, "id" | "status">, seenIds: readonly string[]): boolean {
  return payment.status === "paid" && !seenIds.includes(payment.id);
}

export function paymentDate(payment: Pick<PaymentNotice, "paid_at" | "created_at">): string {
  return payment.paid_at ?? payment.created_at;
}

const SEEN_KEY = "nf-owner-seen-payments";

export function readSeenPaymentIds(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string").slice(0, 100) : [];
  } catch {
    return [];
  }
}

export function markPaymentNotificationsSeen(ids: readonly string[]): void {
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify(ids.slice(0, 100)));
  } catch {
    // A blocked local store only means the alerts reappear next time; payments stay safe.
  }
}

export const paymentNotificationsQuery = () =>
  queryOptions({
    queryKey: ["admin-payment-notifications"],
    refetchInterval: 15_000,
    queryFn: async (): Promise<PaymentNotice[]> => {
      const [payments, readers] = await Promise.all([
        supabase
          .from("payments")
          .select("id, user_id, plan_name, amount, currency, status, paid_at, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
        supabase.from("member_keys").select("user_id, email").limit(1000),
      ]);
      if (payments.error) throw payments.error;
      if (readers.error) throw readers.error;
      const emails = new Map((readers.data ?? []).map((reader) => [reader.user_id, reader.email]));
      return (payments.data ?? []).map((payment) => ({
        ...payment,
        amount: Number(payment.amount),
        email: emails.get(payment.user_id) ?? null,
      }));
    },
  });
