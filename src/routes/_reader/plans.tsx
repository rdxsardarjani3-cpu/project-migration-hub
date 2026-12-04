import { supabase } from "@/integrations/supabase/client";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, CreditCard, Crown, Loader2, MessageCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { openLogin } from "@/lib/reader";
import { plansQuery, settingsQuery, useMemberAccess, whatsappLink } from "@/lib/membership";
import { cn } from "@/lib/utils";
import { startGetPayCheckout, syncMyGetPayPayments } from "@/lib/getpay.functions";

export const Route = createFileRoute("/_reader/plans")({
  head: () => ({
    meta: [
      { title: "Membership Plans — Novels Forever" },
      { name: "description", content: "Unlock every paid Urdu audio novel and episode on Novels Forever. Choose a 1, 2 or 3 month plan and pay securely online with GetPay." },
      { property: "og:title", content: "Membership Plans — Novels Forever" },
      { property: "og:description", content: "Unlock every paid Urdu audio novel on Novels Forever." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlansPage,
});

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

function PlansPage() {
  const { data: plans } = useQuery(plansQuery());
  const { data: settings } = useQuery(settingsQuery());
  const { account, until, isFree } = useMemberAccess();
  const qc = useQueryClient();
  const checkout = useServerFn(startGetPayCheckout);
  const [paying, setPaying] = useState<string | null>(null);
  const sync = useServerFn(syncMyGetPayPayments);

  useEffect(() => {
    if (!account) return;
    sync()
      .then((r) => {
        if (r.activated > 0) {
          toast.success("Payment received! Your plan is now active.");
          void qc.invalidateQueries({ queryKey: ["my-membership"] });
        }
      })
      .catch(() => {});
  }, [account, sync, qc]);
  const wa = whatsappLink(settings?.whatsapp);
  const active = (plans ?? []).filter((p) => p.active);
  const best = active.length > 1 ? active.reduce((a, b) => (b.price / b.months < a.price / a.months ? b : a)) : null;

  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("payment");
    if (!status) return;
    if (status === "success") { toast.success("Payment received! Your plan is now active."); void qc.invalidateQueries({ queryKey: ["my-membership"] }); }
    else if (status === "cancelled") toast("Payment cancelled. No money was taken.");
    else if (status === "pending") toast("Payment is still processing. Your plan will start as soon as GetPay confirms it.");
    else toast.error("Payment could not be confirmed. If money was taken, contact us on WhatsApp.");
    window.history.replaceState(null, "", "/plans");
  }, [qc]);

  const pay = async (planId: string) => {
    setPaying(planId);
    try {
      const r = await checkout({ data: { planId } });
      if (r.url) { window.location.href = r.url; return; }
      toast.error(r.error ?? "Payment could not start.");
    } catch {
      const { data } = await supabase.auth.getSession();
      toast.error(data.session ? "Payment could not start. Please try again in a moment." : "Please sign in first, then tap Pay now.");
    }
    setPaying(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="text-center">
        <p className="text-xs uppercase tracking-[0.3em] text-primary/80">Membership</p>
        <h1 className="mt-2 font-display text-5xl font-semibold md:text-6xl">Unlock every story</h1>
        <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
          Pay securely online with GetPay — paid novels and episodes open for you right away.
          {settings?.trialDays ? ` New readers get a ${settings.trialDays}-day free trial.` : ""}
        </p>
        {account && until && (
          <div className="gold-frame mx-auto mt-6 max-w-xl rounded-2xl border border-primary/60 bg-card-grad p-5 text-left">
            <div className="flex items-start gap-3">
              <Crown className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="font-display text-xl font-semibold text-primary">Your plan is active</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  You can now listen to every paid novel and episode. Your membership runs until {day(until)}.
                </p>
                <Button asChild size="sm" className="mt-3">
                  <Link to="/novels">Start listening</Link>
                </Button>
              </div>
            </div>
          </div>
        )}
        {account && !until && isFree && (
          <div className="gold-frame mx-auto mt-6 max-w-xl rounded-2xl border border-primary/60 bg-card-grad p-5 text-left">
            <div className="flex items-start gap-3">
              <Crown className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="font-display text-xl font-semibold text-primary">You have free access</p>
                <p className="mt-1 text-sm text-muted-foreground">Every paid novel and episode is open for you. You don't need a plan.</p>
                <Button asChild size="sm" className="mt-3">
                  <Link to="/novels">Start listening</Link>
                </Button>
              </div>
            </div>
          </div>
        )}
        {account && !until && !isFree && (
          <p className="mt-4 text-sm font-medium text-muted-foreground">You don't have an active plan yet.</p>
        )}
      </div>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {active.length === 0 && <p className="col-span-full text-center text-muted-foreground">Plans are coming soon.</p>}
        {active.map((p) => (
          <div key={p.id} className={cn("relative flex flex-col rounded-2xl border bg-card-grad p-6 transition-transform hover:-translate-y-1", best?.id === p.id ? "gold-frame border-primary/60" : "border-border")}>
            {best?.id === p.id && (
              <span className="absolute -top-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-gold px-3 py-1 text-xs font-semibold text-primary-foreground"><Sparkles className="h-3 w-3" /> Best value</span>
            )}
            <Crown className="h-6 w-6 text-primary" />
            <h2 className="mt-3 font-display text-3xl">{p.name}</h2>
            <p className="text-sm text-muted-foreground">{p.months} month{p.months > 1 ? "s" : ""}</p>
            <p className="mt-4"><span className="font-display text-5xl">{p.price.toLocaleString()}</span> <span className="text-muted-foreground">{p.currency}</span></p>
            {p.months > 1 && <p className="text-xs text-muted-foreground">≈ {Math.round(p.price / p.months).toLocaleString()} {p.currency} / month</p>}
            <ul className="mt-5 flex-1 space-y-2 text-sm">
              {[p.description, "All paid novels & episodes", "Plays right here on the site", "No auto-renewal"].filter(Boolean).map((t) => (
                <li key={t} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> {t}</li>
              ))}
            </ul>
            {account ? (
              <Button variant={best?.id === p.id ? "gold" : "glass"} className="mt-6" disabled={paying !== null} onClick={() => void pay(p.id)}>
                {paying === p.id ? <Loader2 className="animate-spin" /> : <CreditCard />} Pay now
              </Button>
            ) : (
              <Button variant="glass" className="mt-6" onClick={() => openLogin()}>Sign in to buy</Button>
            )}
          </div>
        ))}
      </div>

      <ol className="mx-auto mt-14 grid max-w-4xl gap-4 sm:grid-cols-3">
        {["Sign in and choose a plan", "Pay securely with GetPay", "Your plan starts instantly"].map((t, i) => (
          <li key={t} className="rounded-xl border border-border p-4 text-sm"><span className="font-display text-3xl text-primary">{i + 1}</span><p className="mt-1">{t}</p></li>
        ))}
      </ol>
      {wa && (
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Need help? <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><MessageCircle className="h-4 w-4" /> WhatsApp us</a>
        </p>
      )}
      <p className="mt-4 text-center text-sm text-muted-foreground"><Link to="/novels" className="text-primary hover:underline">Browse novels</Link></p>
    </div>
  );
}
