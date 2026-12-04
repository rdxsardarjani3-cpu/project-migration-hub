import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Crown, EyeOff, ExternalLink, Loader2, Lock, LockOpen, Pencil, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { paidRulesQuery, setEpisodePaid, setNovelPaid } from "@/lib/membership";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { BookColorPicker, CategoryPicker, CoverPicker, Field, MoreOptions, NativeSelect, WriterPicker } from "@/components/admin/fields";
import type { WizardInitial } from "@/components/admin/AddVideoWizard";
import { AddPartDialog, type VideoDraft } from "@/components/admin/VideoDialogs";
import {
  adminNovelList,
  deleteNovel,
  deleteVideo,
  findAdminNovel,
  hideVideo,
  nextEpisodeNumber,
  novelToRow,
  resetVideo,
  saveNovel,
  saveVideo,
  type AdminNovel,
} from "@/lib/admin-catalog";
import {
  coverOf,
  episodeThumb,
  formatDuration,
  SHELVES,
  shelfOf,
  getBaseVideo,
  getCatalogOverridesSnapshot,
  getCategory,
  novels,
  searchNovels,
} from "@/lib/catalog";
import { coverLinkProblem } from "@/lib/covers";
import { cn } from "@/lib/utils";
import { isTeraboxId, sourceOf, watchUrlFor } from "@/lib/video";

export function NovelsPanel({ onChanged, version, onAdd }: { onChanged: () => Promise<void>; version: number; onAdd: (init: WizardInitial) => void }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "live" | "hidden" | "paid" | "whole" | "some" | "free">("all");
  const { data: rules } = useQuery(paidRulesQuery());
  const paidCount = (n: AdminNovel) => (rules?.novels.get(n.slug) === true ? n.eps.length : n.eps.filter((e) => rules?.episodes.has(e.id)).length);
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const all = useMemo(() => adminNovelList(novels), [version]);
  const list = useMemo(() => {
    const matched = searchNovels(q, all) as AdminNovel[];
    const byStatus = matched.filter((n) => {
      const whole = rules?.novels.get(n.slug) === true;
      const some = !whole && paidCount(n) > 0;
      switch (filter) {
        case "live": return n.status === "live";
        case "hidden": return n.status !== "live";
        case "paid": return whole || some;
        case "whole": return whole;
        case "some": return some;
        case "free": return !whole && !some;
        default: return true;
      }
    });
    return [...byStatus].sort((a, b) => b.recent - a.recent).slice(0, 60);
  }, [q, filter, all, rules]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl">Novels & episodes</h2>
          <p className="text-sm text-muted-foreground">{all.length} novels. Tap “Manage” to edit a novel or add its next episode.</p>
        </div>
        <Button variant="gold" onClick={() => onAdd({ mode: "new" })}><Sparkles /> Add new novel</Button>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search novel, writer or episode…" aria-label="Search novels" className="h-11" />
        <NativeSelect value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className="h-11 sm:w-48" aria-label="Show">
          <option value="all">All novels</option>
          <option value="live">On the site</option>
          <option value="hidden">Hidden / no parts</option>
          <option value="paid">All paid (novel or parts)</option>
          <option value="whole">Whole novel paid</option>
          <option value="some">Some parts paid</option>
          <option value="free">Free only</option>
        </NativeSelect>
      </div>
      <ul className="space-y-2">
        {list.map((n) => (
          <li key={n.slug} className="flex items-center gap-3 rounded-xl border border-border p-3">
            <img src={coverOf(n)} alt="" loading="lazy" className="h-14 w-24 shrink-0 rounded object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{n.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {n.author ?? "Unknown writer"} · {n.eps.length} parts · {n.cats.map((c) => getCategory(c)?.name).filter(Boolean).join(", ") || "no category"}
              </p>
            </div>
            {rules?.novels.get(n.slug) === true ? <Badge variant="outline" className="gap-1"><Lock className="h-3 w-3" /> Whole paid</Badge> : paidCount(n) > 0 ? <Badge variant="outline" className="gap-1"><Lock className="h-3 w-3" /> {paidCount(n)} paid parts</Badge> : null}
            {n.status !== "live" && <Badge variant="outline">{n.status === "hidden" ? "Hidden" : "No parts"}</Badge>}
            <Button size="sm" variant="glass" onClick={() => setOpenSlug(n.slug)}><Pencil /> Manage</Button>
          </li>
        ))}
        {list.length === 0 && <li className="text-sm text-muted-foreground">No novels match.</li>}
      </ul>
      <NovelEditor slug={openSlug} onClose={() => setOpenSlug(null)} onChanged={onChanged} version={version} />
    </section>
  );
}

function NovelEditor({ slug, onClose, onChanged, version }: { slug: string | null; onClose: () => void; onChanged: () => Promise<void>; version: number }) {
  const novel = useMemo(() => (slug ? findAdminNovel(slug, novels) : null), [slug, version]);
  return (
    <Dialog open={Boolean(slug)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="bg-card-grad gold-frame max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        {novel ? <EditorBody key={`${novel.slug}-${version}`} novel={novel} onChanged={onChanged} onClose={onClose} /> : <p className="text-sm text-muted-foreground">Loading…</p>}
      </DialogContent>
    </Dialog>
  );
}

function EditorBody({ novel, onChanged, onClose }: { novel: AdminNovel; onChanged: () => Promise<void>; onClose: () => void }) {
  const [form, setForm] = useState({
    name: novel.name, urdu: novel.urdu ?? "", author: novel.author ?? "", subtitle: novel.subtitle ?? "",
    cats: novel.cats, format: novel.format, playlist: novel.playlist ?? "", hidden: novel.status === "hidden", cover_url: novel.cover ?? "",
    shelf: novel.shelf ?? null, cover_color: novel.coverColor ?? null,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [part, setPart] = useState<Partial<VideoDraft> | null>(null);
  const overrides = getCatalogOverridesSnapshot().videos;
  const hiddenParts = overrides.filter((v) => v.hidden && (v.novel_slug === novel.slug || getBaseVideo(v.video_id)?.slug === novel.slug));
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));

  const run = async (key: string, fn: () => Promise<void>, ok: string) => {
    setBusy(key);
    try {
      await fn();
      await onChanged();
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  };

  const saveDetails = () => {
    if (!form.name.trim()) { toast.error("The novel needs a name."); return; }
    const playlist = /[?&]list=([A-Za-z0-9_-]{10,64})/.exec(form.playlist)?.[1] ?? (form.playlist.trim() || null);
    if (playlist && !/^[A-Za-z0-9_-]{10,64}$/.test(playlist)) { toast.error("The playlist link is not a YouTube playlist."); return; }
    const coverProblem = coverLinkProblem(form.cover_url);
    if (coverProblem) { toast.error(coverProblem); return; }
    void run("details", () => saveNovel(novelToRow(novel, { ...form, playlist })), "Novel details saved.");
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-display text-3xl">{novel.name}</DialogTitle>
        <DialogDescription className="flex flex-wrap items-center gap-3">
          {novel.eps.length} parts · {formatDuration(novel.duration)}
          {novel.status === "live" && (
            <Link to="/novels/$slug" params={{ slug: novel.slug }} target="_blank" className="inline-flex items-center gap-1 text-primary hover:underline">
              <ExternalLink className="h-3.5 w-3.5" /> View on site
            </Link>
          )}
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Novel name"><Input value={form.name} maxLength={200} onChange={(e) => set({ name: e.target.value })} aria-label="Novel name" /></Field>
        <Field label="Urdu name"><Input dir="rtl" className="font-urdu" value={form.urdu} maxLength={200} onChange={(e) => set({ urdu: e.target.value })} aria-label="Urdu name" /></Field>
        <Field label="Writer"><WriterPicker value={form.author} onChange={(author) => set({ author })} /></Field>
        <Field label="Type">
          <NativeSelect value={form.format} onChange={(e) => set({ format: e.target.value === "complete" ? "complete" : "series" })} aria-label="Type">
            <option value="series">Series</option>
            <option value="complete">Complete novel</option>
          </NativeSelect>
        </Field>
        <Field label="Shelf on the site">
          <NativeSelect
            value={form.shelf ?? ""}
            onChange={(e) => set({ shelf: (SHELVES.find((x) => x.id === e.target.value)?.id ?? null) })}
            aria-label="Shelf"
          >
            <option value="">Automatic (now: {SHELVES.find((x) => x.id === shelfOf({ ...novel, shelf: null }))?.label})</option>
            {SHELVES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Thumbnail (cover picture)" className="sm:col-span-2">
          <CoverPicker value={form.cover_url} onChange={(cover_url) => set({ cover_url })} fallback={coverOf({ ...novel, cover: null })} />
        </Field>
        <Field label="Book colour" className="sm:col-span-2"><BookColorPicker value={form.cover_color} onChange={(cover_color) => set({ cover_color })} /></Field>
        <Field label="Categories" className="sm:col-span-2"><CategoryPicker value={form.cats} onChange={(cats) => set({ cats })} /></Field>
        <div className="sm:col-span-2">
          <MoreOptions>
            <Field label="Short line"><Input value={form.subtitle} maxLength={300} onChange={(e) => set({ subtitle: e.target.value })} aria-label="Short line" /></Field>
            <Field label="YouTube playlist link"><Input value={form.playlist} onChange={(e) => set({ playlist: e.target.value })} aria-label="Playlist link" /></Field>
          </MoreOptions>
        </div>
        <label className="flex items-center gap-3 text-sm sm:col-span-2">
          <Switch checked={form.hidden} onCheckedChange={(hidden) => set({ hidden })} aria-label="Hide this novel" />
          Hide this whole novel from the site
        </label>
      </div>
      <PaidControls slug={novel.slug} />
      <div className="flex justify-end">
        <Button variant="gold" disabled={busy !== null} onClick={saveDetails}>{busy === "details" && <Loader2 className="animate-spin" />} Save details</Button>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <h3 className="font-display text-2xl">Episodes</h3>
        <Button variant="gold" size="sm" onClick={() => setPart({ novelSlug: novel.slug, ep: String(nextEpisodeNumber(novel)) })}><Plus /> Add next episode</Button>
      </div>
      <ol className="space-y-2">
        {novel.eps.map((e, i) => {
          const row = overrides.find((v) => v.video_id === e.id);
          return (
            <li key={e.id} className="flex items-center gap-3 rounded-lg border border-border p-2">
              <img src={episodeThumb(e, novel)} alt="" loading="lazy" className="h-12 w-20 shrink-0 rounded object-cover" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-primary">
                  {e.ep ? `Episode ${e.ep}` : `Part ${i + 1}`}{e.s ? ` · Season ${e.s}` : ""} · {{ youtube: "YouTube", gdrive: "Google Drive", terabox: "TeraBox" }[sourceOf(e.id)]}
                </p>
                {isTeraboxId(e.id) && (
                  <p className="text-xs text-destructive">Won't play on the site — edit it and paste a YouTube or Google Drive link.</p>
                )}
                <p className="line-clamp-1 text-sm">{e.t}</p>
              </div>
              <EpisodeLock slug={novel.slug} episodeId={e.id} />
              <a href={watchUrlFor(e.id)} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-primary" aria-label="Open video"><ExternalLink className="h-4 w-4" /></a>
              <Button
                size="icon-sm"
                variant="glass"
                aria-label="Edit part"
                onClick={() => setPart({
                  link: row?.share_url ?? (sourceOf(e.id) === "youtube" ? `https://youtu.be/${e.id}` : watchUrlFor(e.id)),
                  replaces: e.id,
                  novelSlug: novel.slug, title: e.t, ep: e.ep != null ? String(e.ep) : "", season: e.s != null ? String(e.s) : "",
                  thumbUrl: row?.thumb_url ?? "", duration: e.d, views: e.v, published: row?.published_at ?? null,
                })}
              >
                <Pencil />
              </Button>
              <Button
                size="icon-sm"
                variant="glass"
                aria-label="Hide part"
                disabled={busy !== null}
                onClick={() => { if (window.confirm(`Hide “${e.t}” from the site?`)) void run(e.id, () => hideVideo(row, e.id, novel.slug), "Part hidden."); }}
              >
                <EyeOff />
              </Button>
              <Button
                size="icon-sm"
                variant="glass"
                aria-label="Delete part"
                className="text-destructive hover:text-destructive"
                disabled={busy !== null}
                onClick={() => { if (window.confirm(`Delete “${e.t}”? It will be removed from the site.`)) void run(`del-${e.id}`, () => deleteVideo(e.id, novel.slug), "Episode deleted."); }}
              >
                <Trash2 />
              </Button>
            </li>
          );
        })}
        {novel.eps.length === 0 && <li className="text-sm text-muted-foreground">No parts yet — add the first episode so the novel shows on the site.</li>}
      </ol>

      {hiddenParts.length > 0 && (
        <div className="mt-2 space-y-2">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Hidden parts</p>
          {hiddenParts.map((v) => (
            <div key={v.video_id} className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-border p-2 text-sm">
              <span className="line-clamp-1">{v.title}</span>
              <Button
                size="sm"
                variant="glass"
                disabled={busy !== null}
                onClick={() => void run(v.video_id, () => (getBaseVideo(v.video_id) && getBaseVideo(v.video_id)?.slug === v.novel_slug
                  ? resetVideo(v.video_id)
                  : saveVideo({ ...v, source: v.source ?? "youtube", share_url: v.share_url ?? null, hidden: false })), "Part is visible again.")}
              >
                <RotateCcw /> Show again
              </Button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-destructive/40 p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Delete this whole novel with all its episodes. It disappears from the site straight away.</p>
        <Button
          variant="destructive"
          size="sm"
          className="shrink-0"
          disabled={busy !== null}
          onClick={() => {
            if (!window.confirm(`Delete “${novel.name}” and all its episodes? This cannot be undone for novels and episodes you added yourself.`)) return;
            void run("delete-novel", () => deleteNovel(novel), "Novel deleted.").then(onClose);
          }}
        >
          {busy === "delete-novel" ? <Loader2 className="animate-spin" /> : <Trash2 />} Delete novel
        </Button>
      </div>

      <AddPartDialog
        open={part !== null}
        onOpenChange={(o) => !o && setPart(null)}
        initial={part ?? {}}
        title={part?.replaces ? "Edit episode" : "Add next episode"}
        novelName={novel.name}
        onSaved={onChanged}
      />
    </>
  );
}

function PaidControls({ slug }: { slug: string }) {
  const qc = useQueryClient();
  const { data: rules } = useQuery(paidRulesQuery());
  const mode = rules?.novels.has(slug) ? (rules.novels.get(slug) ? "whole" : "some") : "free";
  const change = async (next: string) => {
    try {
      await setNovelPaid(slug, next === "free" ? null : next === "whole");
      await qc.invalidateQueries({ queryKey: ["paid-rules"] });
      toast.success(next === "free" ? "This novel is free for everyone." : next === "whole" ? "Whole novel is now for members only." : "Now tap the lock on each part you want paid.");
    } catch { toast.error("Could not save. Please try again."); }
  };
  return (
    <div className="rounded-xl border border-primary/40 bg-primary/5 p-4">
      <p className="flex items-center gap-2 font-medium"><Crown className="h-4 w-4 text-primary" /> Paid or free</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Paid or free">
        {[
          { id: "free", label: "Free", text: "Everyone can watch" },
          { id: "whole", label: "Whole novel paid", text: "Only members can watch" },
          { id: "some", label: "Some parts paid", text: "Lock the parts you choose below" },
        ].map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={mode === o.id} onClick={() => void change(o.id)}
            className={cn("rounded-lg border p-3 text-left text-sm transition-colors", mode === o.id ? "border-primary bg-primary/15" : "border-border hover:border-primary/50")}>
            <span className="block font-medium">{o.label}</span>
            <span className="block text-xs text-muted-foreground">{o.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function EpisodeLock({ slug, episodeId }: { slug: string; episodeId: string }) {
  const qc = useQueryClient();
  const { data: rules } = useQuery(paidRulesQuery());
  const whole = rules?.novels.get(slug) === true;
  const paid = whole || Boolean(rules?.episodes.has(episodeId));
  const toggle = async () => {
    if (whole) { toast.info("The whole novel is paid. Choose “Some parts paid” to pick parts."); return; }
    try {
      if (!rules?.novels.has(slug) && !paid) await setNovelPaid(slug, false);
      await setEpisodePaid(slug, episodeId, !paid);
      await qc.invalidateQueries({ queryKey: ["paid-rules"] });
    } catch { toast.error("Could not save. Please try again."); }
  };
  return (
    <Button size="icon-sm" variant={paid ? "gold" : "glass"} aria-label={paid ? "Paid part — tap to make free" : "Free part — tap to make paid"} aria-pressed={paid} onClick={() => void toggle()}>
      {paid ? <Lock /> : <LockOpen />}
    </Button>
  );
}
