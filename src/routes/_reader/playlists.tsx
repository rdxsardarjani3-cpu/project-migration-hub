import { createFileRoute, Link } from "@tanstack/react-router";
import { ListVideo, Play } from "lucide-react";
import { SectionHeading } from "@/components/site/NovelCard";
import { type Novel, collections, coverOf, novelsOf } from "@/lib/catalog";

export const Route = createFileRoute("/_reader/playlists")({
  head: () => ({
    meta: [
      { title: "Novel Playlists — Novels Forever" },
      { name: "description", content: "Every Novels Forever YouTube playlist, with the novels inside each one." },
      { property: "og:title", content: "Novel Playlists — Novels Forever" },
      { property: "og:description", content: "Browse the Novels Forever channel playlists." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlaylistsPage,
});

function PlaylistsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <SectionHeading eyebrow="From the channel" title="Playlists" />
      <div className="space-y-10">
        {collections.map((c) => {
          const items = novelsOf(c.novels);
          if (!items.length) return null;
          return <PlaylistRow key={c.id} title={c.title} count={c.count} items={items} />;
        })}
      </div>
    </div>
  );
}

function PlaylistRow({ title, count, items }: { title: string; count: number; items: Novel[] }) {
  const first = items[0]!;
  return (
    <section
      aria-label={title}
      className="grid gap-6 rounded-2xl border border-border bg-card-grad p-4 sm:p-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]"
    >
      {/* Stacked playlist cover */}
      <div className="min-w-0">
        <Link to="/novels/$slug" params={{ slug: first.slug }} className="group relative block pt-3">
          <div className="absolute inset-x-6 top-0 aspect-video rounded-lg bg-primary/15" />
          <div className="absolute inset-x-3 top-1.5 aspect-video rounded-lg bg-primary/30" />
          <div className="relative aspect-video overflow-hidden rounded-lg border border-primary/30 shadow-book">
            <img src={coverOf(first)} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            <div className="absolute inset-y-0 right-0 flex w-1/3 flex-col items-center justify-center gap-1 bg-ink/80 text-primary">
              <ListVideo className="h-6 w-6" />
              <span className="font-display text-2xl font-semibold">{count}</span>
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground">videos</span>
            </div>
            <span className="absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground opacity-0 transition-opacity group-hover:opacity-100">
              <Play className="h-5 w-5 fill-current" />
            </span>
          </div>
        </Link>
        <h2 className="mt-4 font-display text-2xl font-semibold leading-tight">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{items.length} novels · {count} videos</p>
      </div>

      {/* Track list */}
      <ol className="scrollbar-none max-h-[340px] min-w-0 space-y-1 overflow-y-auto pr-1">
        {items.map((n, i) => (
          <li key={n.slug}>
            <Link
              to="/novels/$slug"
              params={{ slug: n.slug }}
              className="grid grid-cols-[1.5rem_6.5rem_minmax(0,1fr)] items-center gap-3 rounded-lg p-2 transition-colors hover:bg-primary/10"
            >
              <span className="text-center text-sm text-muted-foreground">{i + 1}</span>
              <img src={coverOf(n)} alt="" loading="lazy" className="aspect-video w-full rounded object-cover" />
              <span className="min-w-0">
                <span className="block truncate font-medium">{n.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {n.author ?? "Novels Forever"} · {n.eps.length} {n.eps.length === 1 ? "part" : "parts"}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
