import { Megaphone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Announcement } from "@/lib/announcements";

export function AnnouncementCard({ a, onDelete, busy }: { a: Announcement; onDelete?: () => void; busy?: boolean }) {
  return (
    <article className="gold-frame overflow-hidden rounded-2xl bg-card-grad">
      <header className="flex items-center gap-3 border-b border-border/60 px-5 py-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gold text-primary-foreground">
          <Megaphone className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg leading-tight">Nadia Nawaz</p>
          <p className="text-xs text-muted-foreground">
            {new Date(a.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>
        {onDelete && (
          <Button size="sm" variant="glass" disabled={busy} onClick={onDelete} aria-label="Delete announcement">
            <Trash2 /> Delete
          </Button>
        )}
      </header>
      <div className="space-y-4 px-5 py-4">
        {a.title && <h3 className="font-display text-2xl text-primary">{a.title}</h3>}
        {a.body && <p className="whitespace-pre-line leading-relaxed">{a.body}</p>}
        {a.imageUrl && (
          <img src={a.imageUrl} alt={a.title ?? "Announcement picture"} loading="lazy" className="max-h-[520px] w-full rounded-xl object-cover" />
        )}
        {a.audioUrl && (
          <div className="rounded-xl border border-border bg-muted/30 p-3">
            <p className="mb-2 text-xs uppercase tracking-[0.2em] text-primary/80">Voice message</p>
            <audio controls preload="none" src={a.audioUrl} className="w-full" />
          </div>
        )}
      </div>
    </article>
  );
}
