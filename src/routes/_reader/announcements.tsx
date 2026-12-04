import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Megaphone } from "lucide-react";
import { AnnouncementCard } from "@/components/announcements/AnnouncementCard";
import { announcementsQuery } from "@/lib/announcements";

export const Route = createFileRoute("/_reader/announcements")({
  head: () => ({
    meta: [
      { title: "Announcements — Novels Forever" },
      { name: "description", content: "Latest news, pictures and voice messages from Nadia Nawaz and Novels Forever." },
      { property: "og:title", content: "Announcements — Novels Forever" },
      { property: "og:description", content: "Latest news from Novels Forever." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AnnouncementsPage,
});

function AnnouncementsPage() {
  const { data, isLoading, isError } = useQuery(announcementsQuery());
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="mb-10 text-center">
        <span className="mx-auto flex size-16 animate-[float_3.5s_ease-in-out_infinite] items-center justify-center rounded-full bg-gold text-primary-foreground shadow-[0_0_40px_var(--primary)]">
          <Megaphone className="h-7 w-7" />
        </span>
        <p className="mt-5 text-xs uppercase tracking-[0.3em] text-primary/80">Nadia Nawaz ki taraf se</p>
        <h1 className="mt-2 font-display text-5xl font-semibold">Announcements</h1>
        <p className="mt-2 text-muted-foreground">Nayi novels, updates aur khas paighamaat — sab se pehle yahan.</p>
      </div>
      {isLoading && <p className="text-center text-sm text-muted-foreground">Loading…</p>}
      {isError && <p className="text-center text-sm text-muted-foreground">Announcements abhi load nahi ho sakin.</p>}
      {!isLoading && (data ?? []).length === 0 && (
        <p className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">Abhi koi announcement nahi. Jald hi kuch naya aayega!</p>
      )}
      <div className="space-y-6">
        {(data ?? []).map((a) => <AnnouncementCard key={a.id} a={a} />)}
      </div>
    </div>
  );
}
