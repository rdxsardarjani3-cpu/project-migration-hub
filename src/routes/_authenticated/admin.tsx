import { createFileRoute, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Bell, Crown, Gift, BookOpen, ExternalLink, FileText, Inbox, LayoutGrid, ListPlus, Sparkles, Star, Youtube } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { AddVideoWizard, type WizardInitial } from "@/components/admin/AddVideoWizard";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/admin/fields";
import { CategoriesPanel } from "@/components/admin/CategoriesPanel";
import { FeedbackPanel } from "@/components/admin/FeedbackPanel";
import { NovelsPanel } from "@/components/admin/NovelsPanel";
import { PdfPanel } from "@/components/admin/PdfPanel";
import { ReviewsPanel } from "@/components/admin/ReviewsPanel";
import { MembershipPanel } from "@/components/admin/MembershipPanel";
import { FreeMembersPanel } from "@/components/admin/FreeMembersPanel";
import { UploadsPanel } from "@/components/admin/UploadsPanel";
import { ProfilePanel } from "@/components/admin/ProfilePanel";
import { PaymentNotificationsPanel } from "@/components/admin/PaymentNotificationsPanel";
import { BarChart3, Megaphone, ShieldCheck, UserRound } from "lucide-react";
import { AnalyticsPanel } from "@/components/admin/AnalyticsPanel";
import { AnnouncementsPanel } from "@/components/admin/AnnouncementsPanel";
import { SecurityPanel } from "@/components/admin/SecurityPanel";
import { supabase } from "@/integrations/supabase/client";
import { allReviewsQuery, feedbackQuery, isAdminRole } from "@/lib/admin";
import { refreshCatalog } from "@/lib/admin-catalog";
import { categories, totalNovels, totalVideos } from "@/lib/catalog";
import {
  isUnseenPayment,
  markPaymentNotificationsSeen,
  paymentNotificationsQuery,
  readSeenPaymentIds,
} from "@/lib/payment-notifications";

const TABS = ["novels", "uploads", "categories", "reviews", "messages", "pdfs", "plans", "free", "notifications", "profile", "announcements", "security", "analytics"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_authenticated/admin")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab } =>
    TABS.includes(search["tab"] as Tab) ? { tab: search["tab"] as Tab } : {},
  beforeLoad: async ({ context }) => {
    const { data, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (error || !isAdminRole(data?.role)) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Owner Area — Novels Forever" },
      { name: "description", content: "Manage novels, episodes, categories, reviews and PDFs on Novels Forever." },
      { property: "og:title", content: "Owner Area — Novels Forever" },
      { property: "og:description", content: "Owner tools for Novels Forever." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { user } = Route.useRouteContext();
  const { tab = "novels" } = Route.useSearch();
  const navigate = useNavigate({ from: "/admin" });
  const router = useRouter();
  const qc = useQueryClient();
  const [version, setVersion] = useState(0);
  const [wizard, setWizard] = useState<WizardInitial | null>(null);
  const { data: reviews } = useQuery(allReviewsQuery());
  const { data: feedback } = useQuery(feedbackQuery());
  const { data: paymentNotices } = useQuery(paymentNotificationsQuery());
  const [seenPaymentIds, setSeenPaymentIds] = useState<string[]>(() => readSeenPaymentIds());
  const previousPayments = useRef<Set<string> | null>(null);
  const waiting = (reviews ?? []).filter((r) => !r.reply).length;
  const unseenPayments = (paymentNotices ?? []).filter((payment) => isUnseenPayment(payment, seenPaymentIds));

  useEffect(() => {
    const paid = (paymentNotices ?? []).filter((payment) => payment.status === "paid");
    const ids = new Set(paid.map((payment) => payment.id));
    if (previousPayments.current) {
      const fresh = paid.filter((payment) => !previousPayments.current?.has(payment.id));
      if (fresh.length === 1) {
        toast.success(`Payment received: ${fresh[0]?.currency} ${fresh[0]?.amount.toLocaleString()} for ${fresh[0]?.plan_name}.`);
      } else if (fresh.length > 1) {
        toast.success(`${fresh.length} new reader payments received.`);
      }
    }
    previousPayments.current = ids;
  }, [paymentNotices]);

  useEffect(() => {
    if (tab !== "notifications") return;
    const ids = (paymentNotices ?? []).filter((payment) => payment.status === "paid").map((payment) => payment.id);
    markPaymentNotificationsSeen(ids);
    setSeenPaymentIds(ids);
  }, [paymentNotices, tab]);

  const onChanged = async () => {
    await refreshCatalog();
    setVersion((v) => v + 1);
    await router.invalidate();
  };

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/login", replace: true });
  };

  const sections: { id: Tab; label: string; icon: typeof BookOpen; badge?: number }[] = [
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "novels", label: "Novels & episodes", icon: BookOpen },
    { id: "announcements", label: "Announcements", icon: Megaphone },
    { id: "uploads", label: "New on YouTube", icon: Youtube },
    { id: "plans", label: "Plans & members", icon: Crown },
    { id: "free", label: "Free members", icon: Gift },
    { id: "notifications", label: "Payment alerts", icon: Bell, badge: unseenPayments.length },
    { id: "pdfs", label: "PDFs", icon: FileText },
    { id: "categories", label: "Categories", icon: LayoutGrid },
    { id: "reviews", label: "Reviews", icon: Star, badge: waiting },
    { id: "messages", label: "Messages", icon: Inbox },
    { id: "profile", label: "Profile picture", icon: UserRound },
    { id: "security", label: "Security", icon: ShieldCheck },
  ];
  const go = (t: Tab) => void navigate({ search: { tab: t }, replace: true });
  const actions = [
    { title: "Add new novel", text: "Paste a YouTube or Google Drive link — we guide you step by step.", icon: Sparkles, onClick: () => setWizard({ mode: "new" }), main: true },
    { title: "Add next episode", text: "Add a new part to a novel that is already on the site.", icon: ListPlus, onClick: () => setWizard({ mode: "existing" }), main: false },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-primary/80">Owner area</p>
          <h1 className="mt-1 font-display text-4xl font-semibold md:text-5xl">Admin portal</h1>
          <p className="mt-1 text-sm text-muted-foreground">Signed in as {user.email}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="glass" size="icon" aria-label="Payment notifications" className="relative" onClick={() => go("notifications")}>
            <Bell />
            {unseenPayments.length > 0 && <span className="absolute -right-1.5 -top-1.5 rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">{unseenPayments.length}</span>}
          </Button>
          <Button variant="glass" asChild><Link to="/" target="_blank"><ExternalLink /> View site</Link></Button>
          <Button variant="glass" onClick={() => void signOut()}>Sign out</Button>
        </div>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {actions.map((a) => (
          <button
            key={a.title}
            type="button"
            onClick={a.onClick}
            className={cn(
              "group flex items-start gap-4 rounded-2xl border bg-card-grad p-5 text-left transition-all hover:-translate-y-0.5 hover:border-primary/60",
              a.main ? "gold-frame border-primary/50" : "border-border",
            )}
          >
            <span className={cn("rounded-xl p-3", a.main ? "bg-gold text-primary-foreground" : "bg-primary/15 text-primary")}><a.icon className="h-5 w-5" /></span>
            <span>
              <span className="block font-display text-2xl leading-tight">{a.title}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{a.text}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5" key={version}>
        <StatCard label="Novels" value={totalNovels} />
        <StatCard label="Episodes" value={totalVideos.toLocaleString()} />
        <StatCard label="Categories" value={categories.length} />
        <StatCard label="Reviews" value={reviews?.length ?? "—"} hint={waiting ? `${waiting} waiting for reply` : undefined} />
        <StatCard label="Messages" value={feedback?.length ?? "—"} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Owner sections" className="scrollbar-none flex gap-1 overflow-x-auto lg:sticky lg:top-24 lg:flex-col lg:self-start">
          {sections.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-current={tab === s.id ? "page" : undefined}
              onClick={() => go(s.id)}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                tab === s.id ? "bg-gold text-primary-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              <s.icon className="h-4 w-4" /> {s.label}
              {s.badge ? <span className="ml-auto rounded-full bg-destructive px-1.5 text-[10px] font-bold text-destructive-foreground">{s.badge}</span> : null}
            </button>
          ))}
        </nav>
        <div className="min-w-0 rounded-2xl border border-border bg-card/40 p-4 sm:p-6">
          {tab === "uploads" && <UploadsPanel onAdd={setWizard} />}
          {tab === "novels" && <NovelsPanel onChanged={onChanged} version={version} onAdd={setWizard} />}
          {tab === "categories" && <CategoriesPanel key={version} onChanged={onChanged} />}
          {tab === "reviews" && <ReviewsPanel />}
          {tab === "messages" && <FeedbackPanel />}
          {tab === "pdfs" && <PdfPanel />}
          {tab === "plans" && <MembershipPanel />}
          {tab === "free" && <FreeMembersPanel />}
          {tab === "notifications" && <PaymentNotificationsPanel notices={paymentNotices ?? []} />}
          {tab === "profile" && <ProfilePanel />}
          {tab === "announcements" && <AnnouncementsPanel />}
          {tab === "security" && <SecurityPanel />}
          {tab === "analytics" && <AnalyticsPanel />}
        </div>
      </div>

      <AddVideoWizard open={wizard !== null} onOpenChange={(o) => !o && setWizard(null)} initial={wizard ?? {}} onSaved={() => onChanged()} />
    </div>
  );
}
