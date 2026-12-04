import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, Plus, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { WizardInitial } from "@/components/admin/AddVideoWizard";
import { byViews, channel, getNovel, isKnownVideo, suggestFromTitle, thumb } from "@/lib/catalog";
import { checkChannelVideos } from "@/lib/youtube.functions";
import type { FeedVideo } from "@/lib/youtube";

/** The owner's YouTube channels; each gets its own tab of latest uploads. */
const CHANNELS = [
  { id: channel.id, name: channel.name, handle: channel.handle },
  { id: "UCMCUMPsyadXzMUrUBxquM_Q", name: "ForeverBook Haven", handle: "@ForeverBookHaven" },
  { id: "UCXUKNzKEP4NHQobtk2fAr8g", name: "Books Forever", handle: "@booksforever4" },
];

/** Latest uploads on each YouTube channel, with one-click adding to the site. */
export function UploadsPanel({ onAdd }: { onAdd: (init: WizardInitial) => void }) {
  const [active, setActive] = useState(0);
  const ch = CHANNELS[active] ?? CHANNELS[0]!;
  return (
    <section className="space-y-5">
      <div role="tablist" aria-label="YouTube channels" className="flex flex-wrap gap-2">
        {CHANNELS.map((c, i) => (
          <Button key={c.id} role="tab" aria-selected={i === active} size="sm" variant={i === active ? "gold" : "glass"} onClick={() => setActive(i)}>
            {c.name}
          </Button>
        ))}
      </div>
      <ChannelUploads key={ch.id} ch={ch} onAdd={onAdd} />
    </section>
  );
}

function ChannelUploads({ ch, onAdd }: { ch: (typeof CHANNELS)[number]; onAdd: (init: WizardInitial) => void }) {
  const check = useServerFn(checkChannelVideos);
  const { data, isFetching, refetch, error } = useQuery({
    queryKey: ["admin", "channel-uploads", ch.id],
    queryFn: () => check({ data: { channelId: ch.id } }),
    staleTime: 60_000,
  });
  const videos = data?.videos ?? [];
  const fresh = videos.filter((v) => !isKnownVideo(v.id));

  const draftFor = (v: FeedVideo) => {
    const s = suggestFromTitle(v.title, byViews);
    return { s, video: { link: `https://youtu.be/${v.id}`, title: v.title, ep: s.ep ? String(s.ep) : "", season: s.season ? String(s.season) : "", views: v.views, published: v.published } };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl">New uploads on YouTube</h2>
          <p className="text-sm text-muted-foreground">
            Latest videos from {ch.name} ({ch.handle}). {data?.ok ? `${fresh.length} not on the site yet.` : ""}
          </p>
        </div>
        <Button variant="gold" disabled={isFetching} onClick={() => void refetch()}>
          {isFetching ? <Loader2 className="animate-spin" /> : <RefreshCw />} Check new uploads
        </Button>
      </div>
      {error || (data && !data.ok) ? (
        <p className="rounded-xl border border-border p-4 text-sm text-muted-foreground">YouTube did not answer right now. Try “Check new uploads” again in a minute.</p>
      ) : null}
      {isFetching && !data && <p className="text-sm text-muted-foreground">Checking the channel…</p>}
      <ul className="space-y-3">
        {videos.map((v) => {
          const known = isKnownVideo(v.id);
          const { s, video } = draftFor(v);
          const match = s.novelSlug ? getNovel(s.novelSlug) : undefined;
          return (
            <li key={v.id} className="flex flex-col gap-3 rounded-xl border border-border p-3 sm:flex-row sm:items-center">
              <img src={thumb(v.id, "mq")} alt="" loading="lazy" className="h-20 w-36 shrink-0 rounded object-cover" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-sm font-medium">{v.title}</p>
                <p className="text-xs text-muted-foreground">
                  {v.published ? new Date(v.published).toLocaleDateString() : ""}
                  {match ? ` · looks like ${match.name}${s.ep ? `, episode ${s.ep}` : ""}` : " · new novel?"}
                </p>
              </div>
              {known ? (
                <span className="flex items-center gap-1.5 text-xs text-primary"><CheckCircle2 className="h-4 w-4" /> On the site</span>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="gold" onClick={() => onAdd({ mode: "existing", video: { ...video, novelSlug: match?.slug ?? "" } })}>
                    <Plus /> {match ? `Add to ${match.name}` : "Add to a novel"}
                  </Button>
                  <Button size="sm" variant="glass" onClick={() => onAdd({ mode: "new", series: { name: s.name, author: s.author ?? "" }, video: { ...video, ep: video.ep || "1" } })}>
                    <Sparkles /> New novel
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
