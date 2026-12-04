import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, ClipboardPaste, Film, HardDrive, Link2, Loader2, Play, RefreshCw, X, Youtube } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, MoreOptions, Notice } from "@/components/admin/fields";
import { episodeProblem, linkProblem, TERABOX_GONE } from "@/lib/add-video";
import { retireReplacedVideo, saveVideo } from "@/lib/admin-catalog";
import { formatDuration, getCatalogOverridesSnapshot, isKnownVideo, thumb } from "@/lib/catalog";
import { lookupDrive, lookupVideo } from "@/lib/youtube.functions";
import { driveThumbUrl, embedUrlFor, isTeraboxLink, parseVideoLink, titleFromFileName } from "@/lib/video";

export type VideoDraft = {
  link: string;
  novelSlug: string;
  title: string;
  ep: string;
  season: string;
  thumbUrl: string;
  duration: number;
  views: number;
  published: string | null;
  /** Id of the part being edited, so a changed link replaces it instead of adding a copy. */
  replaces?: string;
};

export type SeriesDraft = {
  name: string; urdu: string; author: string; subtitle: string; cats: string[]; format: "series" | "complete"; playlist: string; cover: string; color?: string | null;
};

export const emptyDraft = (p: Partial<VideoDraft> = {}): VideoDraft => ({
  link: "", novelSlug: "", title: "", ep: "", season: "", thumbUrl: "", duration: 0, views: 0, published: null, ...p,
});

const toNum = (v: string) => (v.trim() === "" ? null : Number.isFinite(Number(v)) ? Math.round(Number(v)) : null);

/* ------------------------------ Reading a link ------------------------------ */

export type LookupPhase = "idle" | "loading" | "done" | "private" | "unknown";

/** Reads a pasted YouTube or Google Drive link and returns title, length and views when possible. */
export function useLookup() {
  const ytLookup = useServerFn(lookupVideo);
  const driveLookup = useServerFn(lookupDrive);
  const [state, setState] = useState<{ id: string | null; phase: LookupPhase }>({ id: null, phase: "idle" });
  const seq = useRef(0);

  const run = useCallback(async (link: string): Promise<Partial<VideoDraft> | null> => {
    const parsed = parseVideoLink(link);
    if (!parsed) return null;
    const mine = ++seq.current;
    setState({ id: parsed.id, phase: "loading" });
    try {
      let out: Partial<VideoDraft> = {};
      let phase: LookupPhase = "done";
      if (parsed.source === "youtube") {
        const d = await ytLookup({ data: { input: parsed.id } });
        out = { title: d?.title ?? "", duration: d?.duration ?? 0, views: d?.views ?? 0, published: d?.published ?? null };
        if (!d?.title) phase = "unknown";
      } else {
        const d = await driveLookup({ data: { fileId: parsed.fileId } });
        if (d.shared === false) phase = "private";
        else {
          out = { title: d.title ? titleFromFileName(d.title) : "" };
          if (!d.title) phase = "unknown";
        }
      }
      if (mine !== seq.current) return null;
      setState({ id: parsed.id, phase });
      return phase === "private" ? null : out;
    } catch {
      if (mine === seq.current) setState({ id: parsed.id, phase: "unknown" });
      return null;
    }
  }, [ytLookup, driveLookup]);

  const reset = useCallback(() => {
    seq.current++;
    setState({ id: null, phase: "idle" });
  }, []);

  /** false when the pasted Drive video is private, so the owner is stopped before publishing. */
  const driveShared = (link: string): boolean | null => {
    const parsed = parseVideoLink(link);
    return parsed && state.id === parsed.id && state.phase === "private" ? false : null;
  };

  return { run, reset, state, driveShared };
}

export type Lookup = ReturnType<typeof useLookup>;

/* ------------------------------ The link box ------------------------------ */

function HelpTile({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3">
      <p className="flex items-center gap-2 text-sm font-semibold">{icon} {title}</p>
      <div className="mt-1 text-xs leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

/**
 * One box for the video link: the owner pastes a YouTube or Google Drive link, the site recognises it,
 * reads its title and shows a preview. `skipInitial` keeps an already-saved part's typed title.
 */
export function SmartLinkField({
  draft, set, lookup, onDetails, skipInitial = false,
}: {
  draft: VideoDraft;
  set: (p: Partial<VideoDraft>) => void;
  lookup: Lookup;
  onDetails?: (d: Partial<VideoDraft>) => void;
  skipInitial?: boolean;
}) {
  const parsed = parseVideoLink(draft.link);
  const [preview, setPreview] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);
  const initialId = useRef(skipInitial ? parsed?.id ?? null : null);
  const latest = useRef({ draft, set, onDetails });
  latest.current = { draft, set, onDetails };

  const fetchDetails = useCallback(async () => {
    const res = await lookup.run(latest.current.draft.link);
    if (!res) return;
    const { onDetails: cb, set: s, draft: d } = latest.current;
    if (cb) cb(res);
    else s({ ...res, title: res.title || d.title });
  }, [lookup]);

  useEffect(() => {
    setPreview(false);
    setThumbFailed(false);
    if (!parsed) { lookup.reset(); return; }
    if (parsed.id === initialId.current) return;
    initialId.current = null;
    const t = setTimeout(() => void fetchDetails(), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed?.id]);

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) set({ link: text.trim() });
      else toast.message("Nothing copied yet — copy the video link first.");
    } catch {
      toast.message("Your browser blocked pasting. Long-press the box and choose Paste.");
    }
  };

  const loading = parsed && lookup.state.id === parsed.id && lookup.state.phase === "loading";
  const isPrivate = parsed && lookup.state.id === parsed.id && lookup.state.phase === "private";
  const typedProblem = draft.link.trim() && !parsed ? (isTeraboxLink(draft.link) ? TERABOX_GONE : linkProblem(draft.link)) : null;
  const picture = parsed ? (parsed.source === "youtube" ? thumb(parsed.id, "mq") : draft.thumbUrl || driveThumbUrl(parsed.fileId)) : "";

  return (
    <div className="space-y-3">
      <Field label="Video link">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={draft.link}
              onChange={(e) => set({ link: e.target.value })}
              placeholder="Paste a YouTube or Google Drive link"
              aria-label="Video link"
              className="h-12 pl-9 pr-9 text-base"
              autoComplete="off"
            />
            {draft.link && (
              <button
                type="button"
                aria-label="Clear link"
                onClick={() => set({ link: "" })}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button type="button" variant="glass" className="h-12" onClick={() => void pasteFromClipboard()}>
            <ClipboardPaste /> <span className="hidden sm:inline">Paste</span>
          </Button>
        </div>
      </Field>

      {typedProblem && <Notice tone="error">{typedProblem}</Notice>}

      {!draft.link.trim() && (
        <div className="grid gap-2 sm:grid-cols-2">
          <HelpTile icon={<Youtube className="h-4 w-4 text-youtube" />} title="From YouTube">
            Open the video → tap <b>Share</b> → <b>Copy link</b>, then paste it here.
          </HelpTile>
          <HelpTile icon={<HardDrive className="h-4 w-4 text-primary" />} title="From Google Drive">
            Open the video file → <b>Share</b> → set General access to <b>Anyone with the link</b> → <b>Copy link</b>.
          </HelpTile>
        </div>
      )}

      {parsed && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex gap-3 p-3">
            <div className="relative h-20 w-36 shrink-0 overflow-hidden rounded-lg bg-muted">
              {!thumbFailed && picture ? (
                <img src={picture} alt="" className="h-full w-full object-cover" onError={() => setThumbFailed(true)} />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground"><Film className="h-6 w-6" /></div>
              )}
              {draft.duration > 0 && (
                <span className="absolute bottom-1 right-1 rounded bg-background/80 px-1 text-[10px] font-semibold">{formatDuration(draft.duration)}</span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                {isPrivate ? null : <CheckCircle2 className="h-3.5 w-3.5" />}
                {parsed.source === "youtube" ? "YouTube video" : "Google Drive video"}
                {isPrivate ? "" : " — will play on the site"}
              </p>
              <p className="line-clamp-2 text-sm font-medium">
                {loading ? (
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Reading video details…</span>
                ) : (
                  draft.title || <span className="text-muted-foreground">Title will be added in a later step</span>
                )}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="button" variant="glass" size="sm" disabled={Boolean(isPrivate)} onClick={() => setPreview((v) => !v)}>
                  <Play /> {preview ? "Hide preview" : "Watch preview"}
                </Button>
              </div>
            </div>
          </div>
          {preview && (
            <div className="aspect-video border-t border-border bg-ink">
              <iframe
                key={parsed.id}
                src={embedUrlFor(parsed.id)}
                title="Video preview"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
          )}
        </div>
      )}

      {isPrivate && (
        <Notice tone="error">
          <p className="font-semibold">This Google Drive video is private, so visitors can't watch it.</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-xs">
            <li>Open the video in Google Drive and tap <b>Share</b>.</li>
            <li>Under <b>General access</b>, choose <b>Anyone with the link</b>.</li>
            <li>Come back here and press <b>Check again</b>.</li>
          </ol>
          <Button type="button" size="sm" variant="glass" className="mt-2" onClick={() => void fetchDetails()}>
            <RefreshCw /> Check again
          </Button>
        </Notice>
      )}

      {parsed && !isPrivate && isKnownVideo(parsed.id) && (
        <Notice>This video is already on the site. Saving will move or update it instead of adding a copy.</Notice>
      )}
    </div>
  );
}

/* ------------------------------ Episode fields ------------------------------ */

export function PartFields({ draft, set }: { draft: VideoDraft; set: (p: Partial<VideoDraft>) => void }) {
  const isDrive = parseVideoLink(draft.link)?.source === "gdrive";
  return (
    <div className="space-y-4">
      <Field label="Episode title">
        <Input value={draft.title} maxLength={300} onChange={(e) => set({ title: e.target.value })} placeholder="Novel name | Episode 5 | Writer" aria-label="Episode title" className="h-11" />
      </Field>
      <Field label="Episode number" hint="Filled in for you — change it only if it's wrong.">
        <Input type="number" min={0} max={10000} value={draft.ep} onChange={(e) => set({ ep: e.target.value })} aria-label="Episode number" className="h-11 w-40" />
      </Field>
      <MoreOptions>
        <Field label="Season (optional)">
          <Input type="number" min={0} max={100} value={draft.season} onChange={(e) => set({ season: e.target.value })} aria-label="Season" className="w-40" />
        </Field>
        {isDrive && (
          <Field label="Cover picture link (optional)" hint="Leave empty to use the video's own picture from Google Drive.">
            <Input value={draft.thumbUrl} onChange={(e) => set({ thumbUrl: e.target.value })} placeholder="https://…" aria-label="Cover picture link" />
          </Field>
        )}
      </MoreOptions>
    </div>
  );
}

/** Saves one episode under a novel; throws a readable message when something is missing. */
export async function persistPart(draft: VideoDraft, novelSlug: string) {
  const parsed = parseVideoLink(draft.link);
  if (!parsed) throw new Error(isTeraboxLink(draft.link) ? TERABOX_GONE : "Add a valid YouTube or Google Drive link.");
  const problem = episodeProblem(draft);
  if (problem) throw new Error(problem);
  const existing = getCatalogOverridesSnapshot().videos.find((v) => v.video_id === parsed.id);
  await saveVideo({
    video_id: parsed.id,
    novel_slug: novelSlug,
    title: draft.title,
    ep: toNum(draft.ep),
    season: toNum(draft.season),
    source: parsed.source,
    share_url: parsed.shareUrl,
    thumb_url: parsed.source === "gdrive" ? draft.thumbUrl || null : null,
    duration_sec: draft.duration || existing?.duration_sec || 0,
    views: draft.views || existing?.views || 0,
    published_at: draft.published ?? existing?.published_at ?? new Date().toISOString(),
    hidden: false,
  });
  if (draft.replaces) await retireReplacedVideo(draft.replaces, parsed.id, novelSlug);
}

/* ------------------------- Add or edit one episode ------------------------- */

/** Adds an episode to (or edits one of) the novel that is open in the novel editor. */
export function AddPartDialog({
  open, onOpenChange, initial, onSaved, title = "Add next episode", novelName,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  initial: Partial<VideoDraft>;
  onSaved: () => Promise<void>;
  title?: string;
  novelName: string;
}) {
  const [draft, setDraft] = useState(emptyDraft(initial));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const lookup = useLookup();
  const set = (p: Partial<VideoDraft>) => { setProblem(null); setDraft((d) => ({ ...d, ...p })); };
  const editing = Boolean(initial.replaces);

  useEffect(() => {
    if (!open) return;
    setDraft(emptyDraft(initial));
    setProblem(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const save = async () => {
    const p = linkProblem(draft.link, lookup.driveShared(draft.link)) ?? episodeProblem(draft);
    if (p) { setProblem(p); return; }
    if (!draft.novelSlug) { setProblem("Choose the novel this episode belongs to."); return; }
    setBusy(true);
    try {
      await persistPart(draft, draft.novelSlug);
      await onSaved();
      toast.success(editing ? "Episode updated." : "Episode added — it is now on the novel page.");
      onOpenChange(false);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Could not save the episode.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card-grad gold-frame max-h-[92vh] overflow-y-auto sm:max-w-xl">
        {open && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-3xl">{title}</DialogTitle>
              <DialogDescription>{novelName}</DialogDescription>
            </DialogHeader>
            <div className="space-y-5">
              <SmartLinkField draft={draft} set={set} lookup={lookup} skipInitial={editing} />
              <PartFields draft={draft} set={set} />
              {problem && <Notice tone="error">{problem}</Notice>}
            </div>
            <DialogFooter className="gap-2">
              <Button variant="glass" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button variant="gold" disabled={busy} onClick={() => void save()}>{busy && <Loader2 className="animate-spin" />} {editing ? "Save changes" : "Add episode"}</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
