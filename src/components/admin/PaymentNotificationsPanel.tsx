import { BellRing, CheckCircle2 } from "lucide-react";
import type { PaymentNotice } from "@/lib/payment-notifications";
import { paymentDate } from "@/lib/payment-notifications";

const date = (value: string) => new Date(value).toLocaleString("en-GB", {
  day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
});

export function PaymentNotificationsPanel({ notices }: { notices: PaymentNotice[] }) {
  const paid = notices.filter((payment) => payment.status === "paid");
  return (
    <section>
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-primary/15 p-3 text-primary"><BellRing className="h-5 w-5" /></span>
        <div>
          <h2 className="font-display text-3xl">Payment notifications</h2>
          <p className="text-sm text-muted-foreground">Completed reader payments appear here automatically.</p>
        </div>
      </div>
      {paid.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No completed payments yet. This list refreshes while the owner portal is open.
        </div>
      ) : (
        <ul className="mt-6 space-y-3">
          {paid.map((payment) => (
            <li key={payment.id} className="rounded-xl border border-border bg-card-grad p-4">
              <div className="flex flex-wrap items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">Payment received</p>
                  <p className="mt-1 break-words text-sm text-muted-foreground">
                    {payment.email ?? `Reader ${payment.user_id.slice(0, 8)}`} paid for {payment.plan_name}.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{date(paymentDate(payment))}</p>
                </div>
                <p className="font-display text-2xl text-primary">{payment.currency} {payment.amount.toLocaleString()}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
